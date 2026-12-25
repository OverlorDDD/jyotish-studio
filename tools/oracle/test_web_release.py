import functools
import json
import subprocess
import tempfile
import threading
import unittest
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import academy_activation as activation
import web_release as w


class AcademyActivationTests(unittest.TestCase):
    def contract(self, role):
        root = "/opt/galaxiora/releases/news5r-shadow-" + role + "-Abcd1234"
        name = ".news5r-service-launch.py" if role == "api" else ".news4-service-launch.py"
        argv = ["/usr/bin/python3", root + "/" + name, role, root, "/usr/bin/node"]
        return root, {"type": "a(sasasttttuii)", "data": [[argv[0], argv, [], 0, 0, 0, 0, 0, 0, 0]]}

    def test_shadow_api_and_r5_web_are_distinct(self):
        for role in ("api", "web"):
            root, contract = self.contract(role)
            digest = activation.LAUNCHERS[role][1]
            self.assertEqual(activation.validate_launcher(role, root, contract, digest), contract["data"][0][1])
            with self.assertRaisesRegex(ValueError, "LAUNCHER_BYTES"):
                activation.validate_launcher(role, root, contract, "0" * 64)
            other = "api" if role == "web" else "web"
            contract["data"][0][1][1] = root + "/" + activation.LAUNCHERS[other][0]
            with self.assertRaisesRegex(ValueError, "EXECSTART"):
                activation.validate_launcher(role, root, contract, activation.LAUNCHERS[other][1])

    def test_reject_foreign_root_extra_commands_changed_argv_and_flags(self):
        for edit in (lambda row: row[1].append("--extra"), lambda row: row[2].append("ignore-failure"),
                     lambda row: row[1].__setitem__(2, "web"), lambda row: row.__setitem__(0, "/bin/sh")):
            root, contract = self.contract("api")
            edit(contract["data"][0])
            with self.assertRaisesRegex(ValueError, "EXECSTART"):
                activation.validate_launcher("api", root, contract, activation.LAUNCHERS["api"][1])
        root, contract = self.contract("api")
        with self.assertRaisesRegex(ValueError, "ROOT"):
            activation.validate_launcher("api", "/tmp/other", contract, activation.LAUNCHERS["api"][1])
        contract["data"] *= 2
        with self.assertRaisesRegex(ValueError, "EXECSTART"):
            activation.validate_launcher("api", root, contract, activation.LAUNCHERS["api"][1])

    def test_activation_preserves_shadow_and_has_only_two_level_settings(self):
        settings = dict(activation.SHADOW_FLAGS, NEWS_SCD30_ENABLED="1", NEWS_INGESTION_ENABLED="1")
        activation.require_shadow(settings)
        for k in settings:
            with self.assertRaises(ValueError):
                activation.require_shadow({**settings, k: "changed"})
        path = "/home/ubuntu/.galaxiora-release-backups/academy-iv-release-Test1234/level-iv.env"
        self.assertEqual(activation.api_dropin(path), "[Service]\nEnvironmentFile=" + path + "\n")
        with self.assertRaises(ValueError):
            activation.api_dropin(path + "\nExecStart=")
        folder = "/srv/galaxiora-academy/private/ga7-release-Test1234"
        self.assertEqual(activation.level_env(folder), {
            "ACADEMY_LEVEL_IV_ENABLED": "1", "ACADEMY_LEVEL_IV_DIR": folder})
        with self.assertRaises(ValueError):
            activation.level_env("/tmp/other")

    def snapshot(self, role, pid, start, requires="galaxiora-api.service", count=0):
        values = {"MainPID": str(pid), "InvocationID": f"{pid:032x}",
                  "ExecMainStartTimestampMonotonic": str(start), "NRestarts": str(count),
                  "ActiveState": "active", "SubState": "running", "Result": "success",
                  "Requires": requires if role == "web" else "", "PartOf": "", "BindsTo": ""}
        def read(*args):
            self.assertEqual(args[-1], "galaxiora-" + role + ".service")
            return "\n".join(f"{key}={val}" for key, val in values.items())
        return activation.service_state("galaxiora-" + role + ".service", str(pid), read)

    def test_web_process_can_stay_or_relaunch_with_required_api(self):
        old = {"api": self.snapshot("api", 11, 1), "web": self.snapshot("web", 12, 2)}
        new = dict(old, api=self.snapshot("api", 21, 120))
        self.assertEqual(activation.check_transition(old, new, 100, 150), "WEB_PROCESS_PRESERVED")
        new["web"] = self.snapshot("web", 22, 127)
        self.assertEqual(activation.check_transition(old, new, 100, 150),
                         "WEB_DEPENDENT_RESTART_VERIFIED")
        activation.check_stable(new, new)

    def test_unexplained_or_unstable_service_change_is_rejected(self):
        old = {"api": self.snapshot("api", 11, 1), "web": self.snapshot("web", 12, 2)}
        new = {"api": self.snapshot("api", 21, 120), "web": self.snapshot("web", 22, 127)}
        unrelated = "not-galaxiora-api.service"
        with self.assertRaisesRegex(ValueError, "NO_DEPENDENCY"):
            activation.check_transition(dict(old, web=self.snapshot("web", 12, 2, unrelated)),
                                        dict(new, web=self.snapshot("web", 22, 127, unrelated)), 100, 150)
        for change in ({"main": 12}, {"pid": 12}, {"invocation": old["web"]["invocation"]},
                       {"started": 99}, {"started": 151}, {"links": ()}, {"restarts": 1}):
            with self.subTest(change=change), self.assertRaisesRegex(ValueError, "WEB_"):
                activation.check_transition(old, dict(new, web={**new["web"], **change}), 100, 150)
        for role in ("api", "web"):
            for change in ({"pid": 99}, {"invocation": "b" * 32}, {"restarts": 2}):
                with self.subTest(role=role, change=change), self.assertRaisesRegex(ValueError, "UNSTABLE"):
                    activation.check_stable(new, {**new, role: {**new[role], **change}})
        for api in (old["api"], self.snapshot("api", 99, 97), self.snapshot("api", 99, 120, count=1)):
            with self.assertRaisesRegex(ValueError, "API_RESTART_UNVERIFIED"):
                activation.check_transition(old, dict(new, api=api), 100, 150)

    def test_service_state_rejects_incomplete_or_failed_units(self):
        for reply in ("", "ActiveState=failed", "ActiveState=active\nActiveState=active",
                      "ActiveState=active\nSubState=running\nResult=success\nMainPID=0"):
            with self.assertRaises(ValueError):
                activation.service_state("galaxiora-web.service", "22", lambda *args: reply)

    @unittest.skipUnless(Path("/run/systemd/system").is_dir(), "requires a booted systemd runner")
    def test_real_systemd_property_format(self):
        def read(*args):
            return subprocess.check_output(args, text=True).strip()
        service = "systemd-journald.service"
        main = read("systemctl", "show", "-p", "MainPID", "--value", service)
        state = activation.service_state(service, main, read)
        self.assertEqual(state["main"], int(main))
        self.assertGreater(state["started"], 0)



class ReleaseTests(unittest.TestCase):
    def test_daily_editions_require_complete_unique_bilingual_sets(self):
        entries = []
        for lang in ("en", "uk"):
            for group in ("horoscope", "horoscope/vedic"):
                prefix = f"https://galaxiora.com/{lang}/{group}"
                signs = "aries taurus gemini cancer leo virgo libra scorpio sagittarius capricorn aquarius pisces"
                for suffix in [""] + ["/" + x for x in signs.split()]:
                    entries.append(f"<url><loc>{prefix}{suffix}</loc><lastmod>2026-12-20T22:00:00Z</lastmod></url>")
        def xml(rows):
            return '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + "".join(rows) + "</urlset>"
        w.daily_sitemap(xml(entries))
        for rows in (entries[:-1], entries + entries[:1], entries[:-1] + [entries[-1].replace("20T", "21T")],
                     entries + [entries[-1].replace("/pisces", "/pisces/tomorrow")]):
            with self.assertRaises(ValueError):
                w.daily_sitemap(xml(rows))

    def test_owner_instructions_use_the_current_downloads_drive(self):
        repo = Path(__file__).resolve().parents[2]
        for name in ("AGENTS.md", "docs/operations/project-rules.md", "deploy/oracle/README.md"):
            self.assertIn("D:\\Downloads", (repo / name).read_text(encoding="utf-8"), name)
        guide = (repo / "deploy/oracle/README.md").read_text(encoding="utf-8")
        self.assertNotIn("E:\\", guide)
        self.assertIn("$ErrorActionPreference = 'Stop'", guide)

    def setUp(self):
        d = tempfile.TemporaryDirectory()
        self.addCleanup(d.cleanup)
        self.root = Path(d.name)

    def test_effective_drop_in_names_are_sorted_as_bytes_and_stay_short_on_retries(self):
        target = "a" * 40
        for last in ("", "00-base.conf", "zz-prior.conf", "zz~partner settings.conf",
                     "~galaxiora-scd2-d26556aa-HD5IVC0V.conf", "~galaxiora-scd21-96220629-ds8mZexY.conf",
                     "ž-release.conf", "z" * 235 + ".conf"):
            with self.subTest(last=last):
                paths = ["/run/systemd/system/service.d/" + last, "/etc/systemd/system/unit.d/00-base.conf"] if last else []
                name = w.next_drop_name({"type": "as", "data": paths}, target, 255)
                self.assertGreater(name.encode(), last.encode())
                self.assertLessEqual(len(name.encode()), 255)
                paths.insert(0, "/etc/systemd/system/unit.d/" + name)
                again = w.next_drop_name({"type": "as", "data": paths}, target, 255)
                self.assertGreater(again, name)
                self.assertEqual(len(again), len(name))
        with self.assertRaisesRegex(ValueError, "DropInPaths"):
            w.next_drop_name({"type": "s", "data": "/unknown"}, target, 255)

    def test_only_the_documented_absolute_web_launcher_is_relocated(self):
        root = "/opt/galaxiora/releases/previous"
        def resolve(argv, flags=()):
            command = [argv[0], argv, list(flags), 0, 0, 0, 0, 0, 0, 0]
            return w.pinned_web_node({"type": "a(sasasttttuii)", "data": [command]}, root)

        self.assertEqual(resolve(["/usr/bin/npm", "run", "start", "-w", "@jyotish/web"]), "")
        argv = ["/usr/bin/node", root + "/tools/next-launch.mjs", "start"]
        self.assertEqual(resolve(argv), "/usr/bin/node")
        with self.assertRaisesRegex(ValueError, "Unrecognized"):
            resolve(argv, ["ignore-failure"])
        with self.assertRaisesRegex(ValueError, "previous release"):
            resolve(["/usr/bin/node", root + "/custom.mjs"])

    def test_gnr6_launcher_contract(self):
        root = "/opt/galaxiora/releases/gnr6-web-bb1bfa29-vElbAIUG"
        argv = ["/usr/bin/python3", root + "/.news4-service-launch.py", "web", root, "/usr/bin/node"]
        def resolve(args, flags=()):
            return w.pinned_web_node({"type": "a(sasasttttuii)", "data": [[args[0], args, list(flags), 0, 0, 0, 0, 0, 0, 0]]}, root)
        self.assertEqual(resolve(argv), "news4:/usr/bin/node")
        for index, value in [(2, "api"), (3, "/tmp/other"), (4, "/tmp/node")]:
            changed = argv.copy()
            changed[index] = value
            with self.assertRaisesRegex(ValueError, "Unrecognized NEWS4"):
                resolve(changed)
        with self.assertRaisesRegex(ValueError, "Unrecognized NEWS4"):
            resolve(argv, ["ignore-failure"])

    def test_ga62_direct_launcher_contract(self):
        root = "/opt/galaxiora/releases/academy-level-iii-AbCd1234"
        envfile = root + "/.ga62-config/web.env"
        argv = ["/usr/bin/env", "NODE_ENV=production", "WEB_PORT=3000",
                "INTERNAL_API_ORIGIN=http://127.0.0.1:4000", "NEXT_PUBLIC_ACADEMY_CATALOG_ENABLED=1",
                "/usr/bin/node", "--env-file=" + envfile, root + "/node_modules/next/dist/bin/next",
                "start", root + "/apps/web", "-H", "127.0.0.1", "-p", "3000"]
        def resolve(args):
            return w.pinned_web_node({"type":"a(sasasttttuii)", "data":[[args[0],args,[],0,0,0,0,0,0,0]]},root)
        self.assertEqual(resolve(argv), "direct:" + " ".join(argv))
        for index,value in [(2,"WEB_PORT=3114"),(3,"INTERNAL_API_ORIGIN=http://elsewhere.invalid"),
                            (6,"--env-file=/tmp/web.env"),(7,root+"/custom.js"),(13,"3114")]:
            altered=argv.copy();altered[index]=value
            with self.assertRaisesRegex(ValueError,"Unrecognized direct Academy"):
                resolve(altered)

    def test_academy_build_env_preserves_public_flags_not_private_secrets(self):
        config = {"ACADEMY_PUBLIC_ENABLED":"1","NEXT_PUBLIC_ACADEMY_CATALOG_ENABLED":"1",
                  "ACADEMY_MEDIA_ORIGIN":"https://academy-media.galaxiora.com",
                  "ACADEMY_PREVIEW_DIR":"/srv/academy","ACADEMY_PROGRESS_MEDIA_ENABLED":"1",
                  "NEXT_PUBLIC_SITE_URL":"https://galaxiora.com","DATABASE_URL":"SECRET",
                  "AUTH_SECRET":"PRIVATE","RESEND_API_KEY":"PRIVATE","ACADEMY_LEVEL_III_ENABLED":"1",
                  "ACADEMY_LEVEL_IV_ENABLED":"1","ACADEMY_LEVEL_IV_DIR":"/private/iv"}
        env=w.academy_build_env(config,"http://127.0.0.1:4000")
        self.assertEqual(env["ACADEMY_PROGRESS_MEDIA_ENABLED"],"1")
        self.assertEqual(env["NEXT_PUBLIC_SITE_URL"],"https://galaxiora.com")
        self.assertNotEqual(env["DATABASE_URL"],"SECRET")
        self.assertNotEqual(env["AUTH_SECRET"],"PRIVATE")
        self.assertNotIn("RESEND_API_KEY",env)
        self.assertEqual(env["ACADEMY_LEVEL_III_ENABLED"],"0")
        self.assertEqual(env["ACADEMY_LEVEL_IV_ENABLED"],"0")
        self.assertNotIn("ACADEMY_LEVEL_IV_DIR",env)
        self.assertEqual(env["INTERNAL_API_ORIGIN"],"http://127.0.0.1:4000")
        with self.assertRaises(ValueError):
            w.academy_build_env({}, "http://127.0.0.1:4000")

    def test_academy_preview_preserves_aura_route_and_indexing_flags(self):
        config = {"ACADEMY_PUBLIC_ENABLED": "1", "NEXT_PUBLIC_ACADEMY_CATALOG_ENABLED": "1",
                  "ACADEMY_MEDIA_ORIGIN": "https://academy-media.galaxiora.com",
                  "ACADEMY_PREVIEW_DIR": "/srv/academy", "GAURA_API_KEY": "PRIVATE",
                  "GAURA_UNRELATED_SECRET": "PRIVATE"}
        for enabled in (None, "0", "1"):
            for indexed in (None, "0", "1"):
                with self.subTest(enabled=enabled, indexed=indexed):
                    source = dict(config)
                    for key, value in (("GAURA_PREVIEW_ENABLED", enabled), ("GAURA_PUBLIC_INDEXING", indexed)):
                        if value is not None:
                            source[key] = value
                    env = w.academy_build_env(source, "http://127.0.0.1:4000")
                    self.assertEqual(env.get("GAURA_PREVIEW_ENABLED"), enabled)
                    self.assertEqual(env.get("GAURA_PUBLIC_INDEXING"), indexed)
                    self.assertNotIn("GAURA_API_KEY", env)
                    self.assertNotIn("GAURA_UNRELATED_SECRET", env)
                    self.assertEqual(env["ACADEMY_LEVEL_III_ENABLED"], "0")

    def test_install_mode_follows_the_reviewed_lockfile(self):
        def mode(path, after):
            return w.dependency_install({"files": [{"path": path, "after": after}]})

        self.assertEqual(mode("apps/web/app/page.tsx", "new"), "none")
        self.assertEqual(mode("apps/web/package.json", "new"), "install")
        self.assertEqual(mode("package-lock.json", "new"), "ci")
        self.assertEqual(mode("package-lock.json", None), "install")

    def test_overlay_preserves_independent_edit_and_is_replayable(self):
        a = b"one\ntwo\nthree\nfour\nfive\nsix\nseven\n"
        b = a.replace(b"seven", b"SEVEN")
        live = a.replace(b"one", b"ONE")
        p = "apps/web/new/page.tsx"
        file = self.root / p
        file.parent.mkdir(parents=True)
        file.write_bytes(live)
        plan = {
            "base": "base",
            "files": [{"path": p, "before": w.blob(a), "after": w.blob(b)}],
        }
        fetch = lambda rev, path: a if rev == "base" else b
        w.overlay(plan, "head", self.root, fetch)
        w.overlay(plan, "head", self.root, fetch)
        self.assertEqual(file.read_bytes(), live.replace(b"seven", b"SEVEN"))

    def test_create_remove_and_fail_before_any_write(self):
        p = "apps/web/one.ts"
        q = "apps/web/two.ts"
        (self.root / p).parent.mkdir(parents=True)
        (self.root / q).write_bytes(b"foreign")
        plan = {
            "base": "base",
            "files": [
                {"path": p, "before": None, "after": w.blob(b"new")},
                {"path": q, "before": w.blob(b"old"), "after": None},
            ],
        }
        with self.assertRaisesRegex(ValueError, "conflicts"):
            w.overlay(plan, "head", self.root, lambda *_: b"new")
        self.assertFalse((self.root / p).exists())
        (self.root / q).write_bytes(b"old")
        w.overlay(plan, "head", self.root, lambda *_: b"new")
        self.assertEqual((self.root / p).read_bytes(), b"new")
        self.assertFalse((self.root / q).exists())
        with self.assertRaisesRegex(ValueError, "blob mismatch"):
            (self.root / p).unlink()
            w.overlay(plan, "head", self.root, lambda *_: b"corrupt")

    def test_removal_accepts_only_reviewed_versions(self):
        path = "apps/web/old.ts"
        file = self.root / path
        file.parent.mkdir(parents=True)
        item = {"path": path, "before": w.blob(b"original"), "after": None,
                "removeAlso": {"revision": "b" * 40, "blob": w.blob(b"reviewed change")}}
        for content in (b"original", b"reviewed change", b"live edit"):
            file.write_bytes(content)
            if content == b"live edit":
                with self.assertRaisesRegex(ValueError, "conflicts"):
                    w.overlay({"files": [item]}, "head", self.root)
                self.assertEqual(file.read_bytes(), content)
            else:
                w.overlay({"files": [item]}, "head", self.root)
                self.assertFalse(file.exists())

    def test_symlink_and_private_paths(self):
        for path in [
            "apps/api/src/a.ts",
            "apps/web/.env",
            "apps/web/../../outside",
            "apps/web/node_modules/a",
            "/apps/web/page.tsx",
        ]:
            self.assertFalse(w.source_path(path))
        (self.root / "apps/web").mkdir(parents=True)
        (self.root / "outside").mkdir()
        (self.root / "apps/web/escaped").symlink_to(self.root / "outside")
        with self.assertRaisesRegex(ValueError, "Unexpected candidate path"):
            w.overlay(
                {
                    "files": [
                        {
                            "path": "apps/web/escaped/x",
                            "before": None,
                            "after": w.blob(b"a"),
                        }
                    ]
                },
                "target",
                self.root,
                lambda *_: b"a",
            )

    def test_public_checks_reject_stale_js_and_false_html_success(self):
        www = self.root / "www"
        www.mkdir()
        (www / "page").write_text(
            '<h1>Breathing</h1><script src="/_next/static/chunks/test.js"></script>'
        )
        local = self.root / "apps/web/.next/static/chunks/test.js"
        local.parent.mkdir(parents=True)
        local.write_bytes(b"expected-feature")
        served = www / "_next/static/chunks/test.js"
        served.parent.mkdir(parents=True)
        served.write_bytes(b"other-build")
        handler = functools.partial(SimpleHTTPRequestHandler, directory=str(www))
        server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        self.addCleanup(server.server_close)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.shutdown)
        url = "http://127.0.0.1:" + str(server.server_port)
        c = {"path": "/page", "text": ["Breathing"], "bundle": ["expected-feature"]}
        plan = {"checks": [c]}
        with self.assertRaisesRegex(ValueError, "differs"):
            w.smoke(plan, url, self.root)
        served.write_bytes(local.read_bytes())
        w.smoke(plan, url, self.root)
        c["text"] = ["something else"]
        with self.assertRaisesRegex(ValueError, "visible text"):
            w.smoke(plan, url, self.root)

    def test_manifest_requires_exact_git_blobs(self):
        def git(*args):
            return (
                subprocess.check_output(["git", "-C", self.root, *args])
                .decode()
                .strip()
            )

        git("init", "-q")
        git("config", "user.email", "qa@example.invalid")
        git("config", "user.name", "QA")
        git("commit", "--allow-empty", "-qm", "base")
        base = git("rev-parse", "HEAD")
        name = "apps/web/a.ts"
        p = self.root / name
        p.parent.mkdir(parents=True)
        p.write_bytes(b"hello")
        git("add", ".")
        git("commit", "-qm", "feature")
        target = git("rev-parse", "HEAD")
        plan = {
            "version": 1,
            "base": base,
            "files": [{"path": name, "before": None, "after": w.blob(b"hello")}],
            "checks": [{"path": "/en/a", "text": ["Hello"]}],
        }
        f = self.root / "plan.json"
        f.write_text(json.dumps(plan))
        w.check_repo(w.read_plan(f), str(self.root), target)
        plan["files"][0]["after"] = "0" * 40
        with self.assertRaisesRegex(ValueError, "differs"):
            w.check_repo(plan, str(self.root), target)


if __name__ == "__main__":
    unittest.main()

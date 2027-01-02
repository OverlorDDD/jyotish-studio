"""Validate a reviewed web release, overlay it on the active sources and verify the served build."""

import argparse
import hashlib
import json
import os
import re
import stat
import subprocess
import sys
import tempfile
from xml.etree import ElementTree as ET
from html.parser import HTMLParser
from itertools import takewhile
from pathlib import Path, PurePosixPath
from urllib.error import HTTPError
from urllib.parse import quote, unquote, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener, urlopen

REPOSITORY = "https://raw.githubusercontent.com/OverlorDDD/jyotish-studio/"
SHA = re.compile("[a-f0-9]{40}")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def blob(data):
    if data is None:
        return None
    return hashlib.sha1(b"blob " + str(len(data)).encode() + b"\0" + data).hexdigest()


def next_drop_name(property_value, target, name_limit, installed_names=(), role="web"):
    """Choose a new basename after every effective drop-in in systemd's byte order."""
    require(SHA.fullmatch(target), "Invalid override revision")
    paths = property_value["data"]
    require(property_value["type"] == "as" and isinstance(paths, list)
            and all(isinstance(p, str) and p.startswith("/") and p.endswith(".conf") for p in paths),
            "Unexpected systemd DropInPaths property")
    names = [os.path.basename(p) for p in paths] + list(installed_names)
    last = max(map(os.fsencode, names), default=b"")
    require(role in ("web", "api"), "Invalid override role")
    owned = re.fullmatch(rb"(.+)-([0-9]{8})-" + role.encode() + rb"-[a-f0-9]{12}\.conf", last)
    if owned and int(owned[2]) < 99_999_999:
        prefix, serial = owned[1], int(owned[2]) + 1
    else:
        prefix = bytes(takewhile(lambda byte: byte >= ord("z"), last)) + b"z"
        serial = 1
    suffix = f"-{serial:08d}-{role}-{target[:12]}.conf".encode("ascii")
    if len(prefix + suffix) > name_limit:
        prefix = bytes(takewhile(lambda byte: byte >= ord("~"), last)) + b"~"
    name = prefix + suffix
    require(name > last and len(name) <= name_limit,
            f"No available override name after {last!r} within {name_limit} bytes")
    print(f"systemd web drop-in: {last!r} -> {name!r}", file=sys.stderr)
    return os.fsdecode(name)


def pinned_web_node(property_value, active_root):
    """Keep relative launchers inherited. Recognize the absolute launcher used by SCD releases."""
    commands = property_value["data"]
    require(property_value["type"] == "a(sasasttttuii)" and isinstance(commands, list) and commands,
            "Unexpected systemd ExecStartEx property")
    for executable, argv, flags, *_ in commands:
        if executable == "/usr/bin/env" and argv and argv[0] == executable and any(a.startswith("--env-file=") for a in argv):
            # Exact direct Next launcher installed by GA53/GA62. Keep the approved
            # private web env file at its existing absolute location.
            require(len(commands) == 1 and not flags and len(argv) == 14
                    and argv[1:3] == ["NODE_ENV=production", "WEB_PORT=3000"]
                    and argv[3] in ("INTERNAL_API_ORIGIN=http://127.0.0.1:4000", "INTERNAL_API_ORIGIN=http://localhost:4000")
                    and argv[4] == "NEXT_PUBLIC_ACADEMY_CATALOG_ENABLED=1"
                    and re.fullmatch(r"/[a-zA-Z0-9_./+-]+/(?:node|nodejs)", argv[5])
                    and re.fullmatch(r"--env-file=/opt/galaxiora/releases/academy-level-(?:ii|iii)-[a-zA-Z0-9]+/\.ga(?:53|62)-config/web\.env", argv[6])
                    and argv[7:] == [active_root + "/node_modules/next/dist/bin/next", "start", active_root + "/apps/web", "-H", "127.0.0.1", "-p", "3000"]
                    and all(re.fullmatch(r"[A-Za-z0-9_./:=+@-]+", a) for a in argv),
                    "Unrecognized direct Academy web launcher")
            return "direct:" + " ".join(argv)
        if executable == "/usr/bin/python3" and len(argv) >= 2 and argv[1].endswith("/.news4-service-launch.py"):
            require(len(commands) == 1 and not flags
                    and argv == [executable, active_root + "/.news4-service-launch.py",
                                 "web", active_root, "/usr/bin/node"]
                    and re.fullmatch(r"/opt/galaxiora/releases/[A-Za-z0-9_-]+", active_root),
                    "Unrecognized NEWS4/GNR6 web launcher")
            return "news4:/usr/bin/node"
        if len(argv) == 3 and argv[2] == "start" and argv[1].endswith("/tools/next-launch.mjs"):
            require(len(commands) == 1 and not flags and argv[0] == executable
                    and re.fullmatch(r"/[a-zA-Z0-9_./+-]+/(?:node|nodejs)", executable)
                    and Path(argv[1]).resolve() == Path(active_root, "tools/next-launch.mjs").resolve(),
                    "Unrecognized pinned web launcher or active source directory")
            return executable
        require(not any(active_root + "/" in arg for arg in argv),
                "Unrecognized web command references the previous release")
    return ""


def news4_run(workspace, mode):
    """Reuse the reviewed runtime reconstruction without changing the live launcher."""
    root = Path(workspace)
    launcher = root / ".news4-service-launch.py"
    source = launcher.read_text()
    if os.environ.get("GX_RELEASE_LIVE_ENV") == "1":
        raw = sys.stdin.buffer.read()
        live = {os.fsdecode(k): os.fsdecode(v) for row in raw.split(b"\0") if b"=" in row
                for k, v in [row.split(b"=", 1)]}
        require(live.get("NEXT_PUBLIC_SITE_URL") == "https://galaxiora.com" and live.get("SITE_NOINDEX") == "0",
                "Effective production SEO environment is not indexable")
        os.environ.update(live)
    tail = "os.execve(node,args,env)"
    require(source.count(tail) == 1, "Unexpected NEWS4 launcher execution contract")
    require(mode in ("build", "preview"), "Invalid NEWS4 operation")
    # Execute the same environment reconstruction; only replace the final exec.
    if mode == "build":
        replacement = "os.chdir(root); os.execvpe('npm', ['npm','run','build','-w','@jyotish/web'],env)"
    else:
        replacement = "args[-1]='3114'; os.execve(node,args,env)"
    sys.argv = [str(launcher), "web", str(root), "/usr/bin/node"]
    exec(compile(source.replace(tail, replacement), str(launcher), "exec"), {"__name__": "__main__"})


def academy_build_env(config, origin):
    # Same isolated build contract as the accepted GA62 production release.
    require(origin in ("http://127.0.0.1:4000", "http://localhost:4000"), "Unexpected API origin")
    require(config.get("ACADEMY_PUBLIC_ENABLED") == "1" and config.get("NEXT_PUBLIC_ACADEMY_CATALOG_ENABLED") == "1"
            and config.get("ACADEMY_MEDIA_ORIGIN") == "https://academy-media.galaxiora.com"
            and Path(config.get("ACADEMY_PREVIEW_DIR", "")).is_absolute(), "Academy runtime configuration missing")
    env = {"PATH": os.environ["PATH"], "HOME": os.environ["HOME"], "LANG": "C.UTF-8",
           "NODE_ENV": "production", "NEXT_TELEMETRY_DISABLED": "1",
           "DATABASE_URL": "postgresql://ga62:unused@127.0.0.1:55435/galaxiora_a1_test?schema=public",
           "AUTH_SECRET": "ga62-build-only-secret-not-production", "ACADEMY_MAIL_ENABLED": "0",
           "ACADEMY_LEVEL_II_ENABLED": "0", "ACADEMY_LEVEL_III_ENABLED": "0", "ACADEMY_LEVEL_IV_ENABLED": "0",
           "NEWS_INGESTION_ENABLED": "0", "AI_MODE": "local", "TAROT_AI_ENABLED": "false",
           "ALLOW_PYTHON_SWISSEPH": "1", "PORT": "4000", "WEB_PORT": "3000",
           "INTERNAL_API_ORIGIN": origin}
    env.update({k: v for k, v in config.items() if re.fullmatch(r"NEXT_PUBLIC_[A-Z0-9_]+", k)
                or k in ("SITE_NOINDEX", "ACADEMY_PUBLIC_ENABLED", "ACADEMY_MEDIA_ORIGIN",
                         "ACADEMY_PREVIEW_DIR", "ACADEMY_PROGRESS_MEDIA_ENABLED", "ACADEMY_PREVIEW_ENABLED",
                         "GAURA_PREVIEW_ENABLED", "GAURA_PUBLIC_INDEXING")})
    return env


def academy_run(command, workspace, mode):
    argv = command.removeprefix("direct:").split()
    require(command.startswith("direct:") and len(argv) == 14, "Direct launcher required")
    config = Path(argv[6].removeprefix("--env-file="))
    require(config.is_file() and config.resolve() == config and stat.S_IMODE(config.stat().st_mode) == 0o600,
            "Private web config not a regular mode-600 file")
    raw = config.read_bytes()
    parsed = json.loads(subprocess.check_output([argv[5], "--input-type=module", "-e",
        "import{parseEnv}from'node:util';import{readFileSync}from'node:fs';console.log(JSON.stringify(parseEnv(readFileSync(0,'utf8'))))"], input=raw))
    origin = argv[3].split("=", 1)[1]
    env = academy_build_env(parsed, origin)
    root = Path(workspace)
    require(not any(p.exists() for p in (root / ".env", root / "apps/web/.env", root / "apps/web/.env.local",
        root / "apps/web/.env.production", root / "apps/web/.env.production.local")), "Unexpected candidate dotenv")
    if mode == "build":
        subprocess.run(["npm", "run", "build", "-w", "@jyotish/web"], cwd=root, env=env, check=True)
        manifest = json.loads((root / "apps/web/.next/routes-manifest.json").read_text())["rewrites"]
        rows = manifest if isinstance(manifest, list) else sum(manifest.values(), [])
        require(any(x.get("source") == "/api/:path*" and x.get("destination") == origin + "/api/:path*" for x in rows),
                "Production API rewrite missing")
        print("PASS ACADEMY_WEB_BUILD_REWRITE_4000")
    elif mode == "preview":
        env["WEB_PORT"] = "3114"
        os.chdir(root)
        os.execve(argv[5], [argv[5], str(root / "node_modules/next/dist/bin/next"), "start",
                           str(root / "apps/web"), "-H", "127.0.0.1", "-p", "3114"], env)
    else:
        raise ValueError("Unknown Academy operation")


def source_path(path):
    parts = PurePosixPath(path).parts
    return (
        (
            parts[:2] == ("apps", "web")
            or parts[:2] == ("packages", "jyotish-core")
            or path in ("package.json", "package-lock.json")
        )
        and all(
            re.fullmatch(r"[\w\[\]().@+-]+", p)
            and not p.startswith(".")
            and p != "node_modules"
            for p in parts
        )
        and str(PurePosixPath(path)) == path
    )


def route(path):
    return (
        isinstance(path, str)
        and (path == "/sitemap.xml" or re.fullmatch(r"/[a-zA-Z0-9/_-]*", path))
        and not path.startswith("//")
    )


def read_plan(path):
    plan = json.loads(Path(path).read_text())
    require(
        plan["version"] == 1 and SHA.fullmatch(plan["base"]),
        "Invalid release manifest version or base",
    )
    files = plan["files"]
    require(
        files and len({f["path"] for f in files}) == len(files),
        "Empty or duplicate source paths",
    )
    for f in files:
        require(
            source_path(f["path"])
            and f["before"] != f["after"]
            and all(x is None or SHA.fullmatch(x) for x in (f["before"], f["after"])),
            "Invalid source entry " + f["path"],
        )
        if "removeAlso" in f:
            other = f["removeAlso"]
            require(f["after"] is None and f["before"] and SHA.fullmatch(other["revision"])
                    and SHA.fullmatch(other["blob"]), "Invalid alternate removal " + f["path"])
    api_files = plan.get("apiFiles", [])
    allowed_api = {"apps/api/package.json", "apps/api/src/editorial-policy.ts", "apps/api/src/editorial-application.ts",
                   "apps/api/src/editorial-prisma.ts", "apps/api/src/editorial.ts", "apps/api/src/editorial-media.ts",
                   # Texts of the birth-chart reading; no calculation, database or AI provider file.
                   "apps/api/src/reader10.ts", "apps/api/src/reader10-plain.ts", "apps/api/src/reader10-areas.ts",
                   "apps/api/src/reader10-texts.ts", "apps/api/src/reader-n6-timing.ts",
                   # Sales, experts and partners; with a reviewed additive database step.
                   "apps/api/prisma/schema.prisma",
                   "apps/api/prisma/migrations/20261228170000_billing_core/migration.sql",
                   "apps/api/prisma/migrations/20261228190000_expert_profiles/migration.sql",
                   "apps/api/prisma/migrations/20261229120000_consultations_referrals/migration.sql",
                   # News written on the site: two new tables, docs/news-desk.md.
                   "apps/api/prisma/migrations/20270101180000_news_desk/migration.sql",
                   "apps/api/src/news-desk.ts", "apps/api/src/news-desk-domain.ts", "apps/api/src/news-branch.ts",
                   "apps/api/src/main.ts",
                   "apps/api/src/nest.ts",
                   "apps/api/src/academy-controller.ts",
                   "apps/api/src/billing.ts",
                   "apps/api/src/billing-domain.ts",
                   # Admin statistics by country and the PDF birth report; no database step.
                   "apps/api/src/visitor-analytics.ts", "apps/api/src/own-stories.ts",
                   "apps/api/src/admin.ts", "apps/api/src/admin-growth-performance.ts", "apps/api/src/country-codes.ts",
                   "apps/api/src/natal-report.ts", "apps/api/src/natal-report-domain.ts", "apps/api/src/natal-report-pdf.py",
                   "apps/api/src/book-facts.ts", "apps/api/src/book-texts-areas.ts", "apps/api/src/book-texts-forces.ts",
                   "apps/api/src/book-texts-houses.ts", "apps/api/src/book-access.ts", "apps/api/src/authors.ts", "apps/api/src/com-context.ts", "apps/api/src/book-texts-deep.ts", "apps/api/src/reader-n65-quality.ts",
                   # The mark "I do not know the exact birth time" is kept with the birth data; the calculation is unchanged.
                   "apps/api/src/dto.ts", "apps/api/src/logic.ts", "apps/api/src/chart-application.ts", "apps/api/src/sixteen-charts.ts",
                   "apps/api/src/billing-mono.ts",
                   "apps/api/src/consultations.ts",
                   "apps/api/src/consultations-domain.ts",
                   "apps/api/src/consultations-mail.ts",
                   "apps/api/src/experts.ts",
                   "apps/api/src/experts-domain.ts",
                   "apps/api/src/referrals.ts",
                   "apps/api/src/referrals-domain.ts"}
    require(isinstance(api_files, list) and len({f["path"] for f in api_files}) == len(api_files), "Invalid API overlay")
    for f in api_files:
        require(f["path"] in allowed_api and f["before"] != f["after"]
                and f["after"] is not None and all(x is None or SHA.fullmatch(x) for x in (f["before"], f["after"])),
                "Invalid API source entry " + f["path"])
    require(plan["checks"], "At least one release-specific public check is required")
    for c in plan["checks"]:
        require(
            route(c["path"]) and isinstance(c.get("status", 200), int),
            "Invalid smoke route",
        )
        require(
            any(c.get(k) for k in ("text", "html", "bundle", "headers")),
            "Provide a feature check for " + c["path"],
        )
    require(all(route(p) for p in plan.get("preserve", [])), "Invalid baseline route")
    return plan


def git_bytes(repo, rev, path):
    spec = rev + ":" + path
    obj = subprocess.run(
        ["git", "-C", str(repo), "rev-parse", "--verify", spec],
        check=False,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    if obj.returncode:
        return None
    return subprocess.check_output(["git", "-C", str(repo), "cat-file", "blob", spec])


def check_repo(plan, repo, target):
    subprocess.run(
        ["git", "-C", repo, "merge-base", "--is-ancestor", plan["base"], target],
        check=True,
    )
    for item in plan["files"] + plan.get("apiFiles", []):
        revisions = [(plan["base"], item["before"]), (target, item["after"])]
        if "removeAlso" in item:
            other = item["removeAlso"]
            subprocess.run(["git", "-C", repo, "merge-base", "--is-ancestor", other["revision"], target], check=True)
            revisions.append((other["revision"], other["blob"]))
        for rev, expected in revisions:
            require(
                blob(git_bytes(repo, rev, item["path"])) == expected,
                "Manifest differs from Git " + item["path"] + " at " + rev,
            )
    print("PASS manifest matches both Git revisions")


def remote_bytes(ref, path):
    with urlopen(
        Request(
            REPOSITORY + ref + "/" + quote(path, safe="/"),
            headers={"User-Agent": "Galaxiora-Oracle-Release"},
        ),
        timeout=45,
    ) as r:
        return r.read()


def overlay(plan, target, root, fetch=remote_bytes):
    root = Path(root).resolve(strict=True)
    updates = []
    for item in plan["files"]:
        name = item["path"]
        before = item["before"]
        after = item["after"]
        dest = root / name
        require(
            dest.resolve() == dest
            and dest.is_relative_to(root)
            and (not dest.exists() or dest.is_file()),
            "Unexpected candidate path " + name,
        )
        current = dest.read_bytes() if dest.exists() else None
        actual = blob(current)
        if actual == after:
            continue
        if after is None and "removeAlso" in item and actual == item["removeAlso"]["blob"]:
            updates.append((dest, None))
            continue

        def load(rev, expected, path):
            data = fetch(rev, path)
            require(blob(data) == expected, "Git blob mismatch " + path)
            return data

        if actual != before and (current is None or before is None or after is None):
            raise ValueError(
                "Active source conflicts with a creation or removal: " + name
            )
        result = load(target, after, name) if after else None
        if actual != before:
            base = load(plan["base"], before, name)
            require(
                all(b"\0" not in v for v in (current, base, result)),
                "Active binary differs: " + name,
            )
            with tempfile.TemporaryDirectory() as tmp:
                inputs = [Path(tmp, n) for n in ("active", "base", "reviewed")]
                for f, v in zip(inputs, (current, base, result)):
                    f.write_bytes(v)
                merge = subprocess.run(
                    ["git", "merge-file", "-p", *inputs],
                    capture_output=True,
                    check=False,
                )
                require(
                    merge.returncode == 0,
                    "Active source conflicts with reviewed changes: " + name,
                )
                result = merge.stdout
        if result != current:
            updates.append((dest, result))
    for dest, data in updates:
        if data is None:
            dest.unlink()
            continue
        dest.parent.mkdir(parents=True, exist_ok=True)
        mode = stat.S_IMODE(dest.stat().st_mode) if dest.exists() else 0o644
        with tempfile.NamedTemporaryFile(dir=dest.parent, delete=False) as handle:
            handle.write(data)
            tmp = Path(handle.name)
        try:
            tmp.chmod(mode)
            os.replace(tmp, dest)
        finally:
            tmp.unlink(missing_ok=True)
    print("PASS reviewed web overlay;", len(updates), "files updated")


class Document(HTMLParser):
    def __init__(self, data):
        super().__init__()
        self.chunks = []
        self.text = []
        self.title = []
        self.hidden = False
        self.h1 = False
        self.canonical = ""
        self.robots = ""
        self.feed(data.decode("utf-8"))
        self.close()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in ("script", "style"):
            self.hidden = True
        if tag == "h1":
            self.h1 = True
        if tag == "script" and a.get("src", "").startswith("/_next/static/chunks/"):
            self.chunks.append(a["src"])
        if tag == "link" and a.get("rel") == "canonical":
            self.canonical = a.get("href", "")
        if tag == "meta" and a.get("name") == "robots":
            self.robots = a.get("content", "")

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.hidden = False
        if tag == "h1":
            self.h1 = False

    def handle_data(self, text):
        if not self.hidden:
            self.text.append(text)
        if self.h1:
            self.title.append(text)


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def get(origin, path):
    require(
        path.startswith("/")
        and not path.startswith("//")
        and not urlsplit(path).netloc,
        "External request path",
    )
    request = Request(
        origin + path,
        headers={"User-Agent": "Galaxiora-Oracle-Release", "Cache-Control": "no-cache"},
    )
    try:
        response = build_opener(NoRedirect).open(request, timeout=30)
    except HTTPError as e:
        response = e
    with response:
        return response.status, response.headers, response.read()


def daily_sitemap(data):
    root = ET.fromstring(data)
    ns = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
    rows = root.findall(ns + "url")
    urls = {r.findtext(ns + "loc"): r.findtext(ns + "lastmod") for r in rows}
    require(rows and len(rows) == len(urls), "Empty or duplicate sitemap URLs")
    for lang in ("uk", "en"):
        for path in ("horoscope", "horoscope/vedic"):
            prefix = "https://galaxiora.com/" + lang + "/" + path
            require(urls.get(prefix), "Missing daily hub date " + prefix)
            for sign in "aries taurus gemini cancer leo virgo libra scorpio sagittarius capricorn aquarius pisces".split():
                url = prefix + "/" + sign
                require(urls.get(url) == urls[prefix], "Missing or inconsistent daily edition " + url)
                # IQ1: the shorter period pages are noindex and must not return to the sitemap.
                require(url + "/tomorrow" not in urls, "Closed page in sitemap " + url + "/tomorrow")


def smoke(plan, origin, workspace):
    root = Path(workspace, "apps/web/.next").resolve()
    verified = {}
    for check in plan["checks"]:
        path = check["path"]
        status, headers, body = get(origin, path)
        require(status == check.get("status", 200), f"{origin}{path} HTTP {status}")
        if path == "/sitemap.xml":
            daily_sitemap(body)
        doc = Document(body)
        text = " ".join(" ".join(doc.text).split())
        html = body.decode()
        for marker in check.get("text", []):
            require(marker in text, "Missing visible text on " + path + ": " + marker)
        for marker in check.get("absent", []):
            require(marker not in html, "Unexpected HTML marker on " + path + ": " + marker)
        for marker in check.get("html", []):
            require(marker in html, "Missing feature marker on " + path + ": " + marker)
        for key, value in check.get("headers", {}).items():
            require(headers.get(key) == value, "Unexpected " + key + " on " + path)
        for marker in check.get("bundle", []):
            for chunk in doc.chunks:
                local = root / unquote(urlsplit(chunk).path.removeprefix("/_next/"))
                if not local.is_file() or not local.resolve().is_relative_to(root):
                    continue
                data = local.read_bytes()
                if marker.encode() not in data:
                    continue
                if chunk not in verified:
                    code, _, actual = get(origin, chunk)
                    require(
                        code == 200 and data == actual,
                        "Served JavaScript differs from candidate " + path,
                    )
                    verified[chunk] = True
                break
            else:
                raise ValueError(
                    "Required browser code missing on " + path + ": " + marker
                )
        print("PASS", origin + path)


def baseline(plan, origin):
    values = {}
    for path in plan.get("preserve", []):
        status, _, body = get(origin, path)
        require(status in (200, 404), "Unable to capture baseline " + path)
        doc = Document(body)
        values[path] = [
            status,
            doc.canonical,
            doc.robots,
            " ".join(" ".join(doc.title).split()),
        ]
    print(json.dumps(values, sort_keys=True))


def dependency_install(plan):
    files = plan["files"]
    if any(item["path"] == "package-lock.json" and item["after"] for item in files):
        return "ci"
    if any(PurePosixPath(item["path"]).name in ("package.json", "package-lock.json") for item in files):
        return "install"
    return "none"


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument(
        "action",
        choices=["check-repo", "overlay", "api-overlay", "api-drop-name", "smoke", "baseline", "dependencies", "core", "drop-name", "pinned-node", "academy-build", "academy-preview", "news4-build", "news4-preview"],
    )
    ap.add_argument("manifest")
    ap.add_argument("arg", nargs="?")
    ap.add_argument("arg2", nargs="?")
    args = ap.parse_args()
    try:
        plan = read_plan(args.manifest)
        if args.action in ("overlay", "api-overlay", "check-repo"):
            require(SHA.fullmatch(args.arg), "Expected an immutable Git revision")
        if args.action == "check-repo":
            check_repo(plan, args.arg2, args.arg)
        elif args.action in ("drop-name","api-drop-name"):
            # A configuration already on disk will also participate at daemon-reload.
            # Each source is NUL-delimited to preserve literal whitespace in paths.
            properties, *names = sys.stdin.buffer.read().split(b"\0")
            print(next_drop_name(json.loads(properties), args.arg, int(args.arg2),
                                 (os.fsdecode(name) for name in names if name), "api" if args.action == "api-drop-name" else "web"))
        elif args.action == "pinned-node":
            print(pinned_web_node(json.load(sys.stdin), args.arg))
        elif args.action in ("news4-build", "news4-preview"):
            news4_run(args.arg, args.action.removeprefix("news4-"))
        elif args.action in ("academy-build", "academy-preview"):
            academy_run(sys.stdin.read().strip(), args.arg, args.action.removeprefix("academy-"))
        elif args.action == "overlay":
            overlay(plan, args.arg, args.arg2)
        elif args.action == "api-overlay":
            require(plan.get("apiFiles"), "Missing editorial API overlay")
            overlay({"files":plan["apiFiles"],"base":plan["base"]}, args.arg, args.arg2)
        elif args.action == "smoke":
            smoke(plan, args.arg, args.arg2)
        elif args.action == "baseline":
            baseline(plan, args.arg)
        elif args.action == "core":
            print(
                "yes"
                if any(
                    f["path"].startswith("packages/jyotish-core/")
                    for f in plan["files"]
                )
                else "no"
            )
        else:
            print(dependency_install(plan))
    except (
        OSError,
        ValueError,
        KeyError,
        TypeError,
        subprocess.SubprocessError,
    ) as exc:
        sys.exit("FAIL " + str(exc))

"""Replay the breathing release over the documented Oracle web sources and its pinned release sources."""

import subprocess
import tempfile
import unittest
from pathlib import Path

import web_release as release

ROOT = Path(__file__).resolve().parents[2]
PROFILE = ROOT / "deploy/oracle/releases/breathing-widget.json"
PANCHANGA_RELEASE = "73eb4ae15daee55d7f05e6d248ff9577cd51d8a8"
TIMER = "apps/web/app/components/YogaBreathSession.tsx"


class WidgetOverlayTest(unittest.TestCase):
    def test_inline_button_releases_from_either_widget_version(self):
        profile = ROOT / "deploy/oracle/releases/breathing-widget-inline.json"
        plan = release.read_plan(profile)
        target = subprocess.check_output(
            ["git", "-C", ROOT, "log", "-1", "--format=%H", "--", str(profile.relative_to(ROOT))],
            text=True,
        ).strip()
        ready = "fa01fb127e279a56d5af6040124e2afc6a6c1fed"
        def source(revision, path):
            return release.git_bytes(ROOT, revision, path)

        for revision in (plan["base"], ready, target):
            with self.subTest(revision=revision), tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp)
                for item in plan["files"]:
                    path = root / item["path"]
                    content = source(revision, item["path"])
                    if content is not None:
                        path.parent.mkdir(parents=True, exist_ok=True)
                        path.write_bytes(content)
                hub = root / "apps/web/app/components/YogaHub.tsx"
                hub.write_bytes(hub.read_bytes().replace(b'id="practice-library"', b'id="live-practice-library"'))
                release.overlay(plan, target, root, fetch=source)
                release.overlay(plan, target, root, fetch=source)
                self.assertIn(b'live-practice-library', hub.read_bytes())
                self.assertIn(b'<BreathingEmbedCopy ', hub.read_bytes())
                for item in plan["files"]:
                    path = root / item["path"]
                    if path != hub:
                        self.assertEqual(path.read_bytes() if path.exists() else None, source(target, item["path"]))

    def test_overlay_preserves_each_site_analytics_version(self):
        plan = release.read_plan(PROFILE)
        target = subprocess.check_output(
            ["git", "-C", ROOT, "log", "-1", "--format=%H", "--", str(PROFILE.relative_to(ROOT))],
            text=True,
        ).strip()

        def source(revision, path):
            return release.git_bytes(ROOT, revision, path)

        for revision in (PANCHANGA_RELEASE, plan["base"], target):
            with self.subTest(revision=revision), tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp)
                for item in plan["files"]:
                    path = item["path"]
                    original = release.git_bytes(ROOT, revision, path)
                    if original is not None:
                        (root / path).parent.mkdir(parents=True, exist_ok=True)
                        (root / path).write_bytes(original)
                has_site_analytics = b"emitOwnTool" in (root / TIMER).read_bytes()
                release.overlay(plan, target, root, fetch=source)
                timer = (root / TIMER).read_bytes()
                self.assertEqual(b"emitOwnTool" in timer, has_site_analytics)
                self.assertIn(b"onWidgetAction", timer)
                self.assertTrue((root / "apps/web/app/[locale]/embed/breathing/page.tsx").is_file())


if __name__ == "__main__":
    unittest.main()

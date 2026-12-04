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

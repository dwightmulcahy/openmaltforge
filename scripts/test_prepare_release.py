import pathlib
import tempfile
import unittest
from prepare_release import prepare

class ReleaseVersionTest(unittest.TestCase):
    def test_synchronizes_all_markers(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = pathlib.Path(tmp)
            files = {
                "web/js/app.js": "const VER = '1.2.3';",
                "web/index.html": '<span class="ver">v1.2.3</span><script src="js/app.js?v=1.2.3"></script>',
                "README.md": "# OpenMaltForge v1.2.3",
                "internal/config/config.go": 'var Version = "1.2.3"',
            }
            for name, content in files.items():
                path = root / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(content)
            self.assertEqual(prepare(root, "2.0.1"), "1.2.3")
            for name in files:
                self.assertIn("2.0.1", (root / name).read_text())
                self.assertNotIn("1.2.3", (root / name).read_text())
            self.assertEqual(prepare(root, "2.0.1"), "2.0.1")

    def test_invalid_versions(self):
        for value in ("v1.2.3", "01.2.3", "1.2.3-rc.1", "1.2.65536", "../bad"):
            with self.subTest(value=value), self.assertRaises(ValueError):
                prepare(pathlib.Path("."), value)

    def test_missing_marker_does_not_write(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = pathlib.Path(tmp)
            app = root / "web/js/app.js"
            app.parent.mkdir(parents=True)
            app.write_text("const VER = '1.2.3';")
            (root / "web/index.html").write_text("missing")
            with self.assertRaises(ValueError):
                prepare(root, "2.0.0")
            self.assertEqual(app.read_text(), "const VER = '1.2.3';")

if __name__ == "__main__":
    unittest.main()

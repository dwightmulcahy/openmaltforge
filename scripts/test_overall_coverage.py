import tempfile
import unittest
from pathlib import Path

from overall_coverage import go_counts, js_counts, js_gaps, meets_threshold


class OverallCoverageTest(unittest.TestCase):
    def test_go_statement_weighted(self):
        profile = "mode: set\na.go:1.1,2.1 9 1\na.go:3.1,4.1 1 0\n"
        self.assertEqual(go_counts(profile), (9, 10))
        self.assertTrue(meets_threshold(*go_counts(profile)))
        self.assertFalse(meets_threshold(89, 100))
        self.assertFalse(meets_threshold(89999, 100000))
        self.assertFalse(meets_threshold(0, 0))
        self.assertFalse(meets_threshold(101, 100))

    def test_go_invalid(self):
        for profile in ("", "mode: set\n", "mode: bad\n",
                        "mode: count\ninvalid\n",
                        "mode: set\na.go:1.1,2.1 1 1\na.go:1.1,2.1 1 0\n"):
            with self.subTest(profile=profile), self.assertRaises(ValueError):
                go_counts(profile)

    def test_js_includes_unexecuted_files(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = root / "web/js"
            source.mkdir(parents=True)
            (source / "a.js").write_bytes("a😀b\r\n".encode("utf-8"))
            (source / "b.js").write_text("1234")
            (source / "data.js").write_text("generated")
            files = {
                "web/js/a.js": {"covered": 6, "total": 6, "ranges": [[0, 6]]},
                "web/js/b.js": {"covered": 0, "total": 4, "ranges": []},
            }
            self.assertEqual(js_counts({"files": files}, root), (6, 10))
            self.assertFalse(meets_threshold(*js_counts({"files": files}, root)))
            with self.assertRaises(ValueError):
                js_counts({"files": {"web/js/a.js": files["web/js/a.js"]}}, root)
            for bad in (
                {"covered": 6, "total": 5, "ranges": [[0, 6]]},
                {"covered": 7, "total": 6, "ranges": [[0, 4], [3, 6]]},
                {"covered": 7, "total": 6, "ranges": [[0, 7]]},
                {"covered": 5, "total": 6, "ranges": [[0, 6]]},
            ):
                with self.subTest(bad=bad), self.assertRaises(ValueError):
                    js_counts({"files": {**files, "web/js/a.js": bad}}, root)


    def test_js_gaps_reports_largest_ranges_first(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "a.js").write_text("😀a\nbb\nccccc\n", encoding="utf-8")
            report = {"files": {"a.js": {"total": 13, "ranges": [[0, 4], [6, 7]]}}}
            self.assertEqual(js_gaps(report, root), [(6, "a.js", 3, 4), (2, "a.js", 2, 2)])
            self.assertEqual(len(js_gaps(report, root, limit=1)), 1)


if __name__ == "__main__":
    unittest.main()

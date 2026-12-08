import pathlib
import tempfile
import unittest
from changed_coverage import changed_lines, go_counts, js_counts, meets_threshold

class ChangedCoverageTest(unittest.TestCase):
    def test_threshold_boundary(self):
        self.assertTrue(meets_threshold(95, 100))
        self.assertTrue(meets_threshold(19, 20))
        self.assertTrue(meets_threshold(96, 100))
        self.assertFalse(meets_threshold(94, 100))
        self.assertFalse(meets_threshold(9499, 10000))
        self.assertFalse(meets_threshold(90, 100))

    def test_diff(self):
        self.assertEqual(changed_lines("+++ b/a.go\n@@ -1,2 +3,2 @@\n@@ -8 +9,0 @@\n+++ b/b.js\n@@ -0,0 +1 @@"), {"a.go":{3,4},"b.js":{1}})
    def test_go(self):
        profile="mode: set\nopenmaltforge/a.go:1.1,3.2 2 1\nopenmaltforge/a.go:4.1,5.2 3 0\nopenmaltforge/b.go:1.1,2.2 8 0\n"
        self.assertEqual(go_counts(profile,{"a.go":{3,4}}),(2,5))
        self.assertEqual(go_counts(profile,{}),(0,0))
    def test_js_utf16(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=pathlib.Path(tmp)
            (root/"a.js").write_bytes("a\r\n  😀x\n".encode())
            report={"files":{"a.js":{"ranges":[[5,7]]}}}
            self.assertEqual(js_counts(report,{"a.js":{2}},root),(2,3))
    def test_js_uncovered(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=pathlib.Path(tmp)
            (root/"a.js").write_text("abc\n")
            self.assertEqual(js_counts({"files":{"a.js":{"ranges":[]}}},{"a.js":{1}},root),(0,3))

if __name__=="__main__":
    unittest.main()

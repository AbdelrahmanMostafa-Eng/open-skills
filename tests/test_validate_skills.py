import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))

import validate_skills as v  # noqa: E402

GOOD = """---
name: {name}
description: Does one thing. Use when the user asks for that thing.
---

# Title

Steps.

## Examples

Input and output.
"""


class CheckSkillTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    def make(self, folder, text):
        path = self.root / folder
        path.mkdir()
        (path / "SKILL.md").write_text(text, encoding="utf-8")
        return path

    def test_good_skill_has_no_problems(self):
        self.assertEqual(v.check_skill(self.make("good-skill", GOOD.format(name="good-skill"))), [])

    def test_missing_skill_file(self):
        folder = self.root / "empty"
        folder.mkdir()
        self.assertEqual(v.check_skill(folder), ["missing SKILL.md"])

    def test_missing_frontmatter(self):
        problems = v.check_skill(self.make("plain", "# Just a title\n"))
        self.assertIn("frontmatter", problems[0])

    def test_name_must_match_folder(self):
        problems = v.check_skill(self.make("folder-a", GOOD.format(name="folder-b")))
        self.assertTrue(any("must match the folder" in p for p in problems))

    def test_name_format(self):
        problems = v.check_skill(self.make("Bad_Name", GOOD.format(name="Bad_Name")))
        self.assertTrue(any("lowercase" in p for p in problems))

    def test_reserved_word(self):
        problems = v.check_skill(self.make("claude-helper", GOOD.format(name="claude-helper")))
        self.assertTrue(any("reserved word 'claude'" in p for p in problems))

    def test_description_too_long(self):
        text = GOOD.format(name="long").replace("Does one thing.", "x" * 1100)
        problems = v.check_skill(self.make("long", text))
        self.assertTrue(any("description is" in p for p in problems))

    def test_quoted_description_is_read(self):
        text = GOOD.format(name="quoted").replace(
            "description: Does one thing. Use when the user asks for that thing.",
            'description: "Does one thing: quoted."',
        )
        self.assertEqual(v.check_skill(self.make("quoted", text)), [])

    def test_examples_section_required(self):
        text = GOOD.format(name="no-examples").replace("## Examples", "## Notes")
        problems = v.check_skill(self.make("no-examples", text))
        self.assertTrue(any("Examples" in p for p in problems))

    def test_description_rejects_angle_brackets(self):
        for bad in ("<b>", "a > b"):
            text = GOOD.format(name="angle").replace("Does one thing.", bad)
            problems = v.check_skill(self.make("angle", text))
            self.assertTrue(any("angle brackets" in p for p in problems))
            (self.root / "angle" / "SKILL.md").unlink()
            (self.root / "angle").rmdir()
    

    def check_body(self, name, extra):
        folder = self.make(name, GOOD.format(name=name) + extra)
        (folder / "my ref.md").write_text("hi", encoding="utf-8")
        return v.check_skill(folder)

    def test_links_that_are_fine(self):
        extra = """
[a](my%20ref.md) [b](<my ref.md>) [c](my%20ref.md#part) [d](#examples)
[e](https://example.com/x.md) [f](http://example.com) [g](mailto:a@example.com)
`[h](made-up.md)`

```markdown
[i](also-made-up.md)
```
"""
        self.assertEqual(self.check_body("good-links", extra), [])

    def test_missing_linked_file(self):
        problems = self.check_body("bad-link", "\n[ref](reference.md)\n")
        self.assertEqual(problems, ["link 'reference.md' does not point to a file in the skill folder"])

    def test_link_outside_the_skill_folder(self):
        (self.root / "other.md").write_text("hi", encoding="utf-8")
        self.assertEqual(len(self.check_body("outside", "\n[ref](../other.md)\n")), 1)


class RepoTests(unittest.TestCase):
    def test_every_skill_in_the_repo_passes(self):
        root = Path(__file__).resolve().parent.parent
        self.assertEqual(v.main(root), 0)


if __name__ == "__main__":
    unittest.main()

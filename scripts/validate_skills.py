#!/usr/bin/env python3
"""Check every skill in skills/ and print what is wrong.

Run from the repo root:  python scripts/validate_skills.py
Exit code 0 means every skill passed; 1 means at least one problem was found.
Folders whose name starts with "_" (such as _template) are skipped.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path
from urllib.parse import unquote

NAME_PATTERN = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
NAME_MAX = 64
DESCRIPTION_MAX = 1024
RESERVED_WORDS = ("claude", "anthropic")
EXAMPLES_HEADING = re.compile(r"^##\s+Examples\b", re.MULTILINE)
CODE = re.compile(r"^[ \t]*(`{3,}|~{3,}).*?^[ \t]*\1[`~]*[ \t]*$|`[^`\n]+`", re.MULTILINE | re.DOTALL)
LINK = re.compile(r"\]\(\s*(?:<([^>\n]+)>|([^)\s]+))")
URL = re.compile(r"^(?:[a-z][a-z0-9+.-]*:|//|#)", re.IGNORECASE)


def parse_frontmatter(text: str) -> tuple[dict[str, str] | None, str]:
    """Split SKILL.md into (frontmatter fields, body).

    Only simple one-line ``key: value`` fields are read, which is all a skill
    needs. Returns (None, text) when the file has no frontmatter block.
    """
    lines = text.splitlines()
    if not lines or lines[0].strip() != "---":
        return None, text
    for end, line in enumerate(lines[1:], start=1):
        if line.strip() == "---":
            break
    else:
        return None, text
    fields: dict[str, str] = {}
    for line in lines[1:end]:
        if ":" not in line or line.startswith((" ", "\t")):
            continue
        key, value = line.split(":", 1)
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
            value = value[1:-1]
        fields[key.strip()] = value
    return fields, "\n".join(lines[end + 1 :])


def missing_links(folder: Path, body: str) -> list[str]:
    """Return relative link targets that are not files or folders inside the skill folder.

    Links inside code are skipped, since examples often show made-up ones.
    """
    missing = []
    for match in LINK.finditer(CODE.sub("", body)):
        target = match[1] or match[2]
        if URL.match(target):
            continue
        path = (folder / unquote(target.split("#")[0])).resolve()
        if not (path.exists() and path.is_relative_to(folder.resolve())):
            missing.append(target)
    return missing


def check_skill(folder: Path) -> list[str]:
    """Return the problems found in one skill folder (empty when it is fine)."""
    skill_file = folder / "SKILL.md"
    if not skill_file.is_file():
        return ["missing SKILL.md"]
    fields, body = parse_frontmatter(skill_file.read_text(encoding="utf-8"))
    if fields is None:
        return ["SKILL.md must start with a frontmatter block between two '---' lines"]

    problems = []
    name = fields.get("name", "")
    if not name:
        problems.append("frontmatter has no 'name'")
    else:
        if name != folder.name:
            problems.append(f"name '{name}' must match the folder name '{folder.name}'")
        if not NAME_PATTERN.match(name):
            problems.append(f"name '{name}' must use only lowercase letters, digits and single hyphens")
        if len(name) > NAME_MAX:
            problems.append(f"name is {len(name)} characters; the limit is {NAME_MAX}")
        for word in RESERVED_WORDS:
            if word in name:
                problems.append(f"name must not contain the reserved word '{word}'")

    description = fields.get("description", "")
    if not description:
        problems.append("frontmatter has no 'description'")
    elif len(description) > DESCRIPTION_MAX:
        problems.append(f"description is {len(description)} characters; the limit is {DESCRIPTION_MAX}")

    if "<" in description or ">" in description:
        problems.append("description must not contain angle brackets ('<' or '>')")

    if not EXAMPLES_HEADING.search(body):
        problems.append("SKILL.md needs an '## Examples' section with at least one worked example")

    for target in missing_links(folder, body):
        problems.append(f"link '{target}' does not point to a file in the skill folder")
    return problems


def main(root: Path) -> int:
    skills_dir = root / "skills"
    folders = sorted(p for p in skills_dir.iterdir() if p.is_dir() and not p.name.startswith("_"))
    failed = 0
    for folder in folders:
        problems = check_skill(folder)
        if problems:
            failed += 1
            for problem in problems:
                print(f"FAIL skills/{folder.name}: {problem}")
        else:
            print(f"ok   skills/{folder.name}")
    print(f"\n{len(folders)} skills checked, {failed} with problems")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(Path(__file__).resolve().parent.parent))

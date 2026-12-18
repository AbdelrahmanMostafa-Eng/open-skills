---
name: changelog-writer
description: Writes a Keep a Changelog entry (Added, Changed, Deprecated, Removed, Fixed, Security) from commit messages, merged pull request titles or a git log. Use when the user asks for a changelog, release notes or "what changed since the last release", or pastes a list of commits and asks to sum them up.
---

# Changelog writer

Turn a list of commits or merged pull requests into one changelog entry that a user of the project can read, in the [Keep a Changelog](https://keepachangelog.com) format.

## Steps

1. Get the changes. If you can run commands and the user names a range, use `git log --oneline <last-tag>..HEAD` (find the tag with `git describe --tags --abbrev=0`). Otherwise use the list the user gave.
2. If the project has a `CHANGELOG.md`, read its latest entry and copy its style: heading format, dates, links, tense.
3. Drop changes a user never notices: CI and build tweaks, refactors, test-only changes, typo fixes in comments, merge commits, version bumps. Say in one line what you left out.
4. Put each remaining change under one heading:
   - **Added**: new features
   - **Changed**: changes to existing behaviour
   - **Deprecated**: features that will be removed later
   - **Removed**: features that are gone now
   - **Fixed**: bug fixes
   - **Security**: fixes for vulnerabilities
5. Rewrite each line for a user: what they can now do or what stopped going wrong, not which function changed. Merge commits that are parts of one change into one line.
6. Output the entry: `## [version] - YYYY-MM-DD`, or `## [Unreleased]` when no version is given, then only the headings that have items, in the order above.

## Rules

- Lead with anything that breaks existing use (a removed flag, a renamed option) and say what to do instead.
- Keep issue or PR numbers when the input has them, for example `(#42)`. Never invent numbers, versions or dates.
- If a commit message is too vague to explain to a user ("fix stuff", "wip"), list it under a short "Couldn't tell" note and ask, instead of guessing.
- One line per change. No line should need the reader to know the code.

## Examples

**Input**

```
a1f3c2e feat: add --json flag to export command (#51)
9b2d7e0 fix: crash when config file is empty (#49)
4c8e1aa ci: cache pip downloads
77d0b3f refactor: split export.py into two modules
e5a9c41 feat!: remove the deprecated --csv-legacy flag
0d3f6b2 fix: dates in exports now use the user's timezone
c2b8e19 chore: bump version to 2.4.0
```

The user says: "Changelog for 2.4.0, released today (2026-12-16)."

**Output**

```
## [2.4.0] - 2026-12-16

### Added
- `export --json` writes the export as JSON. (#51)

### Removed
- The `--csv-legacy` flag. Use `export --csv` instead.

### Fixed
- The app no longer crashes when the config file is empty. (#49)
- Dates in exports now use your timezone instead of UTC.
```

Left out: CI caching, the export refactor and the version bump, since users don't see them.

# Changelog

## Unreleased

- Add `changelog-writer` to turn commits or merged PR titles into a Keep a Changelog entry.
- Add `pr-description-writer` to draft pull request descriptions from diffs and follow the repository's PR template.
- New skills: social-post-repurposer, faq-builder, pii-redactor, listing-description-writer, presentation-outliner, dockerfile-reviewer and sql-query-reviewer.
- `scripts/package_skill.py` zips one skill for upload to a Claude app.
- README: skills grouped by category, badges and a five-minute contributor guide.
- Contributor bot (GitHub Actions): claim an issue with `/take`, give it back with `/unassign`, an automatic checklist comment on each pull request (posted after the `validate` checks finish, with their result), and next-issue suggestions after a merge. The pull request workflows run on `workflow_run` and `push`, and never run pull request code.
- Contributor bot: one open pull request per contributor. A newer pull request from someone who already has one open gets a short comment and is closed, and the change can come back as a new pull request once the first is merged or closed. Maintainers are exempt.
- `scripts/validate_skills.py` fails when `SKILL.md` links to a file that isn't in the skill folder.

## 0.1.0 (2026-12-04)

- First release with ten skills: commit-message-writer, meeting-notes-to-actions, csv-cleanup, readme-writer, error-explainer, unit-test-writer, merge-conflict-helper, spreadsheet-formula-helper, review-reply-writer and seo-meta-writer.
- `scripts/validate_skills.py` checks every skill in CI.

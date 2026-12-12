# Contributing

Thanks for helping. This repo is designed for first contributions: most changes are one Markdown file, and every pull request gets a review.

## Before you start: claim an issue

1. Pick an open issue labelled **good first issue** (or one from the [wanted list](#wanted-skills) below).
2. Comment `/take` on the issue (or "I'd like to take this"). The repo's bot assigns it to you and replies with the next steps.
3. Work on one issue at a time: the bot asks you to finish or give back your current issue before claiming another.
4. Changed your mind? Comment `/unassign` to give the issue back.
5. If you go quiet for 7 days, the issue may be reassigned so someone else can pick it up. A draft pull request with `Closes #<number>` shows you're on it.

Have an idea that isn't listed? Open an issue with the **New skill** template first, so nobody builds the same skill twice.

## Adding a skill

1. Fork the repo and create a branch, for example `skill/changelog-writer`.
2. Copy `skills/_template/` to `skills/<your-skill-name>/`.
3. Fill in `SKILL.md`:
   - **Frontmatter** (between the `---` lines):
     - `name`: the folder name, lowercase letters, digits and hyphens, at most 64 characters. It must not contain the words `claude` or `anthropic`.
     - `description`: one or two sentences saying **what the skill does and when Claude should use it**, at most 1024 characters. Claude picks skills by this line, so name the tasks and phrases that should trigger it.
   - **Body**: the steps Claude should follow, the rules that matter, and at least one worked example under an `## Examples` heading.
4. Run the checks (Python 3.10 or newer, no packages needed):
   ```bash
   python scripts/validate_skills.py
   python -m unittest discover -s tests
   ```
5. Try the skill in Claude at least once, and mention in the pull request what you asked and what came back.
6. Add a row for your skill to the right category table in `README.md` (or start a new category if none fits), and a line to `CHANGELOG.md` under Unreleased.
7. Open the pull request using the template, and link the issue with `Closes #<number>`.
8. Keep one pull request open at a time. If you open a second one, the bot closes it automatically; once your first pull request is merged or closed, open a new one with that change (or ask a maintainer to reopen it).

## What makes a good skill

- **One job.** "Write a changelog entry" beats "help with releases".
- **Concrete steps.** Tell Claude what to do first, what to check and what to output.
- **Examples.** Show a real-looking input and the output you'd expect. This is the most useful part.
- **Short.** Keep `SKILL.md` under about 300 lines. Long reference material can go in a separate file in the skill folder, linked from `SKILL.md`.
- **Safe.** No secrets, no personal data in examples, and no instructions to bypass anyone's rules.

## Other ways to contribute

- Add an example to an existing skill.
- Fix unclear or wrong wording.
- Improve `scripts/validate_skills.py` or its tests.
- Translate the README.

## Wanted skills

Each of these has (or will have) its own **good first issue**:

- `changelog-writer`: a Keep a Changelog entry from a list of commits or PRs
- `sql-query-reviewer`: review a SQL query for correctness and obvious performance problems
- `regex-explainer`: explain a regular expression piece by piece, with test strings
- `email-reply-drafter`: draft a reply from a received email and what the user wants to say
- `bug-report-writer`: turn a vague complaint into a reproducible bug report
- `api-endpoint-docs`: document an HTTP endpoint from its handler code
- `job-description-writer`: a clear, inclusive job description from a role summary
- `study-flashcards`: turn notes into question-and-answer flashcards
- `recipe-scaler`: scale a recipe and convert its units
- `pr-description-writer`: a pull request description from a diff
- `cron-expression-helper`: explain a cron expression or build one from plain words
- `invoice-checker`: check an invoice's arithmetic, totals and tax lines

## Pull request checklist

- [ ] `python scripts/validate_skills.py` passes
- [ ] `python -m unittest discover -s tests` passes
- [ ] I tried the skill in Claude
- [ ] The README table is updated (new skills only)
- [ ] If an AI tool helped, I said so in the PR and checked its output myself

## Code of conduct

Be kind and assume good faith. See [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

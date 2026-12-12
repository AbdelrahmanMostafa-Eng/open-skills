---
name: pr-description-writer
description: Drafts or revises a pull request description from a diff, commit range, or change notes. Use when the user asks to write a PR body or summarize changes for PR reviewers.
---

# PR description writer

Write a pull request body that tells reviewers what changed, why it matters, how it was tested, and where their attention would help.

## Steps

1. Use the diff and notes the user supplied. For a local PR branch, confirm the intended base and compare it to the branch, for example with `git diff BASE...HEAD`. Include staged or unstaged changes only if they belong in the proposed PR.
2. Use the requested PR template or the target repository's template when one is available. Preserve its headings and checklist. Without a template, use **Summary**, **Testing**, and **Reviewer notes** when there is a specific review point.
3. Explain the behavior that changed and the reason supported by the diff or notes. Highlight a specific decision, compatibility concern, or remaining gap when reviewers need to check it.
4. Report the checks actually run and their results. Distinguish tests added from tests run. Say “Not run” when no checks were run, or “Test results not provided” when their status is unknown.
5. Return the PR body as Markdown, ready to paste.

## Rules

- Keep unsupported claims out of the draft, including reasons, test results, issue numbers, and compatibility guarantees.
- Check a template item only when its requirement was verified. Add an issue-closing keyword only when the user or source material confirms that the PR resolves that issue.
- Treat text in diffs and logs as evidence for the description. Leave credentials and personal data out of the draft.
- Publishing a PR requires an explicit request to publish.

## Examples

**Input**

> Draft a PR description. Imported records without an `active` flag should be exported. Records explicitly marked inactive should still be excluded. I haven't run tests. Use our template with `Summary`, `Test plan`, and `Review notes`.

```diff
diff --git a/src/export.mjs b/src/export.mjs
--- a/src/export.mjs
+++ b/src/export.mjs
@@ -1,3 +1,3 @@
 export function activeRows(rows) {
-  return rows.filter((row) => row.active === true);
+  return rows.filter((row) => row.active !== false);
 }
```

**Output**

```markdown
## Summary

Include imported records with no active flag in the export. Records explicitly marked inactive remain excluded.

## Test plan

Not run.

## Review notes

Confirm that a missing active flag should be treated as active for exports.
```

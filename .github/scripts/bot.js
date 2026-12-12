'use strict';
// Contributor bot for Open Skills. Each exported handler takes
// { github, context, core } as provided by actions/github-script.
// All input is read from context.payload and the API; no pull request code is
// run. The pull request handlers are driven by workflow_run (after `validate`
// finishes) and push (to main), so no privileged PR trigger is used.

const fs = require('fs');
const path = require('path');

const MARKERS = {
  claim: '<!-- open-skills-bot:claim -->',
  prReview: '<!-- open-skills-bot:pr-review -->',
  nextTask: '<!-- open-skills-bot:next-task -->',
  onePr: '<!-- open-skills-bot:one-pr -->',
};
const CLAIM_DAYS = 7;
const MAX_SUGGESTIONS = 3;
const VALIDATE_WORKFLOW = '.github/workflows/validate.yml';
const MAX_PUSH_COMMITS = 20;

const sameLogin = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
const isBot = (user) => !user || user.type === 'Bot' || /\[bot\]$/i.test(user.login || '');
const isOwner = (login, context) => sameLogin(login, context.repo.owner);
const BOT_LOGIN = 'github-actions[bot]';
const EXEMPT_ROLES = ['OWNER', 'MEMBER', 'COLLABORATOR'];
const CLAIMABLE_LABELS = ['good first issue', 'help wanted'];
const ZWSP = String.fromCharCode(0x200b); // stops @mentions in titles from pinging
// Maintainers (owner login or a trusted author_association) skip the limits.
const isExempt = (login, association, context) => isOwner(login, context) || EXEMPT_ROLES.includes(association);
const safe = (text) => String(text || '')
  .replace(/[\r\n]+/g, ' ')
  .replace(/[[\]()!<>#]/g, '')
  .replace(/@(?=\w)/g, `@${ZWSP}`)
  .trim();

// Drop HTML comments, fenced code, quoted lines and inline code so that
// quoting or describing a command does not trigger it.
function stripNoise(text) {
  return String(text || '')
    .replace(/\r\n?/g, '\n')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/(^|\n)[ \t]*(`{3,}|~{3,})[\s\S]*?(?:\n[ \t]*\2[ \t]*(?=\n|$)|$)/g, '\n')
    .split('\n').filter((line) => !/^\s*>/.test(line)).join('\n')
    .replace(/`[^`\n]*`/g, ' ');
}

const OBJ = String.raw`(?:this|it)(?:\s+(?:one|issue|task))?`;
const CLAIM_PHRASES = [
  new RegExp(String.raw`\bi(?:'d|\s+would)\s+(?:like|love)\s+to\s+(?:work\s+on|take|pick\s+up|tackle)\s+${OBJ}\b`, 'g'),
  new RegExp(String.raw`\bi\s+want\s+to\s+(?:work\s+on|take|pick\s+up)\s+${OBJ}\b`, 'g'),
  new RegExp(String.raw`\b(?:can|could|may)\s+i\s+(?:please\s+)?(?:work\s+on|take|pick\s+up|tackle)\s+${OBJ}\b`, 'g'),
  new RegExp(String.raw`\b(?:i(?:'d|\s+would)\s+(?:like|love)\s+to|(?:can|could|may)\s+i)\s+pick\s+(?:this|it)(?:\s+one)?\s+up\b`, 'g'),
  new RegExp(String.raw`\bassign\s+(?:(?:this|it)(?:\s+issue)?\s+to\s+)?me\b`, 'g'),
];
// After the phrase, only the end of the text, punctuation or a few safe words
// (so "take this off the list" or "take it easy" are not claims).
const GOOD_FOLLOW = /^(?:\s*$|\s*[.!?,:;)]|\s+(?:on|if|please)\b)/;
const NEGATION = /\b(?:don't|dont|do\s+not|not|never|no\s+need\s+to|shouldn't|wouldn't)\s+(?:\w+\s+){0,2}$/;

/** Returns 'claim', 'unassign' or null for an issue comment body. */
function parseCommand(body, login = '') {
  const text = stripNoise(body).replace(/[‘’]/g, "'");
  const lower = text.toLowerCase();
  const cmd = /(?:^|\s)\/(take|assign|unassign)(?=$|[\s.!,])([^\n]*)/im.exec(text);
  if (cmd && !NEGATION.test(lower.slice(Math.max(0, cmd.index - 30), cmd.index + 1))) {
    const name = cmd[1].toLowerCase();
    if (name === 'unassign') return 'unassign';
    // "/assign @someone" names another person: not a claim by the commenter.
    const target = /^\s*@([\w-]+)/.exec(cmd[2]);
    if (!target || sameLogin(target[1], login)) return 'claim';
  }
  for (const re of CLAIM_PHRASES) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(lower))) {
      const before = lower.slice(Math.max(0, m.index - 30), m.index);
      const after = lower.slice(m.index + m[0].length);
      if (!NEGATION.test(before) && GOOD_FOLLOW.test(after)) return 'claim';
    }
  }
  return null;
}

function filesFromIssue(body) {
  const found = [];
  for (const m of String(body || '').matchAll(/`([^`\s]+)`/g)) {
    const token = m[1];
    if (!/^[\w.\-/]+$/.test(token)) continue;
    if (!token.includes('/') && !/^(README|CONTRIBUTING|CHANGELOG)\.md$/.test(token)) continue;
    if (!found.includes(token)) found.push(token);
  }
  return found.slice(0, 5);
}

async function suggestIssues(github, context, exclude = []) {
  const { owner, repo } = context.repo;
  const perPage = 50;
  for (const label of CLAIMABLE_LABELS) {
    const picks = [];
    for (let page = 1; page <= 5 && picks.length < MAX_SUGGESTIONS; page++) {
      const { data } = await github.rest.issues.listForRepo({
        owner, repo, state: 'open', labels: label, sort: 'created', direction: 'asc', per_page: perPage, page,
      });
      for (const i of data) {
        if (picks.length < MAX_SUGGESTIONS && !i.pull_request && (!i.assignees || i.assignees.length === 0)
          && !exclude.includes(i.number)) picks.push(i);
      }
      if (data.length < perPage) break;
    }
    if (picks.length) return picks;
  }
  return [];
}

const suggestionList = (issues) => issues.map((i) => `- #${i.number} ${safe(i.title)}`).join('\n');

async function comment(github, context, issue_number, body) {
  const { owner, repo } = context.repo;
  return github.rest.issues.createComment({ owner, repo, issue_number, body });
}

/** Create or update the bot's own comment that carries `marker`. */
async function upsertComment(github, context, issue_number, marker, body) {
  const { owner, repo } = context.repo;
  const comments = await github.paginate(github.rest.issues.listComments, { owner, repo, issue_number, per_page: 100 });
  const mine = comments.find((c) => c.user && c.user.login === BOT_LOGIN && String(c.body || '').includes(marker));
  if (!mine) {
    await github.rest.issues.createComment({ owner, repo, issue_number, body });
    return 'created';
  }
  if (mine.body === body) return 'unchanged';
  await github.rest.issues.updateComment({ owner, repo, comment_id: mine.id, body });
  return 'updated';
}

function welcomeBody(login, issue) {
  const files = filesFromIssue(issue.body);
  const look = files.length
    ? `Files to look at: ${files.map((f) => `\`${f}\``).join(', ')}. The issue description above has the details.`
    : 'The issue description above says what to change and where.';
  return `${MARKERS.claim}
Hi @${login}, it's yours! I've assigned this issue to you. Thanks for picking it up.

1. Fork the repo and create a branch, for example \`issue-${issue.number}\`.
2. Make the change. ${look}
3. Run the checks:
   \`\`\`bash
   python scripts/validate_skills.py
   python -m unittest discover -s tests
   \`\`\`
4. Open a pull request, fill in the template and write \`Closes #${issue.number}\`. If an AI tool helped, say so in the pull request.

Please open a pull request (a draft is fine) within ${CLAIM_DAYS} days, otherwise the issue may be unassigned so someone else can pick it up. Changed your mind? Comment \`/unassign\`. Questions are welcome here any time.`;
}

async function claim({ github, context, core }) {
  const { issue: payloadIssue, comment: c } = context.payload;
  if (!payloadIssue || payloadIssue.pull_request || !c || isBot(c.user)) return 'ignored';
  const command = parseCommand(c.body, c.user.login);
  if (!command) return 'ignored';

  const { owner, repo } = context.repo;
  const login = c.user.login;
  const number = payloadIssue.number;
  const { data: issue } = await github.rest.issues.get({ owner, repo, issue_number: number });
  const assignees = (issue.assignees || []).map((a) => a.login);
  const mine = assignees.some((a) => sameLogin(a, login));

  if (command === 'unassign') {
    if (!mine) return 'ignored';
    await github.rest.issues.removeAssignees({ owner, repo, issue_number: number, assignees: [login] });
    await comment(github, context, number, `${MARKERS.claim}
Done, @${login}, you're unassigned. Thanks for letting us know! Anyone can now claim this issue with \`/take\`.`);
    return 'unassigned';
  }

  if (mine) {
    await comment(github, context, number, `${MARKERS.claim}\n@${login}, you're already assigned to this one. Go for it!`);
    return 'already-yours';
  }

  if (issue.state !== 'open' || assignees.length > 0) {
    const picks = await suggestIssues(github, context, [number]);
    const reason = issue.state !== 'open'
      ? 'This issue is closed, so there is nothing to claim here.'
      : 'This issue is already assigned to someone else, so let\'s leave it with them for now.';
    const more = picks.length
      ? `Here are some open good first issues nobody has claimed yet:\n\n${suggestionList(picks)}\n\nComment \`/take\` on one to claim it.`
      : 'There are no unclaimed good first issues right now. Check back soon, or open a **New skill** issue with your own idea.';
    await comment(github, context, number, `${MARKERS.claim}\nHi @${login}, thanks for your interest! ${reason}\n\n${more}`);
    return issue.state !== 'open' ? 'closed' : 'taken';
  }

  const exempt = isExempt(login, c.author_association, context);
  const labels = (issue.labels || []).map((l) => (typeof l === 'string' ? l : l.name));
  if (!exempt && !labels.some((l) => CLAIMABLE_LABELS.includes(l))) {
    const picks = await suggestIssues(github, context, [number]);
    const more = picks.length
      ? `\n\nThese ones are open for claiming:\n\n${suggestionList(picks)}\n\nComment \`/take\` on one to claim it.` : '';
    await comment(github, context, number, `${MARKERS.claim}
Hi @${login}, thanks for offering! This issue isn't open for claiming, so a maintainer will handle it.${more}`);
    return 'not-claimable';
  }

  const heldIssues = async () => (await github.paginate(github.rest.issues.listForRepo, {
    owner, repo, state: 'open', assignee: login, per_page: 100,
  })).filter((i) => !i.pull_request && i.number !== number);
  const holdingReply = (n) => comment(github, context, number, `${MARKERS.claim}
Hi @${login}, thanks for jumping in! You're already working on #${n}, and we keep it to one issue at a time so everyone gets a chance. Once #${n} is merged, or you comment \`/unassign\` on it, come back and comment \`/take\` here.`);

  if (!exempt) {
    const held = await heldIssues();
    if (held.length) {
      await holdingReply(held[0].number);
      return 'holding';
    }
  }

  const { data: updated } = await github.rest.issues.addAssignees({ owner, repo, issue_number: number, assignees: [login] });
  if (!(updated.assignees || []).some((a) => sameLogin(a.login, login))) {
    core.warning(`Could not assign ${login} to #${number}`);
    await comment(github, context, number, `${MARKERS.claim}
Hi @${login}, I couldn't assign you automatically. A maintainer will assign you shortly.`);
    return 'assign-failed';
  }
  if (!exempt) {
    // Two claims at once on different issues: keep only the earlier one.
    const held = await heldIssues();
    if (held.length) {
      await github.rest.issues.removeAssignees({ owner, repo, issue_number: number, assignees: [login] });
      await holdingReply(held[0].number);
      return 'holding';
    }
  }
  await comment(github, context, number, welcomeBody(login, issue));
  return 'assigned';
}

// ---- pull request checks -------------------------------------------------

function findLinkedIssue(body) {
  const m = /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s*:?\s+#(\d+)\b/i.exec(String(body || ''));
  return m ? Number(m[1]) : null;
}

const normalize = (s) => String(s).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

function parseChecklist(text) {
  const items = [];
  for (const m of String(text || '').matchAll(/^\s*[-*+]\s+\[([ xX])\]\s+(.+?)\s*$/gm)) {
    items.push({ checked: m[1] !== ' ', label: m[2] });
  }
  return items;
}

function similar(a, b) {
  const x = normalize(a);
  const y = normalize(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const [shorter, longer] = x.length <= y.length ? [x, y] : [y, x];
  if (shorter.length >= 15 && longer.includes(shorter)) return true;
  const xs = new Set(x.split(' '));
  const ys = new Set(y.split(' '));
  const common = [...xs].filter((w) => ys.has(w)).length;
  return common / new Set([...xs, ...ys]).size >= 0.6;
}

/** Compare the template's boxes with the PR body. Returns { missing, unticked }. */
function checkTemplate(templateText, prBody, { newSkill }) {
  const wanted = parseChecklist(templateText);
  const given = parseChecklist(prBody);
  const result = { total: wanted.length, found: given.length, unticked: [] };
  for (const box of wanted) {
    if (/^if\s/i.test(box.label)) continue; // conditional box
    if (/new skills? only/i.test(box.label) && !newSkill) continue;
    const similars = given.filter((g) => similar(g.label, box.label));
    const match = similars.find((g) => g.checked) || similars[0];
    if (!match || !match.checked) result.unticked.push(box.label);
  }
  return result;
}

function readTemplate() {
  const file = path.join(process.env.GITHUB_WORKSPACE || process.cwd(), '.github', 'PULL_REQUEST_TEMPLATE.md');
  try { return fs.readFileSync(file, 'utf8'); } catch { return null; }
}

// One open pull request per contributor: if the author already has an older
// open pull request, comment once on this newer one and close it. The older
// pull request is never touched. Returns the older number, or null.
async function enforceOnePr(github, context, pr, openPulls) {
  const { owner, repo } = context.repo;
  const login = pr.user.login;
  const older = openPulls
    .filter((p) => p.number < pr.number && p.state === 'open' && p.user && sameLogin(p.user.login, login))
    .sort((a, b) => a.number - b.number);
  for (const candidate of older) {
    // The list may be stale: only act if the older pull request is still open.
    let current = null;
    try {
      current = (await github.rest.pulls.get({ owner, repo, pull_number: candidate.number })).data;
    } catch (e) {
      if (e && e.status === 404) current = null; else throw e;
    }
    if (!current || current.state !== 'open') continue;
    const n = candidate.number;
    // Close first, so a failed close never leaves a "closing this" comment on an open PR.
    await github.rest.pulls.update({ owner, repo, pull_number: pr.number, state: 'closed' });
    const existing = await github.paginate(github.rest.issues.listComments, { owner, repo, issue_number: pr.number, per_page: 100 });
    if (!existing.some((c) => c.user && c.user.login === BOT_LOGIN && String(c.body || '').includes(MARKERS.onePr))) {
      await comment(github, context, pr.number, `${MARKERS.onePr}
Hi @${login}, thanks for this! We keep it to one open pull request per contributor so reviews stay quick and everyone gets a turn. You already have #${n} open, so I'm closing this one for now. Once #${n} is merged or closed, open a new pull request with this change (or ask a maintainer to reopen this one) and it will be reviewed.`);
    }
    return n;
  }
  return null;
}

async function prReview({ github, context, core }, options = {}) {
  const pr = options.pullRequest || context.payload.pull_request;
  if (!pr || pr.state !== 'open' || isBot(pr.user) || isExempt(pr.user.login, pr.author_association, context)) return 'ignored';
  const { owner, repo } = context.repo;
  const login = pr.user.login;
  const lines = [];

  const openPulls = options.openPulls
    || await github.paginate(github.rest.pulls.list, { owner, repo, state: 'open', per_page: 100 });
  if (await enforceOnePr(github, context, pr, openPulls)) return 'one-pr-closed';

  const linked = findLinkedIssue(pr.body);
  if (!linked) {
    lines.push('- [ ] Linked issue: add `Closes #<issue number>` to the description so the issue closes when this is merged.');
  } else {
    let issue = null;
    try { issue = (await github.rest.issues.get({ owner, repo, issue_number: linked })).data; } catch { issue = null; }
    if (!issue || issue.pull_request) {
      lines.push(`- [ ] Linked issue: #${linked} doesn't look like an issue in this repo. Please check the number.`);
    } else {
      lines.push(`- [x] Linked issue: this pull request closes #${linked}.`);
      const assignees = (issue.assignees || []).map((a) => a.login);
      if (assignees.some((a) => sameLogin(a, login))) {
        lines.push(`- [x] You're assigned to #${linked}.`);
      } else if (assignees.length) {
        lines.push(`- [ ] #${linked} is assigned to someone else. Please check with them on the issue, so nobody's work is wasted.`);
      } else {
        lines.push(`- [ ] #${linked} isn't assigned to you yet. Please comment \`/take\` on #${linked} so nobody else starts the same work.`);
      }
    }
  }

  const files = await github.paginate(github.rest.pulls.listFiles, { owner, repo, pull_number: pr.number, per_page: 100 });
  const newSkills = files
    .filter((f) => f.status === 'added')
    .map((f) => /^skills\/([^/_][^/]*)\/SKILL\.md$/.exec(f.filename))
    .filter(Boolean)
    .map((m) => m[1]);
  const changed = (name) => files.some((f) => f.filename === name);

  // The validate result is only shown when it comes from the real validate
  // workflow. If the PR changes CI or validator files, the result could be
  // faked, so a maintainer confirms it instead.
  const checks = options.checks;
  if (checks && checks.conclusion) {
    const touchesCi = files.some((f) => /^(?:\.github|scripts|tests)\//.test(f.filename)
      || /^(?:\.github|scripts|tests)\//.test(f.previous_filename || ''));
    if (touchesCi) {
      lines.push('- [ ] Checks ran with changes to CI or validator files; a maintainer will confirm the result.');
    } else if (checks.conclusion === 'success') {
      lines.push('- [x] Checks passed.');
    } else if (checks.conclusion === 'failure') {
      const url = /^https:\/\/github\.com\/[\w.\-/]+$/.test(String(checks.url || '')) ? `: ${checks.url}` : '.';
      lines.push(`- [ ] Checks failed, see the run${url}`);
    } else {
      const what = /^[a-z_]{1,30}$/.test(String(checks.conclusion)) ? checks.conclusion : 'unknown';
      lines.push(`- [ ] Checks didn't finish (${what}).`);
    }
  }

  const template = options.templateText !== undefined ? options.templateText : readTemplate();
  if (template) {
    const t = checkTemplate(template, pr.body, { newSkill: newSkills.length > 0 });
    if (t.total && !t.found) {
      lines.push('- [ ] Template checklist: the checklist is missing. Please copy it from the template into the description and tick what applies.');
    } else if (t.unticked.length) {
      lines.push(`- [ ] Template checklist: not ticked yet:\n${t.unticked.map((l) => `  - ${safe(l)}`).join('\n')}`);
    } else if (t.total) {
      lines.push('- [x] Template checklist: all boxes ticked.');
    }
  } else {
    core.warning('Pull request template not found; skipping the checklist check.');
  }

  for (const skill of newSkills) {
    lines.push(changed('README.md')
      ? `- [x] New skill \`${skill}\`: README.md is updated.`
      : `- [ ] New skill \`${skill}\`: add a row for it to the right table in README.md.`);
  }

  const body = `${MARKERS.prReview}
### Pull request checklist

Thanks for the pull request, @${login}! This is an automatic check. It updates itself each time the checks run on a new push, so edits to the description show up after your next push.

${lines.join('\n')}

**Checks:** the \`validate\` workflow runs \`python scripts/validate_skills.py\` and \`python -m unittest discover -s tests\` on this pull request. If this is your first contribution here, a maintainer has to approve the run before it starts, so don't worry if it shows as waiting.

A maintainer will review your pull request soon.`;
  return upsertComment(github, context, pr.number, MARKERS.prReview, body);
}

// Entry point for the pr-review workflow (on: workflow_run of `validate`).
// workflow_run.pull_requests is empty for forks, so the open pull request is
// found by its head commit. The PR body is read from the API at run time, so
// edits to the description are picked up on the next push (next validate run).
async function prReviewFromRun({ github, context, core }, options = {}) {
  const run = context.payload.workflow_run;
  if (!run || run.event !== 'pull_request' || !run.head_sha) return 'ignored';
  const { owner, repo } = context.repo;
  const headRepo = run.head_repository && run.head_repository.full_name;
  if (!headRepo) return 'no-pr';
  const open = await github.paginate(github.rest.pulls.list, { owner, repo, state: 'open', per_page: 100 });
  const pr = open.find((p) => p.head && p.head.sha === run.head_sha
    && p.head.repo && sameLogin(p.head.repo.full_name, headRepo));
  if (!pr) {
    if (core && core.info) core.info(`No open pull request has head ${run.head_sha}.`);
    return 'no-pr';
  }
  // Only trust the result of the real validate workflow file.
  const fromValidate = run.path === VALIDATE_WORKFLOW;
  return prReview({ github, context, core }, {
    ...options, pullRequest: pr, openPulls: open, checks: fromValidate ? { conclusion: run.conclusion, url: run.html_url } : null,
  });
}

async function postNextTask(github, context, pr) {
  if (!pr || !pr.merged || isBot(pr.user) || isExempt(pr.user.login, pr.author_association, context)) return 'ignored';
  const { owner, repo } = context.repo;
  const existing = await github.paginate(github.rest.issues.listComments, { owner, repo, issue_number: pr.number, per_page: 100 });
  if (existing.some((c) => c.user && c.user.login === BOT_LOGIN && String(c.body || '').includes(MARKERS.nextTask))) return 'already-posted';

  const linked = findLinkedIssue(pr.body);
  const picks = await suggestIssues(github, context, linked ? [linked] : []);
  const more = picks.length
    ? `Want to do another one? These issues are open and nobody has claimed them yet:\n\n${suggestionList(picks)}\n\nComment \`/take\` on one to claim it.`
    : 'Got an idea for another skill? Open an issue with the **New skill** template.';
  await comment(github, context, pr.number, `${MARKERS.nextTask}
Merged! Thank you, @${pr.user.login}, for your contribution to Open Skills.

${more}`);
  return 'posted';
}

async function nextTask({ github, context }) {
  return postNextTask(github, context, context.payload.pull_request);
}

// Entry point for the next-task workflow (on: push to main). Finds the merged
// pull request(s) behind the pushed head commit and thanks each author once.
async function nextTaskFromPush({ github, context }) {
  const { owner, repo } = context.repo;
  const base = (context.payload.repository && context.payload.repository.default_branch) || 'main';
  const shas = [];
  const add = (sha) => { if (sha && !/^0+$/.test(sha) && !shas.includes(sha)) shas.push(sha); };
  add(context.payload.after || context.sha);
  for (const c of (context.payload.commits || []).slice(-MAX_PUSH_COMMITS)) add(c && c.id);
  if (!shas.length) return 'ignored';
  const merged = new Map();
  for (const sha of shas) {
    const prs = await github.paginate(github.rest.repos.listPullRequestsAssociatedWithCommit,
      { owner, repo, commit_sha: sha, per_page: 100 });
    for (const p of prs || []) {
      if (p.merged_at && p.base && p.base.ref === base && !merged.has(p.number)) merged.set(p.number, p);
    }
  }
  if (!merged.size) return 'ignored';
  const results = [];
  for (const p of merged.values()) results.push(await postNextTask(github, context, { ...p, merged: true }));
  return results.includes('posted') ? 'posted' : results[0];
}

module.exports = {
  MARKERS, CLAIM_DAYS, parseCommand, stripNoise, filesFromIssue, findLinkedIssue,
  parseChecklist, checkTemplate, upsertComment, suggestIssues, claim, prReview, prReviewFromRun,
  nextTask, nextTaskFromPush,
};

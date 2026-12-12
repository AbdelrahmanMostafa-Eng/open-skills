'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const bot = require('../.github/scripts/bot.js');

const OWNER = 'pkray2012';
const TEMPLATE = fs.readFileSync(path.join(__dirname, '..', '.github', 'PULL_REQUEST_TEMPLATE.md'), 'utf8');

function fakeGithub({ issues = {}, comments = {}, files = [], unassignable = [], pulls = [], assoc = {} } = {}) {
  const calls = [];
  let nextId = 100;
  const rec = (name, fn) => async (p) => { calls.push({ name, p }); return fn(p); };
  const github = {
    calls,
    rest: {
      issues: {
        get: rec('get', (p) => {
          if (!issues[p.issue_number]) { const e = new Error('Not Found'); e.status = 404; throw e; }
          return { data: issues[p.issue_number] };
        }),
        addAssignees: rec('addAssignees', (p) => {
          const issue = issues[p.issue_number];
          for (const a of p.assignees) if (!unassignable.includes(a)) issue.assignees.push({ login: a });
          return { data: issue };
        }),
        removeAssignees: rec('removeAssignees', (p) => {
          const issue = issues[p.issue_number];
          issue.assignees = issue.assignees.filter((a) => !p.assignees.includes(a.login));
          return { data: issue };
        }),
        createComment: rec('createComment', (p) => {
          const c = { id: nextId++, body: p.body, user: { login: 'github-actions[bot]', type: 'Bot' } };
          (comments[p.issue_number] = comments[p.issue_number] || []).push(c);
          return { data: c };
        }),
        updateComment: rec('updateComment', (p) => {
          for (const list of Object.values(comments)) for (const c of list) if (c.id === p.comment_id) c.body = p.body;
          return { data: {} };
        }),
        listComments: rec('listComments', (p) => ({ data: comments[p.issue_number] || [] })),
        listForRepo: rec('listForRepo', (p) => ({
          data: Object.values(issues).filter((i) => i.state === p.state
            && (!p.labels || p.labels.split(',').every((l) => (i.labels || []).some((x) => x.name === l)))
            && (!p.assignee || i.assignees.some((a) => a.login === p.assignee))),
        })),
      },
      pulls: {
        listFiles: rec('listFiles', () => ({ data: files })),
        list: rec('pullsList', (p) => ({ data: pulls.filter((x) => x.state === p.state) })),
        get: rec('pullsGet', (p) => {
          const pr = pulls.find((x) => x.number === p.pull_number);
          if (!pr) { const e = new Error('Not Found'); e.status = 404; throw e; }
          return { data: pr };
        }),
        update: rec('pullsUpdate', (p) => {
          const pr = pulls.find((x) => x.number === p.pull_number);
          if (pr && p.state) pr.state = p.state;
          return { data: pr };
        }),
      },
      repos: {
        listPullRequestsAssociatedWithCommit: rec('assoc', (p) => ({ data: assoc[p.commit_sha] || [] })),
      },
    },
    paginate: async (fn, params) => (await fn(params)).data,
  };
  return github;
}

const issue = (number, extra = {}) => ({
  number, title: `Issue ${number}`, state: 'open', assignees: [], body: '', labels: [{ name: 'good first issue' }], ...extra,
});
const core = { info() {}, warning() {}, notice() {} };
const commentCtx = (number, login, body) => ({
  repo: { owner: OWNER, repo: 'open-skills' },
  payload: { issue: { number }, comment: { body, user: { login, type: 'User' } } },
});
const posted = (gh) => gh.calls.filter((c) => c.name === 'createComment').map((c) => c.p.body);

test('claim matcher: positives', () => {
  for (const text of [
    '/take', '/TAKE', '  /assign', '/assign me', 'Hello! /take', "I'd like to work on this!",
    'I’d like to take this one.', 'I would like to work on this issue, it is my first contribution', '/assign @alice',
    'Can I work on this?', 'could I pick this up?', 'Please assign me', 'please assign it to me',
    'Hi, assign this to me please', "If nobody's on it, I'd like to take this",
  ]) assert.equal(bot.parseCommand(text, 'alice'), 'claim', text);
});

test('claim matcher: negatives', () => {
  for (const text of [
    'Is anyone working on this?', "I'd like to see this skill", "Please don't assign me, just a note",
    'Could you assign me a reviewer?', "Thanks, I'll take a look", "> I'd like to take this",
    '```\n/take\n```', 'Use `/take` to claim', 'see https://example.com/take', '/takeover',
    "I'd like to take this further with the team", 'the maintainer can unassign me later', '/assign @someone',
    '', "I'd like to take this off the list", 'May I take this opportunity to thank everyone',
    'I want to take it easy this week', 'Could I take this as a yes?', "Don't /take this one yet",
  ]) assert.equal(bot.parseCommand(text, 'alice'), null, text);
  assert.equal(bot.parseCommand('/unassign'), 'unassign');
});

test('claim: free issue is assigned with a welcome comment', async () => {
  const gh = fakeGithub({ issues: { 1: issue(1, { body: 'Copy `skills/_template/` to `skills/changelog-writer/`. Run `python x.py`.' }) } });
  assert.equal(await bot.claim({ github: gh, context: commentCtx(1, 'alice', '/take'), core }), 'assigned');
  assert.deepEqual(gh.calls.find((c) => c.name === 'addAssignees').p.assignees, ['alice']);
  const [body] = posted(gh);
  assert.match(body, /@alice, it's yours/);
  assert.match(body, /`skills\/_template\/`, `skills\/changelog-writer\/`/);
  assert.match(body, /python -m unittest discover -s tests/);
  assert.match(body, /Closes #1/);
  assert.match(body, /7 days/);
});

test('claim: taken issue suggests other unclaimed good first issues', async () => {
  const gh = fakeGithub({ issues: {
    1: issue(1, { assignees: [{ login: 'bob' }] }), 2: issue(2), 3: issue(3, { assignees: [{ login: 'x' }] }),
    4: issue(4), 5: issue(5), 6: issue(6),
  } });
  assert.equal(await bot.claim({ github: gh, context: commentCtx(1, 'alice', 'Can I work on this?'), core }), 'taken');
  const [body] = posted(gh);
  assert.match(body, /already assigned to someone else/);
  assert.match(body, /- #2 Issue 2\n- #4 Issue 4\n- #5 Issue 5\n/);
  assert.doesNotMatch(body, /#1 |#3 |#6 /);
  assert.ok(!gh.calls.some((c) => c.name === 'addAssignees'));
});

test('claim: one issue at a time, owner exempt', async () => {
  const gh = fakeGithub({ issues: { 1: issue(1), 2: issue(2, { assignees: [{ login: 'alice' }] }) } });
  assert.equal(await bot.claim({ github: gh, context: commentCtx(1, 'alice', '/take'), core }), 'holding');
  assert.match(posted(gh)[0], /already working on #2/);

  const gh2 = fakeGithub({ issues: { 1: issue(1), 2: issue(2, { assignees: [{ login: OWNER }] }) } });
  assert.equal(await bot.claim({ github: gh2, context: commentCtx(1, OWNER, '/take'), core }), 'assigned');

  const gh3 = fakeGithub({ issues: { 1: issue(1), 2: issue(2, { assignees: [{ login: 'carl' }] }) } });
  const ctx = commentCtx(1, 'carl', '/take');
  ctx.payload.comment.author_association = 'COLLABORATOR';
  assert.equal(await bot.claim({ github: gh3, context: ctx, core }), 'assigned');
});

test('claim: race with a parallel claim keeps only the earlier issue', async () => {
  const issues = { 1: issue(1), 2: issue(2) };
  const gh = fakeGithub({ issues });
  const add = gh.rest.issues.addAssignees;
  gh.rest.issues.addAssignees = async (p) => { issues[2].assignees.push({ login: 'alice' }); return add(p); };
  assert.equal(await bot.claim({ github: gh, context: commentCtx(1, 'alice', '/take'), core }), 'holding');
  assert.deepEqual(issues[1].assignees, []);
  assert.match(posted(gh)[0], /already working on #2/);
});

test('claim: only good first issue or help wanted issues can be claimed', async () => {
  const gh = fakeGithub({ issues: { 1: issue(1, { labels: [{ name: 'bug' }] }), 2: issue(2) } });
  assert.equal(await bot.claim({ github: gh, context: commentCtx(1, 'alice', '/take'), core }), 'not-claimable');
  assert.match(posted(gh)[0], /a maintainer will handle it[\s\S]*- #2 Issue 2/);
  assert.ok(!gh.calls.some((c) => c.name === 'addAssignees'));
});

test('claim: ignored comments, bots and failed assignment', async () => {
  const gh = fakeGithub({ issues: { 1: issue(1) }, unassignable: ['carol'] });
  assert.equal(await bot.claim({ github: gh, context: commentCtx(1, 'alice', 'Nice idea'), core }), 'ignored');
  const botCtx = commentCtx(1, 'x[bot]', '/take');
  botCtx.payload.comment.user.type = 'Bot';
  assert.equal(await bot.claim({ github: gh, context: botCtx, core }), 'ignored');
  assert.equal(gh.calls.length, 0);
  assert.equal(await bot.claim({ github: gh, context: commentCtx(1, 'carol', '/take'), core }), 'assign-failed');
});

test('/unassign removes the current assignee only', async () => {
  const gh = fakeGithub({ issues: { 1: issue(1, { assignees: [{ login: 'alice' }] }) } });
  assert.equal(await bot.claim({ github: gh, context: commentCtx(1, 'bob', '/unassign'), core }), 'ignored');
  assert.equal(await bot.claim({ github: gh, context: commentCtx(1, 'alice', '/unassign'), core }), 'unassigned');
  assert.deepEqual(gh.calls.find((c) => c.name === 'removeAssignees').p.assignees, ['alice']);
  assert.match(posted(gh)[0], /you're unassigned/);
});

const prCtx = (body, extra = {}) => ({
  repo: { owner: OWNER, repo: 'open-skills' },
  payload: { pull_request: { number: 50, state: 'open', body, user: { login: 'alice', type: 'User' }, ...extra } },
});

test('pr-review: comment content and idempotent update', async () => {
  const comments = {};
  const gh = fakeGithub({
    comments,
    issues: { 7: issue(7, { assignees: [{ login: 'bob' }] }) },
    files: [{ filename: 'skills/recipe-scaler/SKILL.md', status: 'added' }],
  });
  const body = 'Closes #7\n\n- [x] `python scripts/validate_skills.py` passes\n- [ ] python -m unittest discover -s tests passes';
  const ctx = prCtx(body);
  assert.equal(await bot.prReview({ github: gh, context: ctx, core }, { templateText: TEMPLATE }), 'created');
  const text = comments[50][0].body;
  assert.ok(text.startsWith(bot.MARKERS.prReview));
  assert.match(text, /- \[x\] Linked issue: this pull request closes #7/);
  assert.match(text, /#7 is assigned to someone else/);
  assert.match(text, /not ticked yet:\n {2}- `python -m unittest/);
  assert.match(text, /README table is updated/);
  assert.doesNotMatch(text, /If an AI tool helped/);
  assert.match(text, /New skill `recipe-scaler`: add a row/);
  assert.match(text, /maintainer has to approve the run/);

  assert.equal(await bot.prReview({ github: gh, context: ctx, core }, { templateText: TEMPLATE }), 'unchanged');
  ctx.payload.pull_request.body = 'no link here';
  assert.equal(await bot.prReview({ github: gh, context: ctx, core }, { templateText: TEMPLATE }), 'updated');
  assert.equal(comments[50].length, 1);
  assert.match(comments[50][0].body, /add `Closes #<issue number>`/);
  assert.match(comments[50][0].body, /checklist is missing/);
});

test('pr-review: skips owner and bots', async () => {
  const gh = fakeGithub();
  assert.equal(await bot.prReview({ github: gh, context: prCtx('x', { user: { login: OWNER, type: 'User' } }), core }), 'ignored');
  assert.equal(await bot.prReview({ github: gh, context: prCtx('x', { user: { login: 'dependabot[bot]', type: 'Bot' } }), core }), 'ignored');
  const member = prCtx('x', { author_association: 'MEMBER' });
  assert.equal(await bot.prReview({ github: gh, context: member, core }), 'ignored');
  assert.equal(gh.calls.length, 0);
});

test('suggestions strip link syntax and defuse mentions in titles', async () => {
  const gh = fakeGithub({ issues: { 4: issue(4, { title: '![x](http://e.x) <b>#5 @bob' }) } });
  await bot.nextTask({ github: gh, context: prCtx('', { merged: true }), core });
  const zw = String.fromCharCode(0x200b);
  assert.ok(posted(gh)[0].includes(`- #4 xhttp://e.x b5 @${zw}bob\n`), posted(gh)[0]);
});

test('next-task: thanks author and suggests issues, falls back to help wanted', async () => {
  const gh = fakeGithub({ issues: {
    7: issue(7), 8: issue(8), 9: issue(9, { assignees: [{ login: 'z' }] }),
  } });
  const ctx = prCtx('Fixes #7', { merged: true });
  assert.equal(await bot.nextTask({ github: gh, context: ctx, core }), 'posted');
  const [text] = posted(gh);
  assert.match(text, /Thank you, @alice/);
  assert.match(text, /- #8 Issue 8\n\nComment `\/take` on one to claim it/);
  assert.equal(await bot.nextTask({ github: gh, context: ctx, core }), 'already-posted');

  const gh2 = fakeGithub({ issues: { 3: issue(3, { labels: [{ name: 'help wanted' }] }) } });
  await bot.nextTask({ github: gh2, context: prCtx('', { merged: true }), core });
  assert.match(posted(gh2)[0], /- #3 Issue 3/);
  assert.equal(await bot.nextTask({ github: gh2, context: prCtx('', { merged: false }), core }), 'ignored');
});

const openPr = (number, sha, extra = {}) => ({
  number, state: 'open', body: 'Closes #7', user: { login: 'alice', type: 'User' }, author_association: 'CONTRIBUTOR',
  head: { sha, repo: { full_name: 'alice/open-skills' } }, ...extra,
});
const runCtxBase = (run) => ({
  repo: { owner: OWNER, repo: 'open-skills' },
  payload: { workflow_run: {
    event: 'pull_request', path: '.github/workflows/validate.yml', head_sha: 'abc', conclusion: 'success', html_url: 'https://github.com/pkray2012/open-skills/actions/runs/1',
    head_repository: { full_name: 'alice/open-skills' }, pull_requests: [], ...run,
  } },
});

const runCtx = runCtxBase;

test('pr-review from workflow_run: finds the fork PR by head sha and adds the checks line', async () => {
  const comments = {};
  const gh = fakeGithub({
    comments, issues: { 7: issue(7, { assignees: [{ login: 'alice' }] }) },
    pulls: [openPr(49, 'zzz', { user: { login: 'bob', type: 'User' } }), openPr(50, 'abc'), openPr(51, 'abc', { head: { sha: 'abc', repo: { full_name: 'mallory/open-skills' } } })],
  });
  assert.equal(await bot.prReviewFromRun({ github: gh, context: runCtx(), core }, { templateText: TEMPLATE }), 'created');
  assert.deepEqual(Object.keys(comments), ['50']);
  assert.match(comments[50][0].body, /- \[x\] Checks passed\./);
  assert.match(comments[50][0].body, /You're assigned to #7/);

  assert.equal(await bot.prReviewFromRun({ github: gh, context: runCtx({ conclusion: 'failure' }), core }, { templateText: TEMPLATE }), 'updated');
  assert.match(comments[50][0].body, /- \[ \] Checks failed, see the run: https:\/\/github\.com\/pkray2012\/open-skills\/actions\/runs\/1/);
  assert.equal(comments[50].length, 1);

  for (const [conclusion, text] of [['cancelled', /- \[ \] Checks didn't finish \(cancelled\)\./],
    ['timed_out', /Checks didn't finish \(timed_out\)/], ['action_required', /Checks didn't finish \(action_required\)/]]) {
    await bot.prReviewFromRun({ github: gh, context: runCtx({ conclusion }), core }, { templateText: TEMPLATE });
    assert.match(comments[50][0].body, text);
  }
});

test('pr-review from workflow_run: checks line only from validate.yml and not trusted when CI files change', async () => {
  const comments = {};
  const gh = fakeGithub({ comments, pulls: [openPr(50, 'abc')] });
  assert.equal(await bot.prReviewFromRun({ github: gh, context: runCtx({ path: '.github/workflows/evil.yml' }), core },
    { templateText: TEMPLATE }), 'created');
  assert.match(comments[50][0].body, /Pull request checklist/);
  assert.doesNotMatch(comments[50][0].body, /Checks (passed|failed|didn't|ran)/);

  for (const filename of ['.github/scripts/bot.js', 'scripts/validate_skills.py', 'tests/test_validate_skills.py']) {
    const c2 = {};
    const gh2 = fakeGithub({ comments: c2, pulls: [openPr(50, 'abc')], files: [{ filename, status: 'modified' }] });
    await bot.prReviewFromRun({ github: gh2, context: runCtx(), core }, { templateText: TEMPLATE });
    assert.match(c2[50][0].body, /- \[ \] Checks ran with changes to CI or validator files; a maintainer will confirm the result\./);
    assert.doesNotMatch(c2[50][0].body, /Checks passed/);
  }
});

test('pr-review from workflow_run: head repo must be known on both sides and match', async () => {
  const noRepo = fakeGithub({ pulls: [openPr(50, 'abc', { head: { sha: 'abc', repo: null } })] });
  assert.equal(await bot.prReviewFromRun({ github: noRepo, context: runCtx(), core }), 'no-pr');
  const gh = fakeGithub({ pulls: [openPr(50, 'abc')] });
  assert.equal(await bot.prReviewFromRun({ github: gh, context: runCtx({ head_repository: null }), core }), 'no-pr');
  const comments = {};
  const gh2 = fakeGithub({ comments, pulls: [openPr(50, 'abc')] });
  assert.equal(await bot.prReviewFromRun({ github: gh2, context: runCtx({ head_repository: { full_name: 'Alice/Open-Skills' } }), core },
    { templateText: TEMPLATE }), 'created');
});

test('pr-review from workflow_run: no matching PR, push runs, owner and bots are no-ops', async () => {
  const gh = fakeGithub({ pulls: [openPr(50, 'other')] });
  assert.equal(await bot.prReviewFromRun({ github: gh, context: runCtx(), core }), 'no-pr');
  assert.equal(await bot.prReviewFromRun({ github: gh, context: runCtx({ event: 'push' }), core }), 'ignored');
  assert.equal(await bot.prReviewFromRun({ github: gh, context: { repo: runCtx().repo, payload: {} }, core }), 'ignored');

  for (const extra of [{ user: { login: OWNER, type: 'User' } }, { user: { login: 'dependabot[bot]', type: 'Bot' } },
    { author_association: 'COLLABORATOR' }]) {
    const gh2 = fakeGithub({ pulls: [openPr(50, 'abc', extra)] });
    assert.equal(await bot.prReviewFromRun({ github: gh2, context: runCtx(), core }), 'ignored');
    assert.ok(!gh2.calls.some((c) => c.name === 'createComment'));
  }
});

const closedPrs = (gh) => gh.calls.filter((c) => c.name === 'pullsUpdate' && c.p.state === 'closed').map((c) => c.p.pull_number);

test('one open PR: a second PR by the same author is commented on once and closed, no checklist', async () => {
  const comments = {};
  const pulls = [openPr(40, 'old'), openPr(50, 'abc', { user: { login: 'Alice', type: 'User' } })];
  const gh = fakeGithub({ comments, pulls, issues: { 7: issue(7, { assignees: [{ login: 'alice' }] }) } });
  assert.equal(await bot.prReviewFromRun({ github: gh, context: runCtx(), core }, { templateText: TEMPLATE }), 'one-pr-closed');
  assert.deepEqual(closedPrs(gh), [50]);
  assert.equal(pulls[0].state, 'open');
  assert.equal(comments[50].length, 1);
  const text = comments[50][0].body;
  assert.ok(text.startsWith(bot.MARKERS.onePr));
  assert.match(text, /Hi @Alice, thanks for this! We keep it to one open pull request per contributor/);
  assert.match(text, /You already have #40 open, so I'm closing this one for now\. Once #40 is merged or closed, open a new pull request with this change/);
  assert.ok(!Object.values(comments).flat().some((c) => c.body.includes(bot.MARKERS.prReview)));
  assert.ok(!gh.calls.some((c) => c.name === 'listFiles'));
  assert.ok(!(comments[40] || []).length);

  // Idempotent: a re-run (for example after a reopen) does not post the comment again.
  pulls[1].state = 'open';
  assert.equal(await bot.prReviewFromRun({ github: gh, context: runCtx(), core }, { templateText: TEMPLATE }), 'one-pr-closed');
  assert.equal(comments[50].length, 1);
  assert.deepEqual(closedPrs(gh), [50, 50]);
});

test('one open PR: the older PR gets the checklist as usual', async () => {
  const comments = {};
  const pulls = [openPr(40, 'abc'), openPr(50, 'new')];
  const gh = fakeGithub({ comments, pulls });
  assert.equal(await bot.prReviewFromRun({ github: gh, context: runCtx(), core }, { templateText: TEMPLATE }), 'created');
  assert.ok(comments[40][0].body.startsWith(bot.MARKERS.prReview));
  assert.deepEqual(closedPrs(gh), []);
  assert.ok(!comments[50]);
});

test('one open PR: exempt authors and different authors are not closed', async () => {
  for (const extra of [{ user: { login: OWNER, type: 'User' } }, { author_association: 'MEMBER' }, { author_association: 'COLLABORATOR' }]) {
    const gh = fakeGithub({ pulls: [openPr(40, 'old', extra), openPr(50, 'abc', extra)] });
    assert.equal(await bot.prReviewFromRun({ github: gh, context: runCtx(), core }, { templateText: TEMPLATE }), 'ignored');
    assert.deepEqual(closedPrs(gh), []);
    assert.ok(!gh.calls.some((c) => c.name === 'createComment'));
  }
  const comments = {};
  const gh = fakeGithub({ comments, pulls: [openPr(40, 'old', { user: { login: 'bob', type: 'User' } }), openPr(50, 'abc')] });
  assert.equal(await bot.prReviewFromRun({ github: gh, context: runCtx(), core }, { templateText: TEMPLATE }), 'created');
  assert.deepEqual(closedPrs(gh), []);
  assert.ok(comments[50][0].body.startsWith(bot.MARKERS.prReview));
});

test('one open PR: nothing is closed if the older PR was closed in the meantime', async () => {
  const comments = {};
  const pulls = [openPr(40, 'old'), openPr(50, 'abc')];
  const gh = fakeGithub({ comments, pulls });
  const list = gh.rest.pulls.list;
  gh.rest.pulls.list = async (p) => { const r = await list(p); pulls[0].state = 'closed'; return r; };
  assert.equal(await bot.prReviewFromRun({ github: gh, context: runCtx(), core }, { templateText: TEMPLATE }), 'created');
  assert.deepEqual(closedPrs(gh), []);
  assert.equal(comments[50].length, 1);
  assert.ok(comments[50][0].body.startsWith(bot.MARKERS.prReview));
});

const pushCtx = (after, commits = []) => ({
  repo: { owner: OWNER, repo: 'open-skills' }, sha: after,
  payload: { after, commits, repository: { default_branch: 'main' } },
});
const mergedPr = (number, extra = {}) => ({
  number, body: 'Fixes #7', user: { login: 'alice', type: 'User' }, author_association: 'CONTRIBUTOR',
  merged_at: '2026-12-13T00:00:00Z', base: { ref: 'main' }, ...extra,
});

test('next-task from push: merged PR gets the comment once', async () => {
  const gh = fakeGithub({ issues: { 7: issue(7), 8: issue(8) }, assoc: { abc: [mergedPr(50)] } });
  assert.equal(await bot.nextTaskFromPush({ github: gh, context: pushCtx('abc'), core }), 'posted');
  assert.equal(gh.calls.find((c) => c.name === 'createComment').p.issue_number, 50);
  assert.match(posted(gh)[0], /Thank you, @alice[\s\S]*- #8 Issue 8/);
  assert.equal(await bot.nextTaskFromPush({ github: gh, context: pushCtx('abc'), core }), 'already-posted');
  assert.equal(posted(gh).length, 1);
});

test('next-task from push: unmerged, other base, owner and maintainers are no-ops', async () => {
  const gh = fakeGithub({ issues: { 8: issue(8) }, assoc: {
    a: [mergedPr(50, { merged_at: null })],
    b: [mergedPr(51, { base: { ref: 'dev' } })],
    c: [mergedPr(52, { user: { login: OWNER, type: 'User' } })],
    d: [mergedPr(53, { author_association: 'MEMBER' })],
    e: [mergedPr(54, { user: { login: 'renovate[bot]', type: 'Bot' } })],
  } });
  assert.equal(await bot.nextTaskFromPush({ github: gh, context: pushCtx('a'), core }), 'ignored');
  assert.equal(await bot.nextTaskFromPush({ github: gh, context: pushCtx('b'), core }), 'ignored');
  assert.equal(await bot.nextTaskFromPush({ github: gh, context: pushCtx('c'), core }), 'ignored');
  assert.equal(await bot.nextTaskFromPush({ github: gh, context: pushCtx('d'), core }), 'ignored');
  assert.equal(await bot.nextTaskFromPush({ github: gh, context: pushCtx('e'), core }), 'ignored');
  assert.equal(await bot.nextTaskFromPush({ github: gh, context: pushCtx('none'), core }), 'ignored');
  assert.equal(posted(gh).length, 0);
});

test('next-task from push: looks at pushed commits and de-duplicates PRs', async () => {
  const gh = fakeGithub({ issues: { 8: issue(8) }, assoc: {
    head: [mergedPr(50)], c1: [mergedPr(50)], c2: [mergedPr(60, { user: { login: 'bob', type: 'User' } })],
  } });
  const commits = [{ id: 'c1' }, { id: 'c2' }, { id: 'head' }];
  assert.equal(await bot.nextTaskFromPush({ github: gh, context: pushCtx('head', commits), core }), 'posted');
  const targets = gh.calls.filter((c) => c.name === 'createComment').map((c) => c.p.issue_number).sort();
  assert.deepEqual(targets, [50, 60]);

  const many = Array.from({ length: 30 }, (_, i) => ({ id: `x${i}` }));
  const gh2 = fakeGithub({ assoc: {} });
  await bot.nextTaskFromPush({ github: gh2, context: pushCtx('head', many), core });
  assert.equal(gh2.calls.filter((c) => c.name === 'assoc').length, 21);
});

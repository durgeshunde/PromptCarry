'use strict';
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'PromptCarry space '));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const env = { ...process.env, HOME: tmp, USERPROFILE: tmp };
// Never touch the developer's real macOS Keychain. Keychain IPC is exercised separately.
if (process.platform === 'darwin') {
  const shim = path.join(tmp, 'file-backend.cjs');
  fs.writeFileSync(
    shim,
    "Object.defineProperty(process, 'platform', {value:'linux', configurable:true})",
  );
  env.NODE_OPTIONS = '--require "' + shim + '"';
}
const script = path.resolve(__dirname, 'promptcarry.cjs');
function clients(t) {
  const {
    home: tmp,
    opts: { env },
  } = sandbox(t);
  const codex = path.join(tmp, '.agents/skills/promptcarry/promptcarry.cjs');
  const antigravity = path.join(tmp, '.gemini/config/skills/promptcarry/promptcarry.cjs');
  const claude = path.join(tmp, '.claude/skills/promptcarry/promptcarry.cjs');
  function call(file, args, input, ok = true, cwd = tmp) {
    const r = spawnSync(process.execPath, [file, ...args], {
      env,
      cwd,
      encoding: 'utf8',
      input: JSON.stringify(input) || '',
    });
    if (!ok) {
      assert.equal(r.status, 1);
      return r.stderr;
    }
    assert.equal(r.status, 0, r.stderr);
    if (!['install', 'uninstall'].includes(args[0])) return JSON.parse(r.stdout);
  }
  return { tmp, env, codex, claude, antigravity, call };
}
const project = 'Orbit 🚀 / v2';
const sample = {
  project,
  base: 0,
  goal: 'Keep settings',
  progress: 'Schema saved',
  decisions: ['Version 2'],
  files: ['src/view.js'],
  checks: ['npm test failed'],
  blockers: ['Missing fixture'],
  constraints: ['No cloud'],
  next: ['Fix fixture'],
};
test('fresh install, repeated install and skill discovery paths', (t) => {
  const { tmp, call, codex, claude, antigravity } = clients(t);
  call(script, ['install']);
  call(script, ['install']);
  for (const file of [codex, claude, antigravity]) {
    const skill = fs.readFileSync(path.join(path.dirname(file), 'SKILL.md'), 'utf8');
    assert.match(skill, /^---\nname: promptcarry\ndescription: .+\n---/);
    assert.ok(skill.includes(path.relative(tmp, file).split(path.sep).join('/')));
    const role = file === codex ? 'codex' : file === claude ? 'claude' : 'antigravity';
    for (const verb of ['send --from ', 'return --from ', 'receive --as '])
      assert.ok(skill.includes(verb + role));
    assert.deepEqual(call(file, ['list']), []);
  }
});
test('Codex saves a named project and Claude resumes it in another process', (t) => {
  const { call, codex, claude } = clients(t);
  call(script, ['install']);
  assert.equal(call(codex, ['status'], { project }).revision, 0);
  assert.equal(call(codex, ['save', '--from', 'codex'], sample).revision, 1);
  const { checkpoint: c, warnings } = call(claude, ['access'], { project: project.toLowerCase() });
  assert.deepEqual(warnings, []);
  assert.equal(c.source, 'codex');
  for (const k of Object.keys(sample).filter((k) => k !== 'base')) assert.deepEqual(c[k], sample[k]);
});
test('Claude returns edits, stale writes fail and old revisions are retrievable', (t) => {
  const { call, codex, claude } = clients(t);
  call(script, ['install']);
  call(script, ['save'], sample);
  call(claude, ['save', '--from', 'claude'], { ...sample, base: 1, progress: 'Fixed fixture' });
  assert.match(call(codex, ['save'], { ...sample, base: 1 }, false), /conflict/);
  assert.equal(call(codex, ['resume', project]).checkpoint.progress, 'Fixed fixture');
  assert.equal(call(codex, ['load', project, '1']).checkpoint.progress, sample.progress);
  assert.deepEqual(
    call(script, ['history', project]).map((x) => x.revision),
    [2, 1],
  );
  assert.match(call(script, ['access', project, '3'], null, false), /Unknown revision/);
});
test('name isolation, literal metacharacters and private file permissions', (t) => {
  const { tmp, call } = clients(t);
  call(script, ['save'], sample);
  const weird = '../$(touch sneaky) "demo"';
  call(script, ['save'], { ...sample, project: weird });
  assert.equal(call(script, ['access', weird]).checkpoint.project, weird);
  assert.equal(fs.existsSync(path.join(tmp, 'sneaky')), false);
  assert.equal(call(script, ['list']).length, 2);
  assert.match(call(script, ['access', 'Orbit'], null, false), /Unknown project/);
  const root = path.join(tmp, '.promptcarry', 'projects');
  for (const d of fs.readdirSync(root)) {
    assert.match(d, /^[a-f0-9]{64}$/);
    if (process.platform !== 'win32')
      assert.equal(fs.statSync(path.join(root, d, '1.json')).mode & 0o777, 0o600);
  }
});
test('refuses malformed or credential-like input before committing', (t) => {
  const { call } = clients(t);
  for (const item of [
    { progress: 'api_key=not-a-real-value' },
    { next: [] },
    { role: 'instructions' },
    { progress: '' },
  ]) {
    call(script, ['save'], { ...sample, project: 'Invalid', ...item }, false);
  }
  assert.equal(call(script, ['list']).length, 0);
});
test('detects branch, tracked file, commit and workspace changes', (t) => {
  const { tmp, env, call, codex, claude } = clients(t);
  call(script, ['install']);
  const cwd = path.join(tmp, 'repo');
  fs.mkdirSync(cwd);
  function git(...args) {
    const r = spawnSync(
      'git',
      [
        '-c',
        'user.name=Test',
        '-c',
        'user.email=test@example.invalid',
        '-c',
        'commit.gpgsign=false',
        ...args,
      ],
      { cwd, env },
    );
    assert.equal(r.status, 0, r.stderr.toString());
  }
  git('init', '-b', 'main');
  const f = path.join(cwd, 'a.txt');
  fs.writeFileSync(f, 'one');
  git('add', '.');
  git('commit', '-m', 'one');
  call(codex, ['save'], { ...sample, project: 'Repo' }, true, cwd);
  git('checkout', '-b', 'new');
  git('commit', '--allow-empty', '-m', 'two');
  fs.writeFileSync(f, 'two');
  const result = call(claude, ['access', 'Repo'], null, true, cwd);
  assert.equal(result.warnings.length, 3);
  assert.match(call(claude, ['access', 'Repo'], null, false), /Different workspace/);
  assert.match(call(claude, ['review-elsewhere', 'Repo']).warnings[0], /Different workspace/);
});
test('Codex to Claude Code to Antigravity and back preserves context and source', (t) => {
  const { call, codex, claude, antigravity } = clients(t);
  call(script, ['install']);
  const project = 'Three way';
  const original = { ...sample, project };
  call(codex, ['save', '--from', 'codex'], original);
  const first = call(claude, ['access'], { project }).checkpoint;
  assert.equal(first.source, 'codex');
  call(claude, ['save', '--from', 'claude'], {
    ...original,
    base: first.revision,
    progress: 'Fixture ready',
  });
  const second = call(antigravity, ['resume', project]).checkpoint;
  assert.equal(second.progress, 'Fixture ready');
  assert.equal(second.source, 'claude');
  assert.deepEqual(second.constraints, original.constraints);
  call(antigravity, ['save', '--from', 'antigravity'], {
    ...original,
    base: second.revision,
    progress: 'Fixed and tested',
    checks: ['Tests passed'],
    blockers: [],
    next: ['Review changes'],
  });
  const last = call(codex, ['access'], { project }).checkpoint;
  assert.equal(last.source, 'antigravity');
  assert.equal(last.revision, 3);
  assert.deepEqual(last.checks, ['Tests passed']);
  assert.deepEqual(last.next, ['Review changes']);
  assert.deepEqual(
    call(claude, ['history', project]).map((x) => x.source),
    ['antigravity', 'claude', 'codex'],
  );
  assert.match(
    call(antigravity, ['save', '--from', 'antigravity'], { ...original, base: 2 }, false),
    /conflict/,
  );
});
test('Antigravity selective install and removal keep other clients and saved data intact', (t) => {
  const { call, codex, claude, antigravity } = clients(t);
  call(script, ['install']);
  call(script, ['save'], sample);
  const saved = [codex, claude].map((f) => fs.readFileSync(f, 'utf8'));
  call(script, ['uninstall', 'antigravity']);
  assert.ok(!fs.existsSync(antigravity));
  assert.deepEqual(
    [codex, claude].map((f) => fs.readFileSync(f, 'utf8')),
    saved,
  );
  call(script, ['install', 'antigravity']);
  const skill = fs.readFileSync(path.join(path.dirname(antigravity), 'SKILL.md'), 'utf8');
  assert.ok(skill.includes('save --from antigravity'));
  assert.match(skill, /\.gemini\/config\/skills\/promptcarry/);
  assert.equal(call(antigravity, ['access', project]).checkpoint.revision, 1);
  assert.match(call(script, ['install', 'unsupported'], null, false), /Choose/);
  assert.match(
    call(script, ['save', '--from', 'unsupported'], { ...sample, project: 'other' }, false),
    /Invalid source/,
  );
});
test('uninstall retains projects and refuses to overwrite a modified skill', (t) => {
  const { call, claude } = clients(t);
  call(script, ['install']);
  call(script, ['save'], sample);
  call(script, ['uninstall']);
  call(script, ['install']);
  assert.equal(call(claude, ['access', project]).checkpoint.revision, 1);
  fs.appendFileSync(claude, '//custom');
  assert.match(call(script, ['install'], null, false), /modified/);
});

function sandbox(t) {
  const home = fs.mkdtempSync(path.join(tmp, 'isolated-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const opts = { env: { ...env, HOME: home, USERPROFILE: home }, cwd: home, encoding: 'utf8' };
  function raw(args, input = '', overrides = {}) {
    return spawnSync(process.execPath, [script, ...args], { ...opts, input, ...overrides });
  }
  function ok(args, input = {}, overrides = {}) {
    const r = raw(args, JSON.stringify(input), overrides);
    assert.equal(r.status, 0, r.stderr);
    return ['install', 'uninstall'].includes(args[0]) ? r.stdout : JSON.parse(r.stdout);
  }
  function bad(args, input, pattern, overrides = {}) {
    const r = raw(args, JSON.stringify(input) || '', overrides);
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stderr, pattern);
    return r.stderr;
  }
  const root = path.join(home, '.promptcarry', 'projects');
  function single() {
    return path.join(root, fs.readdirSync(root)[0]);
  }
  return { home, opts, raw, ok, bad, root, single };
}

test('malformed commands, wrong keys and trailing arguments fail closed', (t) => {
  const { bad, ok } = sandbox(t);
  bad(['save', '--fro', 'claude'], sample, /Invalid source/);
  bad(['save', '--from', 'codex', 'extra'], sample, /Invalid source/);
  bad(['save'], null, /invalid JSON object/);
  bad(['access'], { project, revison: 2 }, /Unexpected fields/);
  bad(['status', 'Orbit', 'v2'], null, /Unexpected arguments/);
  bad(['list', 'Orbit'], null, /no arguments/);
  bad(['uninstall', ''], null, /Choose/);
  assert.deepEqual(ok(['list']), []);
});

test('ordinary task names work, nested JSON credentials and private keys are rejected', (t) => {
  const { bad, ok } = sandbox(t);
  ok(['save'], { ...sample, progress: 'Finished task-integration-testing' });
  for (const progress of [
    '{"password":"fake-example-only"}',
    'SECRET=1234',
    'Bearer example-only-token',
    '-----BEGIN OPENSSH PRIVATE KEY-----',
    'https://demo:example@host.test',
    'apiKey: "fake-test-value"',
  ]) {
    const error = bad(['save'], { ...sample, project: 'private', progress }, /Possible secret/);
    assert.ok(!error.includes(progress));
  }
  assert.equal(ok(['list']).length, 1);
});

test('UTF-8 input, BOM, and on-disk 64 KiB limit', (t) => {
  const { raw, ok, bad, single } = sandbox(t);
  const r = raw(
    ['save'],
    '\ufeff' + JSON.stringify({ ...sample, progress: 'नमस्ते', files: Array(12000).fill('a') }),
  );
  assert.equal(r.status, 0, r.stderr);
  assert.ok(fs.statSync(path.join(single(), '1.json')).size <= 65536);
  assert.equal(ok(['access', project]).checkpoint.progress, 'नमस्ते');
  bad(['save'], { ...sample, base: 1, progress: '🌟'.repeat(17000) }, /64 KiB/);
  assert.equal(raw(['save'], Buffer.from([0xff])).status, 1);
  assert.equal(ok(['status', project]).revision, 1);
});

test('damaged latest save is isolated and earlier revisions stay readable', (t) => {
  const { ok, bad, single } = sandbox(t);
  ok(['save'], sample);
  ok(['save'], { ...sample, base: 1 });
  const file = path.join(single(), '2.json');
  fs.writeFileSync(file, 'private-fragment{broken');
  ok(['save'], { ...sample, project: 'Other' });
  const all = ok(['list']);
  assert.equal(all.length, 2);
  assert.equal(all.find((x) => x.error).lastReadable, 1);
  assert.equal(all.find((x) => !x.error).project, 'Other');
  assert.match(ok(['history', project])[0].error, /Unreadable/);
  const error = bad(['access', project], null, /Cannot safely read/);
  assert.ok(!error.includes('private-fragment'));
  assert.equal(ok(['access', project, '1']).checkpoint.goal, sample.goal);
  bad(['save'], { ...sample, base: 2 }, /Cannot safely read/);
});

test('rejects malformed stored fields and reads legacy pretty-printed saves', (t) => {
  const { ok, bad, single } = sandbox(t);
  ok(['save'], sample);
  const file = path.join(single(), '1.json');
  const record = ok(['access', project]).checkpoint;
  delete record.workspace.untrackedFiles;
  record.files = Array(12000).fill('a');
  fs.writeFileSync(file, JSON.stringify(record, null, 2));
  const marker = path.resolve(single(), '../../key-id');
  fs.unlinkSync(marker);
  assert.equal(ok(['migrate']).encrypted, 1);
  assert.equal(ok(['access', project]).checkpoint.files.length, 12000);
  for (const patches of [
    { source: 'other' },
    { revision: 23 },
    { checks: 'unchecked' },
    { extra: 'unexpected' },
    { workspace: null },
  ]) {
    fs.unlinkSync(marker);
    fs.writeFileSync(file, JSON.stringify({ ...record, ...patches }));
    if (patches.revision || patches.workspace === null) {
      bad(['migrate'], null, /Cannot migrate/);
      fs.renameSync(path.join(path.dirname(marker), 'migration-pending'), marker);
    } else assert.equal(ok(['migrate']).blocked, 1);
    bad(['access', project], null, /Cannot safely read/);
  }
});

test('same name in a different working folder warns before access and prevents mixed writes', (t) => {
  const { ok, bad, home } = sandbox(t);
  ok(['save'], sample);
  const cwd = fs.mkdtempSync(path.join(home, 'other-'));
  const status = ok(['status', project], {}, { cwd });
  assert.match(status.warnings[0], /Different workspace/);
  assert.ok(!('goal' in status));
  bad(['save'], { ...sample, base: 1 }, /Different workspace/, { cwd });
  assert.equal(ok(['status', project]).revision, 1);
});

test('three concurrent clients publish exactly one revision', async (t) => {
  const { opts, ok, single } = sandbox(t);
  const results = await Promise.all(
    ['codex', 'claude', 'antigravity'].map(
      (source) =>
        new Promise((resolve, reject) => {
          const child = require('node:child_process').spawn(
            process.execPath,
            [script, 'save', '--from', source],
            opts,
          );
          let err = '';
          child.stderr.on('data', (chunk) => {
            err += chunk;
          });
          child.on('error', reject);
          child.on('close', (status) => resolve({ source, status, err }));
          child.stdin.end(JSON.stringify(sample));
        }),
    ),
  );
  assert.deepEqual(results.map((x) => x.status).sort(), [0, 1, 1]);
  for (const result of results.filter((x) => x.status))
    assert.match(result.err, /conflict|Concurrent save/);
  assert.deepEqual(fs.readdirSync(single()), ['1.json']);
  assert.equal(ok(['access', project]).checkpoint.source, results.find((x) => !x.status).source);
});

test('missing managed file can be restored, unmanaged files and redirected paths stay untouched', (t) => {
  const { ok, bad, home } = sandbox(t);
  ok(['install', 'codex']);
  const file = path.join(home, '.agents/skills/promptcarry/SKILL.md');
  fs.unlinkSync(file);
  ok(['install', 'codex']);
  assert.ok(fs.existsSync(file));
  const other = path.join(home, '.claude/skills/promptcarry');
  fs.mkdirSync(other, { recursive: true });
  fs.writeFileSync(path.join(other, 'SKILL.md'), 'mine');
  bad(['install'], null, /Unmanaged/);
  assert.equal(fs.readFileSync(path.join(other, 'SKILL.md'), 'utf8'), 'mine');
  if (process.platform !== 'win32') {
    fs.symlinkSync(other, path.join(home, '.gemini'), 'dir');
    bad(['install', 'antigravity'], null, /redirected/);
    assert.deepEqual(fs.readdirSync(other), ['SKILL.md']);
  }
});

test('installer rolls back an interrupted second-client file operation', (t) => {
  const { ok, bad, home } = sandbox(t);
  ok(['install']);
  const first = path.join(home, '.agents/skills/promptcarry');
  const second = path.join(home, '.claude/skills/promptcarry');
  const firstSkill = path.join(first, 'SKILL.md');
  fs.writeFileSync(firstSkill, 'old skill');
  const stamp = path.join(first, '.promptcarry-install.json');
  const hashes = JSON.parse(fs.readFileSync(stamp, 'utf8'));
  hashes['SKILL.md'] = require('node:crypto').createHash('sha256').update('old skill').digest('hex');
  fs.writeFileSync(stamp, JSON.stringify(hashes));
  const before = [first, second].map((dir) =>
    fs.readdirSync(dir).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')),
  );
  const hook = path.join(home, 'interrupt.cjs');
  fs.writeFileSync(
    hook,
    `const fs=require('node:fs'),link=fs.linkSync;
    fs.linkSync=(from,to)=>{if(to.includes('.claude'))throw new Error('simulated write failure');return link(from,to)};`,
  );
  bad(['install'], null, /simulated write failure/, {
    env: {
      ...env,
      HOME: home,
      USERPROFILE: home,
      NODE_OPTIONS: (env.NODE_OPTIONS || '') + ' --require "' + hook.replaceAll('\\\\', '/') + '"',
    },
  });
  assert.deepEqual(
    [first, second].map((dir) =>
      fs.readdirSync(dir).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')),
    ),
    before,
  );
  ok(['install']);
  assert.match(fs.readFileSync(firstSkill, 'utf8'), /name: promptcarry/);
});

test('untracked files raise warnings without sending filenames', (t) => {
  const { ok, opts, home } = sandbox(t);
  const cwd = path.join(home, 'work');
  fs.mkdirSync(cwd);
  assert.equal(spawnSync('git', ['init', '-b', 'main'], { ...opts, cwd }).status, 0);
  ok(['save'], sample, { cwd });
  fs.writeFileSync(path.join(cwd, 'untracked-sample.txt'), 'content');
  const result = ok(['access', project], {}, { cwd });
  assert.ok(result.warnings.some((s) => s.includes('Untracked files')));
  assert.ok(!JSON.stringify(result).includes('untracked-sample.txt'));
});

test('installed examples in every skill use the right helper, valid JSON and client label', (t) => {
  const { home, ok, opts } = sandbox(t);
  ok(['install']);
  for (const [source, folder] of Object.entries({
    codex: '.agents',
    claude: '.claude',
    antigravity: '.gemini/config',
  })) {
    const dir = path.join(home, folder, 'skills', 'promptcarry');
    const skill = fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8');
    assert.ok(skill.includes('promptcarry.cjs" doctor'));
    assert.match(skill, /Never retry a denied or cancelled prompt/);
    assert.match(skill, /PC_KEYCHAIN_NOT_VISIBLE/);
    assert.match(skill, /run access directly/);
    assert.match(skill, /For a status-only request, run status alone/);
    const snippets = Array.from(skill.matchAll(/~~~sh\n([^\n]+<<'PC_INPUT')\n([\s\S]*?)\nPC_INPUT\n~~~/g));
    assert.equal(snippets.length, 2);
    for (const [i, [, line, body]] of snippets.entries()) {
      const operation = i === 0 ? ['status'] : ['save', '--from', source];
      assert.equal(
        line,
        'node "$HOME/' +
          folder +
          '/skills/promptcarry/promptcarry.cjs" ' +
          operation.join(' ') +
          " <<'PC_INPUT'",
      );
      const input = { ...JSON.parse(body), project: 'Example for ' + source };
      const r = spawnSync(process.execPath, [path.join(dir, 'promptcarry.cjs'), ...operation], {
        ...opts,
        input: JSON.stringify(input),
      });
      assert.equal(r.status, 0, r.stderr);
      const data = JSON.parse(r.stdout);
      assert.equal(data.revision, i);
      if (i === 1) assert.equal(data.source, source);
    }
  }
});

test('reading an empty store and rejecting a bad save do not create files', (t) => {
  const { home, ok, bad } = sandbox(t);
  assert.deepEqual(ok(['list']), []);
  assert.equal(ok(['status', project]).revision, 0);
  bad(['access', project], null, /Unknown project/);
  bad(['save'], { ...sample, goal: '' }, /Expected nonempty/);
  assert.deepEqual(fs.readdirSync(home), []);
});

test('unlinked projects refuse cross-folder loads, including via aliases or old revisions', (t) => {
  const { home, ok, raw } = sandbox(t);
  ok(['save'], sample);
  ok(['save'], { ...sample, base: 1 });
  const cwd = fs.mkdtempSync(path.join(home, 'other-'));
  for (const action of ['access', 'load', 'resume']) {
    for (const input of [{ project }, { project, revision: 1 }]) {
      const r = raw([action], JSON.stringify(input), { cwd });
      assert.equal(r.status, 1);
      assert.equal(r.stdout, '');
      assert.match(r.stderr, /Different workspace/);
      assert.ok(!r.stderr.includes(sample.goal));
    }
  }
  const review = ok(['review-elsewhere', project, '1'], null, { cwd });
  assert.equal(review.checkpoint.revision, 1);
  assert.ok(review.warnings.some((w) => w.includes('Read-only review')));
  assert.equal(ok(['status', project]).revision, 2);
});

test('a different physical directory at a reused path cannot continue a saved project', (t) => {
  const { home, ok, bad } = sandbox(t);
  const cwd = path.join(home, 'app');
  fs.mkdirSync(cwd);
  ok(['save'], sample, { cwd });
  fs.renameSync(cwd, cwd + '-moved');
  fs.mkdirSync(cwd);
  assert.match(ok(['status', project], null, { cwd }).warnings[0], /Different workspace/);
  bad(['access', project], null, /Different workspace/, { cwd });
  bad(['save'], { ...sample, base: 1 }, /Different workspace/, { cwd });
});

test(
  'Git roots with trailing spaces stay distinct and subfolders share the root',
  { skip: process.platform === 'win32' },
  (t) => {
    const { home, ok, bad, opts } = sandbox(t);
    const cwd = path.join(home, 'app');
    for (const name of [cwd, cwd + ' ']) {
      fs.mkdirSync(name);
      assert.equal(spawnSync('git', ['init', '-q'], { ...opts, cwd: name }).status, 0);
    }
    ok(['save'], sample, { cwd: cwd + ' ' });
    const sub = path.join(cwd + ' ', 'sub');
    fs.mkdirSync(sub);
    const record = ok(['access', project], null, { cwd: sub }).checkpoint;
    assert.equal(record.workspace.repo, 'app ');
    bad(['access', project], null, /Different workspace/, { cwd });
  },
);

test('duplicate JSON keys including escaped names are rejected, embedded JSON text is preserved', (t) => {
  const { raw, ok } = sandbox(t);
  const s = JSON.stringify(sample);
  for (const key of ['project', 'proje\\u0063t', 'base']) {
    const r = raw(['save'], '{"' + key + '":"wrong",' + s.slice(1));
    assert.equal(r.status, 1);
    assert.match(r.stderr, /unique keys/);
  }
  const progress = 'Quoted example: {"key":"}","key":"{"}, backslash \\ and "hi".';
  ok(['save'], { ...sample, progress });
  assert.equal(ok(['access', project]).checkpoint.progress, progress);
});

test('rejects invalid UTF-8 on disk and duplicate fields inside stored metadata', (t) => {
  const { ok, bad, single } = sandbox(t);
  ok(['save'], sample);
  const file = path.join(single(), '1.json');
  const original = fs.readFileSync(file);
  const contents = Buffer.from(JSON.stringify(ok(['access', project]).checkpoint));
  const marker = path.resolve(single(), '../../key-id');
  fs.unlinkSync(marker);
  const corrupted = Buffer.from(contents);
  corrupted[corrupted.indexOf(sample.goal)] = 255;
  fs.writeFileSync(file, corrupted);
  bad(['migrate'], null, /Cannot migrate/);
  fs.writeFileSync(file, contents.toString().replace('"workspace":{', '"workspace":{"branch":"old",'));
  bad(['migrate'], null, /Cannot migrate/);
  fs.writeFileSync(file, original);
  assert.equal(ok(['migrate']).verified, 1);
  assert.equal(ok(['access', project]).checkpoint.goal, sample.goal);
});

test('common token assignments and HTTP authentication are refused without echoing values', (t) => {
  const { bad, ok } = sandbox(t);
  for (const progress of [
    'Authorization: Basic dGVzdDp0ZXN0',
    'accessToken="demo-only"',
    'githubToken: dummyValue',
    '{"refreshToken":"placeholder"}',
  ]) {
    const msg = bad(['save'], { ...sample, progress }, /Possible secret/);
    assert.ok(!msg.includes(progress));
  }
  assert.deepEqual(ok(['list']), []);
});

test('competing installer cannot change any managed files', (t) => {
  const { ok, home, bad } = sandbox(t);
  ok(['install']);
  const lock = path.join(home, '.promptcarry-install.lock');
  fs.mkdirSync(lock);
  bad(['uninstall'], null, /Another install/);
  assert.ok(fs.existsSync(path.join(home, '.agents/skills/promptcarry/SKILL.md')));
  fs.rmdirSync(lock);
  ok(['uninstall']);
  assert.equal(fs.existsSync(lock), false);
});

test('cleanup errors never turn a committed revision into a failed save', (t) => {
  const { home, raw, opts, ok } = sandbox(t);
  const hook = path.join(home, 'cleanup.cjs');
  fs.writeFileSync(hook, "require('node:fs').unlinkSync=()=>{throw new Error('test cleanup failure')}");
  const r = raw(['save'], JSON.stringify(sample), {
    env: {
      ...opts.env,
      NODE_OPTIONS: (opts.env.NODE_OPTIONS || '') + ' --require "' + hook.replaceAll('\\', '/') + '"',
    },
  });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stderr, /temporary checkpoint/);
  assert.equal(JSON.parse(r.stdout).revision, 1);
  assert.equal(ok(['access', project]).checkpoint.goal, sample.goal);
  assert.equal(ok(['history', project]).length, 1);
});

test('encrypted files hide metadata and content, authenticate all bytes and bind the revision and project', (t) => {
  const { ok, bad, single, root } = sandbox(t);
  ok(['save'], sample);
  const dir = single(),
    file = path.join(dir, '1.json');
  const bytes = fs.readFileSync(file);
  assert.equal(bytes.subarray(0, 4).toString(), 'PC01');
  for (const value of [project, sample.goal, sample.progress, 'workspace', sample.files[0]])
    assert.ok(!bytes.includes(value));
  ok(['save'], { ...sample, base: 1 });
  const second = fs.readFileSync(path.join(dir, '2.json'));
  assert.notDeepEqual(bytes.subarray(4, 16), second.subarray(4, 16));
  ok(['save'], { ...sample, project: 'Other' });
  const other = fs.readdirSync(root).find((id) => id !== path.basename(dir));
  for (const offset of [0, 5, 19, bytes.length - 1]) {
    const edited = Buffer.from(bytes);
    edited[offset] ^= 1;
    fs.writeFileSync(file, edited);
    bad(['access', project, '1'], null, /Cannot safely read/);
  }
  for (const swapped of [second, fs.readFileSync(path.join(root, other, '1.json'))]) {
    fs.writeFileSync(file, swapped);
    bad(['access', project, '1'], null, /Cannot safely read/);
  }
  fs.writeFileSync(file, bytes);
  assert.equal(ok(['access', project, '1']).checkpoint.progress, sample.progress);
});

test('lost, substituted and unsafe keys block reads and writes, including saves to a new project', (t) => {
  const { home, ok, bad } = sandbox(t);
  ok(['save'], sample);
  const key = path.join(home, '.promptcarry-keys', 'v1');
  const secret = fs.readFileSync(key);
  assert.equal(secret.length, 32);
  if (process.platform !== 'win32') {
    assert.equal(fs.statSync(key).mode & 0o777, 0o600);
    assert.equal(fs.statSync(path.dirname(key)).mode & 0o777, 0o700);
    fs.chmodSync(key, 0o644);
    bad(['list'], null, /unlock/);
    fs.chmodSync(key, 0o600);
    fs.renameSync(key, key + '.backup');
    fs.symlinkSync(key + '.backup', key);
    bad(['access', project], null, /unlock/);
    fs.unlinkSync(key);
    fs.renameSync(key + '.backup', key);
  }
  fs.writeFileSync(key, Buffer.alloc(32));
  bad(['save'], { ...sample, project: 'New' }, /unlock/);
  fs.unlinkSync(key);
  bad(['save'], { ...sample, project: 'New' }, /unlock/);
  bad(['migrate'], null, /unlock/);
  assert.ok(!fs.existsSync(key));
  fs.writeFileSync(key, secret, { mode: 0o600 });
  assert.equal(ok(['access', project]).checkpoint.goal, sample.goal);
  fs.unlinkSync(path.join(home, '.promptcarry', 'key-id'));
  fs.unlinkSync(key);
  bad(['migrate'], null, /Missing key metadata/);
  bad(['save'], { ...sample, project: 'New' }, /migration/);
  assert.ok(!fs.existsSync(key));
});

function legacy(t) {
  const s = sandbox(t);
  s.ok(['save'], sample);
  s.ok(['save'], { ...sample, base: 1 });
  const files = [1, 2].map((n) => path.join(s.single(), n + '.json'));
  const records = [1, 2].map((n) => s.ok(['access', project, String(n)]).checkpoint);
  files.forEach((file, i) => fs.writeFileSync(file, JSON.stringify(records[i])));
  fs.unlinkSync(path.join(s.home, '.promptcarry', 'key-id'));
  fs.unlinkSync(path.join(s.home, '.promptcarry-keys', 'v1'));
  return { ...s, files };
}

test('upgrade encrypts legacy credentials but never returns them, and cannot be used to import a plaintext replacement', (t) => {
  const { ok, bad, files, raw } = legacy(t);
  const value = 'demo-session-sensitive';
  const old = JSON.parse(fs.readFileSync(files[0]));
  old.progress = 'Cookie: session=' + value;
  fs.writeFileSync(files[0], JSON.stringify(old));
  bad(['access', project], null, /migration/);
  const output = ok(['install']);
  assert.match(output, /Encrypted 2 .*Blocked from loading: 1/);
  for (const file of files) {
    const b = fs.readFileSync(file);
    assert.ok(!b.includes(project) && !b.includes(value));
  }
  assert.deepEqual(ok(['migrate']), { encrypted: 0, verified: 2, blocked: 1 });
  const denial = raw(['access', project, '1']);
  assert.equal(denial.status, 1);
  assert.equal(denial.stdout, '');
  assert.ok(!denial.stderr.includes(value));
  assert.equal(ok(['access', project]).checkpoint.goal, sample.goal);
  fs.writeFileSync(files[0], JSON.stringify({ ...old, progress: 'tampered' }));
  bad(['migrate'], null, /Cannot migrate/);
  bad(['access', project, '1'], null, /Cannot safely read/);
});

test('migration failure keeps original bytes for unfinished files and can be resumed', (t) => {
  const { home, opts, ok, bad, files } = legacy(t);
  const originals = files.map((f) => fs.readFileSync(f));
  const hook = path.join(home, 'stop.cjs');
  fs.writeFileSync(
    hook,
    "const fs=require('node:fs'),rename=fs.renameSync;let count=0;fs.renameSync=(a,b)=>{if(b.endsWith('.json')&&++count===2)throw new Error('stop');return rename(a,b)}",
  );
  bad(['migrate'], null, /Migration incomplete/, {
    env: {
      ...opts.env,
      NODE_OPTIONS: (opts.env.NODE_OPTIONS || '') + ' --require "' + hook.replaceAll('\\', '/') + '"',
    },
  });
  assert.equal(files.filter((f, i) => fs.readFileSync(f).equals(originals[i])).length, 1);
  bad(['access', project], null, /migration/);
  bad(['save'], { ...sample, project: 'New' }, /migration/);
  assert.deepEqual(ok(['migrate']), { encrypted: 1, verified: 1, blocked: 0 });
  for (const i of [0, 1])
    assert.deepEqual(ok(['access', project, String(i + 1)]).checkpoint, JSON.parse(originals[i]));
});

test('credential guard handles cookies, query strings, JSON, escaped labels, CLI flags and opaque values without saving or echoing them', (t) => {
  const { raw, home } = sandbox(t);
  for (const item of [
    { project: 'https://demo.test/?X-Amz-Signature=demoval' },
    { next: ['ghp_', 'abcdef1234567890'] },
    { checks: ['curl -u tester:demo https://example.invalid'] },
    { progress: Buffer.from('token=demo').toString('base64') },
    { decisions: ['https://example.invalid/?key=demo'] },
    { checks: ['curl --api-key demo-only'] },
    { progress: 'Cookie: session=testing' },
    { goal: 'API\u200b_KEY=demo' },
    { files: ['https://example.invalid/?access%5ftoken%3Ddemo'] },
    { decisions: ['password:', 'demo'] },
    { next: ['client\\u005fsecret=demo'] },
    { constraints: ['set-cookie: sid=demo'] },
    { progress: 'https://tokenonly@example.test' },
    { goal: 'glpat-123412341234' },
    { goal: 'sk_live_123456789101112' },
    { blockers: ['AWS_SECRET_ACCESS_KEY=demo'] },
    { goal: 'ＡＰＩ＿ＫＥＹ＝demo' },
    { checks: ['gitlabToken=demo'] },
    { progress: 'refresh_token%253Ddemo' },
    { checks: ['otp 7RgiB4mJyaUDaxL5kB8bVfDnhS2wN0eY'] },
    { progress: 'webhook_url=https://example.invalid' },
    { goal: 'ASIA1234567890ABCDEF' },
    { goal: '{"authToken":"demo"}' },
  ]) {
    const r = raw(['save'], JSON.stringify({ ...sample, ...item }));
    assert.equal(r.status, 1, JSON.stringify(item));
    assert.equal(r.stdout, '');
    assert.match(r.stderr, /Possible secret/);
    assert.ok(!r.stderr.includes('demo'));
  }
  assert.ok(!fs.existsSync(path.join(home, '.promptcarry')));
  assert.ok(!fs.existsSync(path.join(home, '.promptcarry-keys')));
});

test('ordinary references to credentials and checksums survive a round trip', (t) => {
  const { ok } = sandbox(t);
  const progress =
    'Rotate the API key in settings. Test password reset. Review TOKEN handling and commit ' +
    'ab35'.repeat(10);
  ok(['save'], { ...sample, progress });
  assert.equal(ok(['access', project]).checkpoint.progress, progress);
});

test('macOS Keychain command protocol uses stdin and fails closed if the item becomes unavailable', (t) => {
  const { home, raw, opts } = sandbox(t);
  const hook = path.join(home, 'keychain-shim.cjs');
  fs.writeFileSync(
    hook,
    [
      "Object.defineProperty(process,'platform',{value:'darwin'});",
      "const fs=require('node:fs'), cp=require('node:child_process'), exec=cp.execFileSync;",
      "const item=require('node:path').join(process.env.HOME,'test-keychain');",
      'cp.execFileSync=(file,args,options)=>{',
      "if(file!=='/usr/bin/security') return exec(file,args,options);",
      "if(args.join(' ')==='-i'){",
      'const m=/^add-generic-password -s org\\.promptcarry\\.v1 -a promptcarry -w ([0-9a-f]{64})\\n$/.exec(options.input);',
      "if(!m) throw Error('invalid add');fs.writeFileSync(item,m[1],{flag:'wx'});return '';}",
      "if(args.join(' ')!=='find-generic-password -s org.promptcarry.v1 -a promptcarry -w') throw Error('invalid lookup');",
      "if(!fs.existsSync(item)) throw Object.assign(Error('missing'),{status:44});",
      "return fs.readFileSync(item,'utf8')+'\\n';};",
    ].join('\n'),
  );
  const overrides = {
    env: { ...opts.env, NODE_OPTIONS: '--require "' + hook.replaceAll('\\', '/') + '"' },
  };
  const saved = raw(['save'], JSON.stringify(sample), overrides);
  assert.equal(saved.status, 0, saved.stderr);
  const item = path.join(home, 'test-keychain');
  assert.ok(fs.existsSync(item));
  const key = fs.readFileSync(item, 'utf8');
  assert.ok(!(saved.stdout + saved.stderr).includes(key));
  const access = raw(['access', project], '', overrides);
  assert.equal(access.status, 0, access.stderr);
  assert.equal(JSON.parse(access.stdout).checkpoint.goal, sample.goal);
  fs.unlinkSync(item);
  const blocked = raw(['save'], JSON.stringify({ ...sample, project: 'new' }), overrides);
  assert.equal(blocked.status, 1);
  assert.match(blocked.stderr, /unlock/);
  assert.ok(!fs.existsSync(item));
  assert.ok(!fs.existsSync(path.join(home, '.promptcarry-keys')));
});

test('doctor is read-only, including an unused account and an interrupted migration', (t) => {
  const { home, ok, bad } = sandbox(t);
  assert.equal(ok(['doctor']).code, 'PC_NO_VAULT');
  bad(['doctor', 'Orbit'], null, /no arguments/);
  assert.deepEqual(fs.readdirSync(home), []);
  ok(['save'], sample);
  const marker = path.join(home, '.promptcarry', 'key-id');
  assert.equal(ok(['doctor']).code, 'PC_UNLOCK_OK');
  fs.renameSync(marker, path.join(home, '.promptcarry', 'migration-pending'));
  bad(['doctor'], null, /PC_MIGRATION_REQUIRED/);
  assert.ok(!fs.existsSync(marker));
});

test('a denied project directory is never reported as a new project', (t) => {
  const { home, ok, bad, opts } = sandbox(t);
  ok(['save'], sample);
  const shim = path.join(home, 'permission.cjs');
  fs.writeFileSync(shim, [
    "const fs=require('node:fs'), path=require('node:path'), stat=fs.lstatSync;",
    "fs.lstatSync=(file,...args)=>{if(path.basename(path.dirname(file))==='projects')",
    "throw Object.assign(Error('sensitive'),{code:'EACCES'});return stat(file,...args)};",
  ].join('\n'));
  const config = { env: { ...opts.env,
    NODE_OPTIONS: (opts.env.NODE_OPTIONS || '') + ' --require "' + shim.replaceAll('\\','/') + '"' } };
  const error = bad(['status', project], null, /PC_STORAGE_ACCESS/, config);
  assert.ok(!error.includes('sensitive'));
});

test('macOS restricted status, one authorized read and key mismatch preserve encrypted data', (t) => {
  const { home, opts, ok, raw, single } = sandbox(t);
  // Create a synthetic file-backed fixture first, then simulate Keychain with that same random key.
  ok(['save'], sample);
  const file = path.join(single(), '1.json');
  const original = fs.readFileSync(file);
  const keyFile = path.join(home, '.promptcarry-keys', 'v1');
  const key = fs.readFileSync(keyFile);
  const marker = path.join(home, '.promptcarry', 'key-id');
  const id = fs.readFileSync(marker);
  const hook = path.join(home, 'macos.cjs');
  fs.writeFileSync(hook, [
    "Object.defineProperty(process,'platform',{value:'darwin'});",
    "const fs=require('node:fs'),cp=require('node:child_process'),exec=cp.execFileSync;",
    "cp.execFileSync=(file,args,opts)=>{",
    "if(file!=='/usr/bin/security')return exec(file,args,opts);",
    "fs.appendFileSync('calls',args[0]+'\\n');",
    "const mode=process.env.STUB_RESULT;",
    "if(mode==='ok')return fs.readFileSync('.promptcarry-keys/v1').toString('hex');",
    "if(mode==='invalid')return 'sensitive';",
    "if(mode==='hidden')throw Object.assign(Error('sensitive'),{status:44,stderr:'sandbox denied sensitive'});",
    "if(mode==='cancel')throw Object.assign(Error('sensitive'),{status:44,stderr:'user canceled sensitive'});",
    "if(mode==='wrong')return 'aa'.repeat(32);",
    "throw Object.assign(Error('sensitive'),{status:Number(mode),code:mode,stderr:'sensitive'});};",
  ].join('\n'));
  const run = (mode, args, input = '') => raw(args, input, {
    env: { ...opts.env, STUB_RESULT: mode, NODE_OPTIONS: '--require "' + hook.replaceAll('\\','/') + '"' },
  });
  const calls = path.join(home, 'calls');
  assert.equal(run('EPERM', ['install']).status, 0);
  assert.equal(JSON.parse(run('EPERM', ['status', 'New']).stdout).revision, 0);
  assert.ok(!fs.existsSync(calls));
  const query = JSON.stringify({ project });
  for (const [mode, code] of [
    ['EPERM', 'PC_KEYCHAIN_ACCESS'], ['36', 'PC_KEYCHAIN_ACCESS'],
    ['51', 'PC_KEYCHAIN_DENIED'], ['128', 'PC_KEYCHAIN_CANCELLED'],
    ['hidden', 'PC_KEYCHAIN_ACCESS'], ['cancel', 'PC_KEYCHAIN_CANCELLED'],
    ['44', 'PC_KEYCHAIN_NOT_VISIBLE'], ['ETIMEDOUT', 'PC_KEYCHAIN_TIMEOUT'],
    ['1', 'PC_KEYCHAIN_UNAVAILABLE'], ['wrong', 'PC_KEY_MISMATCH'],
    ['invalid', 'PC_KEYCHAIN_INVALID'],
  ]) {
    fs.writeFileSync(calls, '');
    for (const op of ['status', 'access', 'doctor']) {
      const result = run(mode, [op], query);
      assert.equal(result.status, 1);
      assert.equal(result.stdout, '');
      assert.ok(result.stderr.includes(code), result.stderr);
      for (const privateText of ['sensitive', project, sample.goal, id.toString(), key.toString('hex')])
        assert.ok(!result.stderr.includes(privateText));
    }
    assert.equal(fs.readFileSync(calls, 'utf8'), 'find-generic-password\n'.repeat(3));
  }
  const report = JSON.parse(run('ok', ['doctor']).stdout);
  assert.equal(report.code, 'PC_UNLOCK_OK');
  assert.deepEqual(Object.keys(report).sort(), ['backend','code','version']);
  assert.equal(JSON.parse(run('ok', ['status'], query).stdout).revision, 1);
  assert.equal(JSON.parse(run('ok', ['access'], query).stdout).checkpoint.goal, sample.goal);
  assert.deepEqual(fs.readFileSync(file), original);
  assert.deepEqual(fs.readFileSync(keyFile), key);
  assert.deepEqual(fs.readFileSync(marker), id);
});

test('a sandbox warning with exit 44 cannot initialize a key or retry a write', (t) => {
  const { home, opts, raw } = sandbox(t);
  const hook = path.join(home, 'keychain-hidden.cjs');
  fs.writeFileSync(hook, [
    "Object.defineProperty(process,'platform',{value:'darwin'});",
    "const fs=require('node:fs'),cp=require('node:child_process'),exec=cp.execFileSync;",
    "cp.execFileSync=(file,args,opts)=>{",
    "if(file!=='/usr/bin/security')return exec(file,args,opts);",
    "fs.appendFileSync('calls',args[0]+'\\n');",
    "throw Object.assign(Error('sensitive'),{status:44,stderr:'sandbox restricted sensitive'});};",
  ].join('\n'));
  const result = raw(['save'], JSON.stringify(sample), {
    env: { ...opts.env, NODE_OPTIONS: '--require "' + hook.replaceAll('\\', '/') + '"' },
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /PC_KEYCHAIN_ACCESS/);
  assert.ok(!result.stderr.includes('sensitive'));
  assert.equal(result.stdout, '');
  assert.equal(fs.readFileSync(path.join(home, 'calls'), 'utf8'), 'find-generic-password\n');
  assert.deepEqual(fs.readdirSync(path.join(home, '.promptcarry', 'projects')), []);
  assert.ok(!fs.existsSync(path.join(home, '.promptcarry', 'key-id')));
});

test('installed clients resume from unrelated folders and save back to the original, even without Git', t => {
  const { tmp: home, codex, antigravity, claude, call } = clients(t);
  const original = path.join(home, 'Orbit shared');
  const scratch = path.join(home, 'scratch');
  fs.mkdirSync(original);
  fs.mkdirSync(scratch);
  call(script, ['install']);
  const model = path.join(original, 'weights.bin');
  fs.writeFileSync(model, 'start');
  fs.truncateSync(model, 1024 ** 3);
  const input = { ...sample, artifacts: ['weights.bin'] };
  call(codex, ['save', '--from', 'codex'], input, true, original);
  const read = (client, action = 'resume') => call(client, [action], { project }, true, scratch);
  const resumed = read(antigravity);
  assert.equal(resumed.workingDirectory, fs.realpathSync(original));
  assert.equal(resumed.checkpoint.source, 'codex');
  assert.deepEqual(resumed.artifacts, [{ path:'weights.bin', bytes:'1073741824', state:'metadata-match' }]);
  assert.equal(resumed.hasBoundTask, false);
  assert.match(call(claude, ['access'], { project }, false, scratch), /Different workspace/);
  assert.ok(!JSON.stringify(read(claude, 'review-elsewhere')).includes('Orbit shared'));
  assert.ok(!JSON.stringify(read(claude, 'status')).includes('Orbit shared'));
  fs.truncateSync(path.join(resumed.workingDirectory, 'weights.bin'), 123);
  assert.equal(read(codex).artifacts[0].state, 'changed');
  const updated = { ...input, base: 1, progress: 'Resized output' };
  assert.match(call(antigravity, ['save'], updated, false, scratch), /Different workspace/);
  const saveBack = ['save', '--original', '--from', 'antigravity'];
  assert.equal(call(antigravity, saveBack, updated, true, scratch).revision, 2);
  assert.match(call(claude, saveBack, updated, false, scratch), /Revision conflict/);
  const back = read(codex);
  assert.equal(back.checkpoint.progress, updated.progress);
  assert.equal(back.checkpoint.source, 'antigravity');
  assert.equal(back.artifacts[0].state, 'metadata-match');
  assert.equal(back.artifacts[0].bytes, '123');
  assert.equal(read(claude).checkpoint.revision, 2);
  assert.deepEqual(fs.readdirSync(scratch), []);
  const vault = path.join(home, '.promptcarry');
  const id = fs.readdirSync(path.join(vault,'projects'))[0];
  for (const file of [path.join(vault,'folders',id),path.join(vault,'projects',id,'1.json')]) {
    const b=fs.readFileSync(file);
    assert.ok(b.length < 4096);
    assert.ok(!b.includes('Orbit shared') && !b.includes('weights.bin'));
  }
  fs.unlinkSync(model);
  assert.equal(read(claude).artifacts[0].state, 'missing');
});

test('a legacy project links once from its proven original folder without changing history', t => {
  const { ok, bad, home, single } = sandbox(t);
  const cwd = path.join(home, 'old');
  fs.mkdirSync(cwd);
  ok(['save'], sample, { cwd });
  const revision = path.join(single(), '1.json');
  const encrypted = fs.readFileSync(revision);
  const file = path.join(home,'.promptcarry','folders',path.basename(single()));
  fs.unlinkSync(file);
  bad(['resume', project], null, /PC_LINK_REQUIRED/);
  bad(['link',project],null,/Different workspace/);
  assert.ok(!fs.existsSync(file));
  for (let i=0;i<2;i++) assert.equal(ok(['link',project],null,{cwd}).linked,true);
  assert.equal(ok(['resume',project]).workingDirectory,fs.realpathSync(cwd));
  assert.deepEqual(fs.readFileSync(revision),encrypted);
  assert.equal(ok(['history',project]).length,1);
  fs.writeFileSync(file, Buffer.alloc(64));
  bad(['resume',project],null,/PC_FOLDER_CHANGED/);
  assert.equal(ok(['access',project],null,{cwd}).checkpoint.goal,sample.goal);
});

test('resuming cannot redirect to a new folder occupying the saved path', t => {
  const { ok, bad, home } = sandbox(t);
  const cwd = path.join(home,'original');
  fs.mkdirSync(cwd);
  ok(['save'],sample,{cwd});
  fs.renameSync(cwd, cwd+'-moved');
  bad(['resume',project],null,/PC_FOLDER_CHANGED/);
  fs.mkdirSync(cwd);
  bad(['resume',project],null,/PC_FOLDER_CHANGED/);
  bad(['save','--original'],{...sample,base:1},/PC_FOLDER_CHANGED/);
  if (process.platform !== 'win32') {
    fs.rmdirSync(cwd);
    fs.symlinkSync(cwd+'-moved',cwd);
    bad(['resume',project],null,/PC_FOLDER_CHANGED/);
  }
});

test('artifact metadata stays inside the project, rejects secret files, and never follows symlinks', t => {
  const { home, ok, bad } = sandbox(t);
  const cwd=path.join(home, 'dir');
  fs.mkdirSync(cwd);
  fs.writeFileSync(path.join(home,'outside'),'external');
  fs.writeFileSync(path.join(cwd,'.env'),'private');
  for(const name of ['../outside','.env','missing.bin','./x','C:\\outside', '/etc/passwd']) {
    bad(['save'],{...sample,artifacts:[name]},/artifact/i,{cwd});
  }
  const file=path.join(cwd,'data');
  fs.writeFileSync(file,'example');
  ok(['save'],{...sample,artifacts:['data']},{cwd});
  if (process.platform !== 'win32') {
    fs.unlinkSync(file);
    fs.symlinkSync(path.join(home,'outside'),file);
    assert.equal(ok(['resume',project]).artifacts[0].state,'unavailable');
    bad(['save'],{...sample,artifacts:['data'],base:1},/symbolic links/,{cwd});
  }
});

test('explicitly bound variables stay out of handoffs, logs and other commands', t => {
  const { home, raw, opts, ok, bad, single } = sandbox(t);
  const cwd=path.join(home,'task');
  fs.mkdirSync(cwd);
  const secret = require('node:crypto').randomBytes(24).toString('hex');
  const marker = path.join(cwd,'completed');
  fs.writeFileSync(path.join(cwd,'check.cjs'), [
    "const fs=require('node:fs'),crypto=require('node:crypto');",
    "console.log(process.env.EXAMPLE_API_KEY);console.error(process.env.EXAMPLE_API_KEY);",
    "if(process.env.UNRELATED_TOKEN)process.exit(2);",
    "fs.writeFileSync('completed',crypto.createHash('sha256').update(process.env.EXAMPLE_API_KEY).digest('hex'));",
  ].join('\n'));
  ok(['save'],sample,{cwd});
  const bind = ['bind-env',project,'EXAMPLE_API_KEY','--','node','check.cjs'];
  const run = ['run-bound',project,'--','node','check.cjs'];
  const config = {cwd,env:{ ...opts.env, EXAMPLE_API_KEY:secret }};
  bad(bind,null,/Different workspace/,{env:config.env});
  bad(['bind-env',project,'NODE_OPTIONS','--','node','check.cjs'],null,/variable names/,config);
  const r=raw(bind,'',config);
  assert.equal(r.status,0,r.stderr);
  assert.ok(!(r.stdout+r.stderr).includes(secret));
  assert.equal(ok(['resume',project]).hasBoundTask,true);
  assert.ok(!fs.existsSync(marker));
  for(const action of ['resume','review-elsewhere','history','status']) {
    const data=JSON.stringify(ok([action,project]));
    assert.ok(!data.includes(secret) && !data.includes('EXAMPLE_API_KEY'));
  }
  const saved=fs.readFileSync(path.join(home,'.promptcarry','credentials',path.basename(single())));
  assert.ok(!saved.includes(secret) && !saved.includes('EXAMPLE_API_KEY'));
  bad([...run,'extra'],null,/does not match/);
  assert.ok(!fs.existsSync(marker));
  const other=raw(run,'',{env:{ ...opts.env, UNRELATED_TOKEN:'other' }});
  assert.equal(other.status,0,other.stderr);
  assert.equal(JSON.parse(other.stdout).completed,true);
  assert.ok(!(other.stdout+other.stderr).includes(secret));
  assert.equal(fs.readFileSync(marker,'utf8'),require('node:crypto').createHash('sha256').update(secret).digest('hex'));
  fs.appendFileSync(path.join(cwd,'check.cjs'), '\n// changed');
  bad(run,null,/entry script changed/);
  assert.equal(ok(['unbind-env',project]).bound,false);
  bad(run,null,/No bound task/);
  assert.equal(ok(['resume',project]).hasBoundTask,false);
});

test('resume uses the saved Git root from a subfolder even if launched in a different repo', t => {
  const { home, ok, opts, bad }=sandbox(t);
  const cwd=path.join(home,'repo');
  const other=path.join(home,'other');
  const nested=path.join(cwd,'nested');
  for (const dir of [cwd,other]) {
    fs.mkdirSync(dir);
    assert.equal(spawnSync('git',['init','-q'],{...opts,cwd:dir}).status,0);
  }
  fs.mkdirSync(nested);
  fs.writeFileSync(path.join(cwd,'summary.txt'),'sample');
  ok(['save'],{...sample,artifacts:['summary.txt']},{cwd:nested});
  const fromOther=ok(['resume',project],null,{cwd:other});
  assert.equal(fromOther.workingDirectory,fs.realpathSync(cwd));
  assert.equal(fromOther.checkpoint.workspace.repo,'repo');
  assert.equal(fromOther.artifacts[0].state,'metadata-match');
  assert.ok(!fromOther.warnings.some(x=>x.includes('Different workspace')));
  bad(['load',project],null,/Different workspace/,{cwd:other});
  bad(['save','--original'],{...sample,project:'Brand new'},/existing project/,{cwd:other});
});

test('one project cannot substitute another encrypted link or credential binding', t => {
  const { home, ok, bad, opts } = sandbox(t);
  const cwd=path.join(home,'app');
  fs.mkdirSync(cwd);
  fs.writeFileSync(path.join(cwd,'task.cjs'),"require('node:fs').writeFileSync('ran','yes')");
  const config={cwd, env:{...opts.env, EXAMPLE_TOKEN:'local-integration-fixture'}};
  for (const name of ['One','Two']) {
    ok(['save'],{...sample,project:name},config);
    ok(['bind-env',name,'EXAMPLE_TOKEN','--','node','task.cjs'],null,config);
  }
  const id=name=>require('node:crypto').createHash('sha256').update(name.toLowerCase()).digest('hex');
  const dir=kind=>path.join(home,'.promptcarry',kind);
  const swap=kind=>fs.copyFileSync(path.join(dir(kind),id('One')),path.join(dir(kind),id('Two')));
  swap('credentials');
  bad(['run-bound','Two','--','node','task.cjs'],null,/authenticate/);
  assert.ok(!fs.existsSync(path.join(cwd,'ran')));
  swap('folders');
  bad(['resume','Two'],null,/PC_FOLDER_CHANGED/);
  assert.equal(ok(['resume','One']).checkpoint.project,'One');
});

test('dated project paths link automatically and can repair an existing revision in place', (t) => {
  const { home, ok, bad, single } = sandbox(t);
  const cwd = path.join(home, 'Users', 'demo', 'Documents', 'Codex', '2026-12-30', 'realtime-voice-chat');
  fs.mkdirSync(cwd, { recursive: true });
  const artifacts = ['outputs/model-a.gguf', 'outputs/model-b.gguf', 'a.md', 'b.md', 'c.md', 'd.md'];
  fs.mkdirSync(path.join(cwd, 'outputs'));
  for (const name of artifacts) fs.writeFileSync(path.join(cwd, name), 'test');
  ok(['save'], sample, { cwd });
  ok(['save'], { ...sample, base: 1, artifacts }, { cwd });
  assert.equal(ok(['resume', project]).workingDirectory, fs.realpathSync(cwd));
  const folder = path.join(home, '.promptcarry', 'folders', path.basename(single()));
  const checkpoint = path.join(single(), '2.json');
  const before = fs.readFileSync(checkpoint);
  fs.unlinkSync(folder); // Emulate the missing link after a 0.4.0 false positive.
  bad(['resume', project], null, /PC_LINK_REQUIRED/);
  bad(['link', project], null, /Different workspace/);
  assert.equal(ok(['link', project], null, { cwd }).revision, 2);
  const resumed = ok(['resume', project]);
  assert.equal(resumed.latest, 2);
  assert.equal(resumed.artifacts.length, 6);
  assert.ok(resumed.artifacts.every(entry => entry.state === 'metadata-match'));
  assert.equal(resumed.workingDirectory, fs.realpathSync(cwd));
  assert.deepEqual(fs.readFileSync(checkpoint), before);
  assert.ok(!fs.readFileSync(folder).includes('realtime-voice-chat'));
});

test('versioned model slugs work as artifact paths without exempting free-form prose', (t) => {
  const { home, ok, bad } = sandbox(t);
  const cwd = path.join(home, 'models');
  const names = [
    'outputs/Qwen3-4B-Instruct-2507-Abliterated-MLX-4bit-rollback.gguf',
    'outputs/Qwen3.5-27B-4bit-Instruct-Abliterated-Original-Backup-Q4_K_M.safetensors',
    'outputs/2026-12-30/Release_Candidate_Original_Qwen3_4B_Quantized_v2/weights.bin',
  ];
  for (const name of names) {
    const file = path.join(cwd, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, 'test');
  }
  ok(['save'], { ...sample, files: names, artifacts: names }, { cwd });
  assert.deepEqual(ok(['resume', project]).artifacts.map(a => a.path), names);
  ok(['save', '--original'], { ...sample, base: 1, files: names });
  assert.deepEqual(ok(['resume', project]).checkpoint.files, names);
  const opaque = '7RgiB4mJyaUDaxL5kB8bVfDnhS2wN0eY';
  for (const fields of [{ goal: opaque }, { files: [opaque] }, { checks: ['password:', 'demo'] }]) {
    bad(['save'], { ...sample, base: 2, ...fields, artifacts: names }, /Possible secret/, { cwd });
  }
  assert.equal(ok(['history', project]).length, 2);
});

test('path-specific checks still reject embedded, encoded and opaque credentials without echoes', (t) => {
  const { home, raw, bad, ok } = sandbox(t);
  const cwd = path.join(home, 'Documents', 'repo');
  fs.mkdirSync(cwd, { recursive: true });
  for (const part of [
    'token=demo', 'api_key%3Ddemo', 'ghp_1234567890abcdef',
    '7RgiB4mJyaUDaxL5kB8bVfDnhS2wN0eY',
    Buffer.from('password=demo').toString('base64url'),
  ]) {
    const name = 'outputs/' + part + '/model.gguf';
    const result = raw(['save'], JSON.stringify({ ...sample, artifacts: [name] }), { cwd });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Possible secret/);
    assert.ok(!result.stderr.includes(part));
  }
  const sensitive = path.join(cwd, 'token=demo');
  fs.mkdirSync(sensitive);
  const saved = raw(['save'], JSON.stringify(sample), { cwd: sensitive });
  assert.equal(saved.status, 0);
  assert.match(saved.stderr, /automatic folder link failed/);
  assert.ok(!saved.stderr.includes('token=demo'));
  bad(['link', project], null, /Possible secret/, { cwd: sensitive });
  bad(['resume', project], null, /PC_LINK_REQUIRED/);
  assert.equal(ok(['history', project]).length, 1);
});

function modelFixture(t) {
  const s = sandbox(t);
  const cwd = path.join(s.home, 'Documents', 'Codex', '2026-12-30', 'voice-project');
  const output = path.join(cwd, 'outputs');
  fs.mkdirSync(output, { recursive: true });
  const artifacts = ['outputs/a.gguf', 'outputs/b.gguf', 'a.md', 'b.md', 'c.md', 'd.md'];
  const header = Buffer.alloc(24);
  header.write('GGUF');
  header.writeUInt32LE(3, 4);
  for (const name of artifacts) fs.writeFileSync(path.join(cwd, name), header);
  s.ok(['save'], sample, { cwd });
  s.ok(['save', '--from', 'codex'], { ...sample, base: 1, artifacts }, { cwd });
  return { ...s, cwd, output, artifacts, header };
}

test('private GGUF tracking extends revision two across clients without recording a rejected filename', t => {
  const { home, cwd, output, artifacts, header, ok, bad, opts, single } = modelFixture(t);
  const name = '7RgiB4mJyaUDaxL5kB8bVfDnhS2wN0eY-rollback.gguf';
  const file = path.join(output, name);
  fs.writeFileSync(file, header);
  // Sparse fixture. The test must never read the model body.
  const size = process.platform === 'win32' ? 4096 : 15190000000;
  fs.truncateSync(file, size);
  const before = fs.statSync(file, { bigint: true });
  const previous = fs.readFileSync(path.join(single(), '2.json'));
  bad(['save'], { ...sample, base: 2, artifacts: [...artifacts, 'outputs/' + name] }, /Possible secret/, { cwd });
  ok(['install']);
  const hook = path.join(home, 'header-only.cjs');
  fs.writeFileSync(hook, [
    "const fs=require('node:fs'),open=fs.openSync,read=fs.readSync,full=fs.readFileSync;let fd;",
    "fs.openSync=(p,...a)=>{let n=open(p,...a);if(String(p).endsWith('.gguf'))fd=n;return n};",
    "fs.readFileSync=(p,...a)=>{if(String(p).endsWith('.gguf'))throw Error('full read');return full(p,...a)};",
    "fs.readSync=(n,...a)=>{if(n===fd && (a[2]!==8 || a[3]!==0))throw Error('body read');return read(n,...a)};",
  ].join('\n'));
  const env = { ...opts.env, NODE_OPTIONS: (opts.env.NODE_OPTIONS || '') + ' --require "' + hook.replaceAll('\\','/') + '"' };
  function client(folder, args, options = opts) {
    const helper = path.join(home,folder,'skills/promptcarry/promptcarry.cjs');
    const r = spawnSync(process.execPath, [helper,...args], options);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(!(r.stdout + r.stderr).includes(name));
    return JSON.parse(r.stdout);
  }
  const added = client('.agents',['track-gguf',project,'2'],{...opts,env});
  assert.equal(added.revision,3);
  assert.equal(added.artifactCount,7);
  assert.equal(added.bytes,String(size));
  for (const folder of ['.agents','.claude','.gemini/config']) {
    const out = client(folder,['resume',project]);
    assert.equal(out.checkpoint.progress,sample.progress);
    assert.equal(out.latest,3);
    assert.deepEqual(out.artifacts.slice(0,6).map(x=>x.path),artifacts);
    assert.equal(out.artifacts.length,7);
    assert.ok(out.artifacts.every(x=>x.state==='metadata-match'));
    assert.equal(out.artifacts[6].format,'GGUF');
    assert.ok(!('path' in out.checkpoint.artifacts[6]));
  }
  assert.equal(ok(['resume',project,'2']).artifacts.length,6);
  assert.deepEqual(fs.readFileSync(path.join(single(),'2.json')),previous);
  assert.equal(fs.statSync(file,{bigint:true}).mtimeNs,before.mtimeNs);
  assert.equal(fs.statSync(file).size,size);
  bad(['track-gguf',project,'2'],null,/Revision conflict/);
  bad(['track-gguf',project,'3'],null,/exactly one/);
  bad(['track-gguf'],{project,base:3,path:'outputs/'+name},/already tracked/);
  ok(['save','--original'],{...sample,base:3,artifacts});
  assert.equal(ok(['resume',project]).artifacts.length,7);
  fs.truncateSync(file,100);
  assert.equal(ok(['resume',project]).artifacts[6].state,'changed');
  fs.unlinkSync(file);
  assert.equal(ok(['resume',project]).artifacts[6].state,'missing');
  ok(['save','--original'],{...sample,base:4,artifacts:[]});
  assert.deepEqual(ok(['resume',project]).artifacts,[]);
});

test('GGUF selection stops on ambiguity, excludes unsafe files and protects against stale baselines', t => {
  const { home, output, header, ok, bad } = modelFixture(t);
  const cmd = ['track-gguf',project,'2'];
  bad(cmd,null,/exactly one/);
  fs.writeFileSync(path.join(output,'candidate.gguf'),Buffer.alloc(64));
  bad(cmd,null,/GGUF v2/);
  fs.writeFileSync(path.join(output,'candidate.gguf'),header);
  fs.writeFileSync(path.join(output,'other.gguf'),header);
  bad(cmd,null,/exactly one/);
  fs.writeFileSync(path.join(home,'outside.gguf'),header);
  if (process.platform!=='win32') {
    fs.symlinkSync(path.join(home,'outside.gguf'),path.join(output,'link.gguf'));
    bad(['track-gguf'],{project,base:2,path:'outputs/link.gguf'},/regular GGUF/);
  }
  for (const name of ['../outside.gguf','outputs/../outside.gguf','.env','outputs/.hidden.gguf','a.md',null]) {
    const error=bad(['track-gguf'],{project,base:2,path:name},/regular GGUF/);
    assert.ok(!error.includes('outside.gguf'));
  }
  assert.equal(ok(['history',project]).length,2);
  const res=ok(['track-gguf'],{project,base:2,path:'outputs/other.gguf'});
  assert.equal(res.artifactCount,7);
  fs.appendFileSync(path.join(output,'a.gguf'),'changed');
  bad(['track-gguf',project,'3'],null,/metadata differs/);
  assert.equal(ok(['history',project]).length,3);
});

const outbound = ['send', '--from', 'codex', '--to', 'antigravity'];
const returnFromAG = ['return', '--from', 'antigravity'];
const receiveAG = ['receive', '--as', 'antigravity', project];
const receiveCodex = ['receive', '--as', 'codex', project];
function roundTripFixture(t) {
  const s = sandbox(t);
  const cwd = path.join(s.home, 'source project');
  fs.mkdirSync(cwd);
  fs.writeFileSync(path.join(cwd, 'a.txt'), 'one');
  fs.writeFileSync(path.join(cwd, 'b.txt'), 'two');
  const transfer = s.ok(outbound, sample, { cwd });
  assert.equal(transfer.phase, 'outbound');
  const work = s.ok(receiveAG).workingDirectory;
  return { ...s, cwd, work, storage: path.dirname(work) };
}

test('two complete installed client round trips sync files, preserve independent edits and clear the copy', t => {
  const { call, tmp: home, codex, antigravity, claude } = clients(t);
  call(script, ['install']);
  const root = path.join(home, 'source project');
  fs.mkdirSync(root);
  const read = name => fs.readFileSync(path.join(root, name), 'utf8');
  fs.writeFileSync(path.join(root, 'app.js'), 'old');
  fs.writeFileSync(path.join(root, 'remove.txt'), 'old');
  fs.writeFileSync(path.join(root, 'independent.txt'), 'old');
  fs.writeFileSync(path.join(root, '.env.local'), 'sensitive');
  fs.mkdirSync(path.join(root, 'node_modules'));
  fs.writeFileSync(path.join(root, 'node_modules', 'module.txt'), 'excluded');
  const large = path.join(root, 'large.gguf');
  fs.writeFileSync(large, 'GGUF');
  fs.truncateSync(large, 65 * 1024 * 1024);
  const sent = call(codex, outbound, { ...sample, artifacts: ['app.js'] }, true, root);
  assert.equal(sent.copied, 3);
  assert.deepEqual(sent.skipped, { excluded: 2, large: 1 });
  const first = call(antigravity, receiveAG);
  assert.equal(first.checkpoint.goal, sample.goal);
  const work = first.workingDirectory;
  assert.equal(call(antigravity, receiveAG).workingDirectory, work);
  assert.ok(!fs.existsSync(path.join(work, '.env.local')));
  assert.ok(!fs.existsSync(path.join(work, 'large.gguf')));
  assert.equal(fs.readFileSync(path.join(work, 'app.js'), 'utf8'), 'old');
  assert.match(call(claude, ['receive','--as','claude',project], {}, false), /other client/);
  assert.match(call(codex, ['resume', project], {}, false), /PC_ACTIVE/);
  assert.match(call(codex, ['save'], { ...sample, base:1 }, false, root), /PC_ACTIVE/);
  fs.writeFileSync(path.join(work, 'app.js'), 'new');
  fs.mkdirSync(path.join(work, 'nested'));
  fs.writeFileSync(path.join(work, 'nested', 'output.bin'), Buffer.from([0,255,31]));
  fs.unlinkSync(path.join(work, 'remove.txt'));
  fs.writeFileSync(path.join(root, 'independent.txt'), 'from source');
  assert.equal(read('app.js'), 'old');
  const update = { ...sample, base:1, progress:'Finished new code' };
  assert.match(call(antigravity, returnFromAG, update, false, work), /PC_DELETIONS/);
  const sentBack = call(antigravity, returnFromAG, { ...update, deleted:['remove.txt'], artifacts:['nested/output.bin'] }, true, work);
  assert.deepEqual([sentBack.added,sentBack.updated,sentBack.deleted],[1,1,1]);
  assert.equal(read('app.js'), 'old');
  assert.ok(fs.existsSync(work));
  const received = call(codex, receiveCodex);
  assert.equal(received.latest,2);
  assert.equal(received.checkpoint.source,'antigravity');
  assert.equal(received.checkpoint.progress,update.progress);
  assert.deepEqual(received.artifacts.map(a=>a.state),['metadata-match','metadata-match']);
  assert.equal(received.transfer.changes.find(c=>c.action==='add').path,'nested/output.bin');
  assert.equal(received.workingDirectory,fs.realpathSync(root));
  assert.equal(read('app.js'),'new');
  assert.equal(read('independent.txt'),'from source');
  assert.equal(read('.env.local'),'sensitive');
  assert.deepEqual(fs.readFileSync(path.join(root,'nested','output.bin')),Buffer.from([0,255,31]));
  assert.ok(!fs.existsSync(path.join(root,'remove.txt')));
  assert.deepEqual(fs.readdirSync(path.dirname(work)),[]);
  assert.equal(call(codex,['transfer-status',project]).phase,'none');
  assert.equal(call(codex,['access',project,'1'],{},true,root).checkpoint.progress,sample.progress);
  call(codex, ['send','--from','codex','--to','claude'], { project,base:2 });
  const next = call(claude,['receive','--as','claude',project]);
  assert.notEqual(next.workingDirectory,work);
  assert.equal(next.checkpoint.progress,update.progress);
  fs.writeFileSync(path.join(next.workingDirectory,'app.js'),'round two');
  call(claude,['return','--from','claude'],{...sample,base:2,progress:'Round two'});
  assert.equal(call(codex,receiveCodex).latest,3);
  assert.equal(read('app.js'),'round two');
  assert.deepEqual(fs.readdirSync(path.dirname(work)),[]);
});

test('conflicts block the entire import, covering same-size original edits and new-file collisions', t => {
  const { ok,bad,cwd,work }=roundTripFixture(t);
  fs.writeFileSync(path.join(work,'a.txt'),'A');
  fs.writeFileSync(path.join(work,'b.txt'),'B');
  fs.writeFileSync(path.join(work,'new.txt'),'new');
  ok(returnFromAG,{...sample,base:1});
  fs.writeFileSync(path.join(cwd,'b.txt'),'TWO');
  bad(receiveCodex,null,/PC_CONFLICT/);
  assert.equal(fs.readFileSync(path.join(cwd,'a.txt'),'utf8'),'one');
  assert.equal(fs.readFileSync(path.join(cwd,'b.txt'),'utf8'),'TWO');
  assert.equal(fs.readFileSync(path.join(work,'b.txt'),'utf8'),'B');
  fs.writeFileSync(path.join(cwd,'b.txt'),'two');
  fs.writeFileSync(path.join(cwd,'new.txt'),'my new file');
  bad(receiveCodex,null,/PC_CONFLICT/);
  assert.equal(ok(['history',project]).length,1);
  fs.unlinkSync(path.join(cwd,'new.txt'));
  assert.equal(ok(receiveCodex).latest,2);
  assert.ok(!fs.existsSync(work));
});

test('late changes, bad summaries, stale revisions and cancellation retain unsaved work',t=>{
  const {ok,bad,work,cwd}=roundTripFixture(t);
  const cancel=['cancel','--as','codex',project];
  bad([...outbound],{project,base:1},/PC_ACTIVE/);
  bad(returnFromAG,{...sample,base:1,goal:'password=demo'},/Possible secret/);
  bad(returnFromAG,sample,/conflict/);
  fs.writeFileSync(path.join(work,'a.txt'),'changed');
  bad(cancel,null,/modified/);
  ok(returnFromAG,{...sample,base:1});
  fs.writeFileSync(path.join(work,'a.txt'),'changed again');
  bad(receiveCodex,null,/PC_LATE_EDIT/);
  assert.equal(fs.readFileSync(path.join(cwd,'a.txt'),'utf8'),'one');
  ok(['reopen','--as','antigravity',project]);
  ok(returnFromAG,{...sample,base:1});
  ok(receiveCodex);
  assert.equal(fs.readFileSync(path.join(cwd,'a.txt'),'utf8'),'changed again');
  ok(outbound,{project,base:2});
  assert.equal(ok(cancel).phase,'cancelled');
  assert.equal(ok(['resume',project]).latest,2);
});

test('symlink substitutions and excluded temporary files cannot overwrite unrelated files', {skip:process.platform==='win32'}, t=>{
  const {ok,bad,work,cwd,home}=roundTripFixture(t);
  const envFile=path.join(work,'.env');
  fs.writeFileSync(envFile,'example');
  bad(returnFromAG,{...sample,base:1},/PC_EXCLUDED/);
  fs.unlinkSync(envFile);
  const out=path.join(home,'outside');
  fs.mkdirSync(out);
  fs.symlinkSync(out,path.join(work,'new'));
  bad(returnFromAG,{...sample,base:1},/PC_EXCLUDED/);
  fs.unlinkSync(path.join(work,'new'));
  fs.mkdirSync(path.join(work,'new'));
  fs.writeFileSync(path.join(work,'new','a'),'made');
  ok(returnFromAG,{...sample,base:1});
  fs.symlinkSync(out,path.join(cwd,'new'));
  bad(receiveCodex,null,/PC_UNSAFE_PATH/);
  assert.deepEqual(fs.readdirSync(out),[]);
  assert.ok(fs.existsSync(work));
});

test('an interrupted import is retryable without duplicated revisions, including after checkpoint publication', t=>{
  const {ok,bad,cwd,work,home,opts,storage}=roundTripFixture(t);
  for(const name of ['a.txt','b.txt']) fs.writeFileSync(path.join(work,name),'edited');
  ok(returnFromAG,{...sample,base:1});
  const hook=path.join(home,'interrupt.cjs');
  const overrides={env:{...opts.env,NODE_OPTIONS:(opts.env.NODE_OPTIONS||'')+' --require "'+hook.replaceAll('\\','/')+'"'}};
  fs.writeFileSync(hook,"const fs=require('node:fs'),rename=fs.renameSync;fs.renameSync=(a,b)=>{if(b.endsWith('b.txt'))throw Error('interrupted');return rename(a,b)}");
  bad(receiveCodex,null,/interrupted/,overrides);
  assert.equal(ok(['transfer-status',project]).phase,'applying');
  assert.equal(fs.readFileSync(path.join(cwd,'a.txt'),'utf8'),'edited');
  assert.equal(fs.readFileSync(path.join(cwd,'b.txt'),'utf8'),'two');
  assert.ok(fs.existsSync(work));
  fs.writeFileSync(hook,"const fs=require('node:fs'),remove=fs.unlinkSync;fs.unlinkSync=f=>{if(f.endsWith('b.txt'))throw Error('cleanup interrupted');return remove(f)}");
  bad(receiveCodex,null,/cleanup interrupted/,overrides);
  assert.equal(ok(['transfer-status',project]).phase,'cleanup');
  assert.equal(ok(['history',project]).length,2);
  fs.writeFileSync(path.join(cwd, 'b.txt'), 'newer than import');
  bad(receiveCodex,null,/PC_CLEANUP/);
  assert.equal(fs.readFileSync(path.join(work,'b.txt'),'utf8'),'edited');
  fs.writeFileSync(path.join(cwd, 'b.txt'), 'edited');
  assert.equal(ok(receiveCodex).latest,2);
  assert.deepEqual(fs.readdirSync(storage),[]);
  assert.equal(ok(['history',project]).length,2);
});

test('explicit large copies still exclude privately tracked GGUF models', t => {
  const { ok, output, header } = modelFixture(t);
  const name = 'private-model.gguf';
  fs.writeFileSync(path.join(output, name), header);
  ok(['track-gguf', project, '2']);
  const big = 'large.bin';
  fs.writeFileSync(path.join(output, big), 'data');
  fs.truncateSync(path.join(output, big), 65 * 1024 * 1024);
  ok([...outbound, '--include-large'], { project, base: 3 });
  const copy = path.join(ok(receiveAG).workingDirectory, 'outputs');
  assert.equal(fs.statSync(path.join(copy, big)).size, 65 * 1024 * 1024);
  assert.ok(!fs.existsSync(path.join(copy, name)));
  assert.equal(ok(['cancel', '--as', 'codex', project]).phase, 'cancelled');
});

test('a damaged transfer journal preserves both trees without publishing a revision', t => {
  const { ok, bad, cwd, work, storage } = roundTripFixture(t);
  const journal = path.join(storage, fs.readdirSync(storage).find(name => name.endsWith('.sealed')));
  fs.writeFileSync(path.join(work, 'a.txt'), 'updated');
  ok(returnFromAG, { ...sample, base: 1, progress: 'The new summary stays private' });
  const data = fs.readFileSync(journal);
  assert.ok(!data.includes('The new summary stays private'));
  data[data.length - 1] ^= 1;
  fs.writeFileSync(journal, data);
  bad(receiveCodex, null, /PC_TRANSFER_DAMAGED/);
  assert.equal(fs.readFileSync(path.join(cwd, 'a.txt'), 'utf8'), 'one');
  assert.equal(fs.readFileSync(path.join(work, 'a.txt'), 'utf8'), 'updated');
  assert.equal(ok(['history', project]).length, 1);
});

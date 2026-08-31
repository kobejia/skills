const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');

const BIN = path.resolve(__dirname, '..', 'bin', 'skills-governance.js');

function writeFile(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

function runCli(root, cwd, args, extraEnv = {}, input) {
  return spawnSync(process.execPath, [BIN, ...args], {
    cwd,
    env: {
      ...process.env,
      HOME: root,
      USERPROFILE: root,
      SKILLS_GOVERNANCE_HOME: root,
      ...extraEnv,
    },
    encoding: 'utf8',
    input,
  });
}

test('diff rejects a target tool that is not installed', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-governance-cli-'));
  const project = path.join(root, 'repo');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  writeFile(path.join(root, '.claude', 'skills', 'one', 'SKILL.md'), '# One');
  fs.mkdirSync(project, { recursive: true });

  const result = runCli(root, project, ['diff', '--target', 'cursor', '--format', 'json']);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /Target tool 'cursor' is not installed/);
});

test('commands require --tool when multiple global tools are installed', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-governance-multi-tool-'));
  const project = path.join(root, 'repo');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, '.claude'), { recursive: true });
  fs.mkdirSync(path.join(root, '.cursor'), { recursive: true });
  fs.mkdirSync(project, { recursive: true });

  const result = runCli(root, project, ['list']);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /Multiple tools detected.*Use --tool/);
});

test('install --tool selects the destination when multiple tools are installed', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-governance-install-tool-'));
  const project = path.join(root, 'repo');
  const source = path.join(root, 'source-skill');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, '.claude'), { recursive: true });
  fs.mkdirSync(path.join(root, '.cursor'), { recursive: true });
  fs.mkdirSync(project, { recursive: true });
  writeFile(path.join(source, 'SKILL.md'), '---\nname: sample\ndescription: Sample\n---\n# Sample\n');

  const result = runCli(root, project, [
    'install', '--tool', 'cursor', '--skills', 'sample', '--from', source,
  ]);

  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.existsSync(path.join(project, '.cursor', 'skills', 'sample', 'SKILL.md')), true);
  assert.equal(fs.existsSync(path.join(project, '.claude', 'skills', 'sample')), false);
});

test('install is idempotent when the installed content is unchanged', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-governance-install-'));
  const project = path.join(root, 'repo');
  const source = path.join(root, 'source-skill');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(project, '.claude'), { recursive: true });
  writeFile(path.join(source, 'SKILL.md'), '---\nname: sample\ndescription: Sample\n---\n# Sample\n');

  const first = runCli(root, project, ['install', '--skills', 'sample', '--from', source]);
  const second = runCli(root, project, ['install', '--skills', 'sample', '--from', source]);

  assert.equal(first.status, 0, first.stderr);
  assert.equal(second.status, 0, second.stderr);
  assert.match(second.stdout, /no-op.*already installed with identical content/i);
});

test('install rejects a source that does not contain SKILL.md', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-governance-install-invalid-'));
  const project = path.join(root, 'repo');
  const source = path.join(root, 'source-skill');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(project, '.claude'), { recursive: true });
  writeFile(path.join(source, 'README.md'), '# Not a skill');

  const result = runCli(root, project, ['install', '--skills', 'sample', '--from', source]);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /source must contain SKILL\.md/);
  assert.equal(fs.existsSync(path.join(project, '.claude', 'skills', 'sample')), false);
});

test('a missing value cannot consume the next flag', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-governance-args-'));
  const project = path.join(root, 'repo');
  const source = path.join(root, 'source-skill');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(project, '.claude'), { recursive: true });
  writeFile(path.join(source, 'SKILL.md'), '# Sample');

  const result = runCli(root, project, ['install', '--skills', '--dry-run', '--from', source]);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /--skills requires a value/);
  assert.equal(fs.existsSync(path.join(project, '.claude', 'skills')), false);
});

test('commands reject unknown flags instead of silently ignoring typos', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-governance-unknown-flag-'));
  const project = path.join(root, 'repo');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(project, '.claude'), { recursive: true });

  const result = runCli(root, project, ['list', '--scpoe', 'project']);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /Unknown flag for list: --scpoe/);
});

test('remove accepts a namespaced plugin selector and refuses managed plugin removal', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-governance-remove-plugin-'));
  const project = path.join(root, 'repo');
  const plugin = path.join(root, '.claude', 'plugins', 'cache', 'market', 'quality', '1.0.0');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  writeFile(path.join(plugin, 'skills', 'review', 'SKILL.md'), '# Review');
  writeFile(
    path.join(root, '.claude', 'plugins', 'installed_plugins.json'),
    JSON.stringify({ plugins: { 'quality@market': [{ scope: 'user', installPath: plugin }] } }),
  );
  fs.mkdirSync(project, { recursive: true });

  const result = runCli(root, project, ['remove', '-g', '--skills', 'quality:review']);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /Cannot remove plugin-installed skill 'quality:review'/);
  assert.equal(fs.existsSync(path.join(plugin, 'skills', 'review', 'SKILL.md')), true);
});

test('pull updates from local source and snapshots the previous content', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-governance-pull-'));
  const project = path.join(root, 'repo');
  const source = path.join(root, 'source-skill');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(project, '.claude'), { recursive: true });
  writeFile(path.join(source, 'SKILL.md'), '# Version one');

  const install = runCli(root, project, ['install', '--skills', 'sample', '--from', source]);
  assert.equal(install.status, 0, install.stderr);
  writeFile(path.join(source, 'SKILL.md'), '# Version two');

  const pull = runCli(root, project, ['pull', '--scope', 'project']);

  assert.equal(pull.status, 0, pull.stderr);
  assert.equal(
    fs.readFileSync(path.join(project, '.claude', 'skills', 'sample', 'SKILL.md'), 'utf8'),
    '# Version two',
  );
  const snapshots = path.join(root, '.skills-governance', 'snapshots');
  const oldCopies = fs.readdirSync(snapshots).flatMap((snapshot) => {
    const matches = [];
    function walk(dir) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const item = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(item);
        else if (entry.name === 'SKILL.md') matches.push(item);
      }
    }
    walk(path.join(snapshots, snapshot));
    return matches;
  });
  assert.equal(oldCopies.some((file) => fs.readFileSync(file, 'utf8') === '# Version one'), true);
});

test('copy dry-run does not write governance state', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-governance-copy-dry-'));
  const project = path.join(root, 'source');
  const target = path.join(root, 'target');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  writeFile(path.join(project, '.claude', 'skills', 'sample', 'SKILL.md'), '# Sample');
  fs.mkdirSync(target, { recursive: true });

  const result = runCli(root, project, ['copy', '--to', target, '--dry-run']);

  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.existsSync(path.join(root, '.skills-governance')), false);
});

test('copy rejects a target path that is not a directory', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-governance-copy-file-'));
  const project = path.join(root, 'source');
  const target = path.join(root, 'target.txt');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  writeFile(path.join(project, '.claude', 'skills', 'sample', 'SKILL.md'), '# Sample');
  writeFile(target, 'not a directory');

  const result = runCli(root, project, ['copy', '--to', target]);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /--to must be a directory/);
});

test('copy interactive mode overwrites a conflict after confirmation', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-governance-copy-interactive-'));
  const project = path.join(root, 'source');
  const target = path.join(root, 'target');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  writeFile(path.join(project, '.claude', 'skills', 'sample', 'SKILL.md'), '# New');
  writeFile(path.join(target, '.claude', 'skills', 'sample', 'SKILL.md'), '# Old');

  const result = runCli(root, project, ['copy', '--to', target, '--interactive'], {}, 'y\n');

  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.readFileSync(path.join(target, '.claude', 'skills', 'sample', 'SKILL.md'), 'utf8'), '# New');
});

test('copy newest policy only overwrites when the source is newer', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-governance-copy-newest-'));
  const project = path.join(root, 'source');
  const target = path.join(root, 'target');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const sourceNew = path.join(project, '.claude', 'skills', 'source-new');
  const targetOld = path.join(target, '.claude', 'skills', 'source-new');
  const sourceOld = path.join(project, '.claude', 'skills', 'source-old');
  const targetNew = path.join(target, '.claude', 'skills', 'source-old');
  writeFile(path.join(sourceNew, 'SKILL.md'), '# New source');
  writeFile(path.join(targetOld, 'SKILL.md'), '# Old target');
  writeFile(path.join(sourceOld, 'SKILL.md'), '# Old source');
  writeFile(path.join(targetNew, 'SKILL.md'), '# New target');
  const old = new Date('2025-01-01T00:00:00Z');
  const recent = new Date('2026-01-01T00:00:00Z');
  fs.utimesSync(sourceNew, recent, recent);
  fs.utimesSync(targetOld, old, old);
  fs.utimesSync(sourceOld, old, old);
  fs.utimesSync(targetNew, recent, recent);

  const result = runCli(root, project, ['copy', '--to', target, '--policy', 'newest']);

  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.readFileSync(path.join(targetOld, 'SKILL.md'), 'utf8'), '# New source');
  assert.equal(fs.readFileSync(path.join(targetNew, 'SKILL.md'), 'utf8'), '# New target');
});

test('sync copies a Cursor project skill to Claude Code', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-governance-sync-'));
  const project = path.join(root, 'repo');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  writeFile(path.join(project, '.cursor', 'skills', 'sample', 'SKILL.md'), '# From Cursor');
  fs.mkdirSync(path.join(root, '.claude'), { recursive: true });

  const result = runCli(root, project, ['sync', '--target', 'claude-code', '--scope', 'project']);

  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.readFileSync(path.join(project, '.claude', 'skills', 'sample', 'SKILL.md'), 'utf8'), '# From Cursor');
});

test('sync dry-run does not write skills or governance state', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-governance-sync-dry-'));
  const project = path.join(root, 'repo');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  writeFile(path.join(project, '.cursor', 'skills', 'sample', 'SKILL.md'), '# From Cursor');
  fs.mkdirSync(path.join(root, '.claude'), { recursive: true });

  const result = runCli(root, project, [
    'sync', '--target', 'claude-code', '--scope', 'project', '--dry-run',
  ]);

  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.existsSync(path.join(project, '.claude', 'skills', 'sample')), false);
  assert.equal(fs.existsSync(path.join(root, '.skills-governance')), false);
});

test('sync returns a failure exit code when a skill cannot be written', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-governance-sync-fail-'));
  const project = path.join(root, 'repo');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  writeFile(path.join(project, '.claude', 'skills', 'sample', 'SKILL.md'), '# From Claude');
  writeFile(path.join(project, '.cursor'), 'blocks the target directory');
  fs.mkdirSync(path.join(root, '.cursor'), { recursive: true });

  const result = runCli(
    root,
    project,
    ['sync', '--target', 'cursor', '--scope', 'project'],
    { SKILLS_GOVERNANCE_TOOL: 'claude-code' },
  );

  assert.equal(result.status, 1);
  assert.match(result.stdout, /Failed: 1/);
});

test('sync-all broadcasts to every other installed tool', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-governance-sync-all-'));
  const project = path.join(root, 'repo');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  writeFile(path.join(project, '.claude', 'skills', 'sample', 'SKILL.md'), '# Broadcast');
  fs.mkdirSync(path.join(root, '.cursor'), { recursive: true });

  const result = runCli(
    root,
    project,
    ['sync-all'],
    { SKILLS_GOVERNANCE_YES: '1' },
  );

  assert.equal(result.status, 0, result.stderr);
  assert.equal(
    fs.readFileSync(path.join(project, '.cursor', 'skills', 'sample', 'SKILL.md'), 'utf8'),
    '# Broadcast',
  );
});

test('sync-all returns failure when a target sync reports partial failure', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-governance-sync-all-fail-'));
  const project = path.join(root, 'repo');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  writeFile(path.join(project, '.claude', 'skills', 'sample', 'SKILL.md'), '# Broadcast');
  writeFile(path.join(project, '.cursor'), 'blocks the target directory');
  fs.mkdirSync(path.join(root, '.cursor'), { recursive: true });

  const result = runCli(
    root,
    project,
    ['sync-all'],
    { SKILLS_GOVERNANCE_YES: '1' },
  );

  assert.equal(result.status, 1);
  assert.match(result.stdout, /Failed: 1/);
});

test('analyze writes a searchable report with inventory and governance findings', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-governance-analyze-'));
  const project = path.join(root, 'repo');
  const report = path.join(project, 'report.html');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  writeFile(
    path.join(root, '.claude', 'skills', 'shared', 'SKILL.md'),
    '---\nname: shared\ndescription: Claude version\n---\n# Claude\n',
  );
  writeFile(
    path.join(root, '.cursor', 'skills', 'shared', 'SKILL.md'),
    '---\nname: shared\ndescription: Cursor version\n---\n# Cursor\n',
  );
  writeFile(path.join(project, '.claude', 'skills', 'shared', 'SKILL.md'), '# Project shadow');

  const result = runCli(root, project, ['analyze', '-o', report]);

  assert.equal(result.status, 0, result.stderr);
  const html = fs.readFileSync(report, 'utf8');
  assert.match(html, /<h2>Inventory/);
  assert.match(html, /id="inventory-search"/);
  assert.match(html, /data-tool="claude-code"/);
  assert.match(html, /Claude version/);
  assert.match(html, /Shadowed \(1\)/);
  assert.match(html, /Drift \(1\)/);
  assert.match(html, /missing description/);
});

module.exports = { runCli, writeFile };

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

function writeFile(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

test('Cursor adapter discovers nested native and shared skills and writes native skills', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-governance-cursor-'));
  const project = path.join(root, 'repo');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const oldHome = process.env.SKILLS_GOVERNANCE_HOME;
  process.env.SKILLS_GOVERNANCE_HOME = root;
  t.after(() => {
    if (oldHome === undefined) delete process.env.SKILLS_GOVERNANCE_HOME;
    else process.env.SKILLS_GOVERNANCE_HOME = oldHome;
  });

  writeFile(path.join(root, '.cursor', 'skills', 'global-native', 'SKILL.md'), '# Global native');
  writeFile(
    path.join(root, '.cursor', 'skills', 'global-native', '.skills-governance.json'),
    JSON.stringify({ source: 'local:C:/skills/global-native' }),
  );
  writeFile(path.join(root, '.agents', 'skills', 'global-shared', 'SKILL.md'), '# Global shared');
  writeFile(path.join(project, '.cursor', 'skills', 'shipping', 'deploy', 'SKILL.md'), '# Deploy');
  writeFile(path.join(project, '.agents', 'skills', 'team', 'SKILL.md'), '# Team');

  const adapter = require('../src/adapters/cursor');
  assert.equal(adapter.detect(project).installed, true);
  assert.deepEqual(
    adapter.listSkills('global', project).map((skill) => skill.name).sort(),
    ['global-native', 'global-shared'],
  );
  assert.equal(
    adapter.listSkills('global', project).find((skill) => skill.name === 'global-native').source_ref,
    'local:C:/skills/global-native',
  );
  assert.deepEqual(
    adapter.listSkills('project', project).map((skill) => skill.name).sort(),
    ['deploy', 'team'],
  );

  adapter.writeSkill('new-skill', 'project', {
    files: { 'SKILL.md': Buffer.from('# New skill') },
  }, project);
  assert.equal(fs.existsSync(path.join(project, '.cursor', 'skills', 'new-skill', 'SKILL.md')), true);
});

test('Cursor adapter detects a project that only uses the shared Agent Skills directory', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-governance-cursor-shared-'));
  const project = path.join(root, 'repo');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const oldHome = process.env.SKILLS_GOVERNANCE_HOME;
  process.env.SKILLS_GOVERNANCE_HOME = root;
  t.after(() => {
    if (oldHome === undefined) delete process.env.SKILLS_GOVERNANCE_HOME;
    else process.env.SKILLS_GOVERNANCE_HOME = oldHome;
  });

  writeFile(path.join(project, '.agents', 'skills', 'shared-only', 'SKILL.md'), '# Shared only');

  const adapter = require('../src/adapters/cursor');
  assert.equal(adapter.detect(project).installed, true);
  assert.notEqual(adapter.projectDir(project), null);
  assert.deepEqual(adapter.listSkills('project', project).map((skill) => skill.name), ['shared-only']);
});

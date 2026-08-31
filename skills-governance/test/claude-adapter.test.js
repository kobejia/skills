const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

function writeFile(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

test('Claude adapter discovers standalone and installed plugin skills', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-governance-claude-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const oldHome = process.env.SKILLS_GOVERNANCE_HOME;
  process.env.SKILLS_GOVERNANCE_HOME = root;
  t.after(() => {
    if (oldHome === undefined) delete process.env.SKILLS_GOVERNANCE_HOME;
    else process.env.SKILLS_GOVERNANCE_HOME = oldHome;
  });

  const pluginRoot = path.join(root, '.claude', 'plugins', 'cache', 'market', 'quality', '1.0.0');
  const customRoot = path.join(root, '.claude', 'plugins', 'cache', 'market', 'custom', '1.0.0');
  const rootSkill = path.join(root, '.claude', 'plugins', 'cache', 'market', 'root-skill', '1.0.0');
  writeFile(
    path.join(root, '.claude', 'skills', 'personal', 'SKILL.md'),
    '---\nname: personal\ndescription: Personal workflow\n---\n',
  );
  writeFile(
    path.join(pluginRoot, 'skills', 'review', 'SKILL.md'),
    '---\nname: review\ndescription: Review workflow\n---\n',
  );
  writeFile(
    path.join(customRoot, 'workflows', 'custom-review', 'SKILL.md'),
    '---\nname: custom-review\ndescription: Custom review\n---\n',
  );
  writeFile(
    path.join(customRoot, '.claude-plugin', 'plugin.json'),
    JSON.stringify({ name: 'custom', skills: ['./workflows/custom-review'] }),
  );
  writeFile(
    path.join(rootSkill, 'SKILL.md'),
    '---\nname: root-workflow\ndescription: Root workflow\n---\n',
  );
  writeFile(
    path.join(root, '.claude', 'plugins', 'installed_plugins.json'),
    JSON.stringify({
      version: 2,
      plugins: {
        'quality@market': [{ scope: 'user', installPath: pluginRoot, version: '1.0.0' }],
        'custom@market': [{ scope: 'user', installPath: customRoot, version: '1.0.0' }],
        'root-skill@market': [{ scope: 'user', installPath: rootSkill, version: '1.0.0' }],
      },
    }),
  );

  const adapter = require('../src/adapters/claude-code');
  const skills = adapter.listSkills('global', root);

  assert.deepEqual(skills.map((skill) => skill.name).sort(), [
    'custom:custom-review',
    'personal',
    'quality:review',
    'root-skill:root-workflow',
  ]);
  assert.equal(skills.find((skill) => skill.name === 'quality:review').internalOrigin, 'plugin:quality');
  assert.equal(adapter.readSkill('quality:review', 'global', root).name, 'quality:review');
});

const fs = require('fs');
const path = require('path');
const { homeDir } = require('../core/paths');
const { validateSkillName } = require('../core/validate');
const { writeFilesAtomically } = require('../core/fs-util');

const NAME = 'cursor';

function globalDir() {
  return path.join(homeDir(), '.cursor');
}

function projectDir(cwd) {
  const root = cwd || process.cwd();
  const native = path.join(root, '.cursor');
  if (fs.existsSync(native) && fs.statSync(native).isDirectory()) return native;
  const sharedSkills = path.join(root, '.agents', 'skills');
  if (fs.existsSync(sharedSkills) && fs.statSync(sharedSkills).isDirectory()) {
    return path.dirname(sharedSkills);
  }
  return null;
}

function detect(cwd) {
  return { installed: fs.existsSync(globalDir()) || !!projectDir(cwd) };
}

function rootsForScope(scope, cwd) {
  const base = scope === 'global' ? homeDir() : (cwd || process.cwd());
  return [
    { root: path.join(base, '.cursor', 'skills'), origin: 'cursor' },
    { root: path.join(base, '.agents', 'skills'), origin: 'shared:agents' },
  ].filter((entry) => fs.existsSync(entry.root));
}

function parseDescription(skillPath) {
  const file = path.join(skillPath, 'SKILL.md');
  if (!fs.existsSync(file)) return null;
  const content = fs.readFileSync(file, 'utf8');
  const frontmatter = content.match(/^---\s*\r?\n([\s\S]*?)\r?\n---/);
  if (!frontmatter) return null;
  const match = frontmatter[1].match(/^description:\s*(.+)$/m);
  return match ? match[1].trim().replace(/^['"]|['"]$/g, '') : null;
}

function readSourceRef(skillPath) {
  const file = path.join(skillPath, '.skills-governance.json');
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')).source || null;
  } catch (_) {
    return null;
  }
}

function discover(root, origin) {
  const found = [];
  function walk(dir) {
    if (fs.existsSync(path.join(dir, 'SKILL.md'))) {
      const stat = fs.statSync(dir);
      found.push({ path: dir, name: path.basename(dir), origin, mtime: stat.mtimeMs });
      return;
    }
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) walk(path.join(dir, entry.name));
    }
  }
  walk(root);
  return found;
}

function listSkills(scope, cwd) {
  const byName = new Map();
  for (const { root, origin } of rootsForScope(scope, cwd)) {
    for (const item of discover(root, origin)) {
      if (byName.has(item.name)) continue;
      byName.set(item.name, {
        tool: NAME,
        scope,
        name: item.name,
        description: parseDescription(item.path),
        path: item.path,
        source_ref: readSourceRef(item.path),
        internalOrigin: origin,
        mtime: item.mtime,
      });
    }
  }
  return [...byName.values()];
}

function findSkillDir(name, scope, cwd) {
  validateSkillName(name);
  const skill = listSkills(scope, cwd).find((entry) => entry.name === name);
  return skill ? { path: skill.path, origin: skill.internalOrigin } : null;
}

function readSkill(name, scope, cwd) {
  const found = findSkillDir(name, scope, cwd);
  if (!found) return null;
  const files = {};
  function walk(dir, rel) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, entry.name);
      const relative = rel ? path.posix.join(rel, entry.name) : entry.name;
      if (entry.isDirectory()) walk(abs, relative);
      else files[relative] = fs.readFileSync(abs);
    }
  }
  walk(found.path, '');
  return { name, scope, files, path: found.path, internalOrigin: found.origin };
}

function writeSkill(name, scope, content, cwd) {
  validateSkillName(name);
  const base = scope === 'global'
    ? path.join(globalDir(), 'skills')
    : path.join(cwd || process.cwd(), '.cursor', 'skills');
  return writeFilesAtomically(base, name, content.files);
}

function removeSkill(name, scope, cwd) {
  const found = findSkillDir(name, scope, cwd);
  if (!found) return false;
  fs.rmSync(found.path, { recursive: true, force: true });
  return true;
}

module.exports = {
  name: NAME,
  detect,
  globalDir,
  projectDir,
  listSkills,
  readSkill,
  writeSkill,
  removeSkill,
  findSkillDir,
};

const fs = require('fs');
const path = require('path');
const { validateSkillName, validateSkillSelector } = require('../core/validate');
const { homeDir } = require('../core/paths');
const { writeFilesAtomically } = require('../core/fs-util');

const NAME = 'claude-code';

function detect(cwd) {
  return {
    installed: fs.existsSync(path.join(homeDir(), '.claude')) || !!projectDir(cwd),
  };
}

function globalDir() {
  return path.join(homeDir(), '.claude');
}

function projectDir(cwd) {
  cwd = cwd || process.cwd();
  const p = path.join(cwd, '.claude');
  return fs.existsSync(p) && fs.statSync(p).isDirectory() ? p : null;
}

function readInstalledPlugins(scope, cwd) {
  const registry = path.join(globalDir(), 'plugins', 'installed_plugins.json');
  if (!fs.existsSync(registry)) return [];

  let data;
  try { data = JSON.parse(fs.readFileSync(registry, 'utf8')); }
  catch (_) { return []; }

  const roots = [];
  for (const [key, rawRecords] of Object.entries(data.plugins || {})) {
    const pluginName = key.split('@')[0];
    const records = Array.isArray(rawRecords) ? rawRecords : [rawRecords];
    for (const record of records) {
      if (!record || typeof record.installPath !== 'string') continue;
      const recordScope = record.scope || 'user';
      if (scope === 'global' && recordScope !== 'user') continue;
      if (scope === 'project') {
        if (recordScope === 'user') continue;
        const declaredProject = record.projectPath || record.project || record.workspace;
        if (declaredProject && path.resolve(declaredProject) !== path.resolve(cwd || process.cwd())) continue;
      }
      const root = path.resolve(record.installPath);
      if (fs.existsSync(root)) roots.push({ root, pluginName });
    }
  }
  return roots;
}

function pluginSkillDirs(root, pluginName) {
  const dirs = [];
  const add = (target) => {
    const resolved = path.resolve(target);
    const relative = path.relative(root, resolved);
    if (relative.startsWith('..') || path.isAbsolute(relative) || !fs.existsSync(resolved)) return;
    const direct = fs.existsSync(path.join(resolved, 'SKILL.md'));
    const item = direct
      ? { dir: path.dirname(resolved), only: path.basename(resolved) }
      : { dir: resolved, only: null };
    if (!dirs.some((entry) => entry.dir === item.dir && entry.only === item.only)) dirs.push(item);
  };

  const defaultDir = path.join(root, 'skills');
  if (fs.existsSync(defaultDir)) add(defaultDir);

  let manifest = null;
  const manifestPath = path.join(root, '.claude-plugin', 'plugin.json');
  if (fs.existsSync(manifestPath)) {
    try { manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); }
    catch (_) { manifest = null; }
  }
  const configured = manifest && manifest.skills
    ? (Array.isArray(manifest.skills) ? manifest.skills : [manifest.skills])
    : [];
  for (const configuredPath of configured) {
    if (typeof configuredPath !== 'string' || !configuredPath.startsWith('./')) continue;
    add(path.resolve(root, configuredPath));
  }

  if (!fs.existsSync(defaultDir) && configured.length === 0 && fs.existsSync(path.join(root, 'SKILL.md'))) {
    add(root);
  }

  return dirs.map((entry) => ({
    ...entry,
    origin: `plugin:${pluginName}`,
    namePrefix: `${pluginName}:`,
  }));
}

// Returns [{ dir, origin, namePrefix }] for standalone and installed-plugin skills.
function skillsDirsForScope(scope, cwd) {
  const base = scope === 'global' ? globalDir() : projectDir(cwd);
  const dirs = [];
  if (!base || !fs.existsSync(base)) return dirs;

  const userDir = path.join(base, 'skills');
  if (fs.existsSync(userDir)) dirs.push({ dir: userDir, origin: 'user', namePrefix: '' });

  for (const { root, pluginName } of readInstalledPlugins(scope, cwd)) {
    dirs.push(...pluginSkillDirs(root, pluginName));
  }
  return dirs;
}

// Parse `description:` from YAML frontmatter, supporting single-line and block-scalar (>-, |-, etc.).
function parseYamlDescription(yaml) {
  const lines = yaml.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^description:\s*(.*)$/);
    if (!m) continue;
    const rest = m[1].trim();
    if (/^[>|][+-]?$/.test(rest)) {
      const joiner = rest.startsWith('>') ? ' ' : '\n';
      const collected = [];
      let baseIndent = null;
      for (let j = i + 1; j < lines.length; j++) {
        const ln = lines[j];
        if (ln.trim() === '') { collected.push(''); continue; }
        const leading = ln.match(/^(\s*)/)[1].length;
        if (baseIndent === null) baseIndent = leading;
        if (leading < baseIndent) break;
        collected.push(ln.slice(baseIndent));
      }
      return collected.join(joiner).replace(/\s+/g, ' ').trim();
    }
    return rest.replace(/^["']|["']$/g, '');
  }
  return null;
}

function readSkillMeta(skillPath) {
  let description = null;
  let declaredName = null;
  const skillMd = path.join(skillPath, 'SKILL.md');
  if (fs.existsSync(skillMd)) {
    const content = fs.readFileSync(skillMd, 'utf8');
    const fm = content.match(/^---\s*\n([\s\S]*?)\n---/);
    if (fm) {
      description = parseYamlDescription(fm[1]);
      const name = fm[1].match(/^name:\s*([^\r\n]+)$/m);
      if (name) declaredName = name[1].trim().replace(/^["']|["']$/g, '');
    }
  }
  let source_ref = null;
  const metaPath = path.join(skillPath, '.skills-governance.json');
  if (fs.existsSync(metaPath)) {
    try {
      const m = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      source_ref = m.source || null;
    } catch (_) {}
  }
  return { declaredName, description, source_ref };
}

// Merge same-name skills across skills/ and plugins/*/skills/: user origin wins (shadows plugin).
function listSkills(scope, cwd) {
  const byName = new Map();
  for (const { dir, origin, namePrefix, only } of skillsDirsForScope(scope, cwd)) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      if (only && entry.name !== only) continue;
      const skillPath = path.join(dir, entry.name);
      const stat = fs.statSync(skillPath);
      const { declaredName, description, source_ref } = readSkillMeta(skillPath);
      const name = `${namePrefix}${declaredName || entry.name}`;
      const rec = {
        tool: NAME,
        scope,
        name,
        description,
        path: skillPath,
        source_ref,
        internalOrigin: origin,
        mtime: stat.mtimeMs,
      };
      // User origin (from skills/) wins over plugin origin
      if (!byName.has(name) || (byName.get(name).internalOrigin !== 'user' && origin === 'user')) {
        byName.set(name, rec);
      }
    }
  }
  return [...byName.values()];
}

function findSkillDir(name, scope, cwd, opts = {}) {
  const { userOnly = false } = opts;
  const skill = listSkills(scope, cwd).find((entry) => {
    if (entry.name !== name) return false;
    return !userOnly || entry.internalOrigin === 'user';
  });
  return skill ? { path: skill.path, origin: skill.internalOrigin } : null;
}

function readSkill(name, scope, cwd) {
  validateSkillSelector(name);
  const found = findSkillDir(name, scope, cwd);
  if (!found) return null;
  const files = {};
  function walk(dir, rel) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, entry.name);
      const rp = rel ? path.posix.join(rel, entry.name) : entry.name;
      if (entry.isDirectory()) walk(abs, rp);
      else files[rp] = fs.readFileSync(abs);
    }
  }
  walk(found.path, '');
  return { name, scope, files, path: found.path, internalOrigin: found.origin };
}

function writeSkill(name, scope, content, cwd) {
  validateSkillName(name);
  const scopedBase = scope === 'global' ? globalDir() : path.join(cwd || process.cwd(), '.claude');
  const skillsBase = path.join(scopedBase, 'skills');
  return writeFilesAtomically(skillsBase, name, content.files);
}

function removeSkill(name, scope, cwd) {
  validateSkillName(name);
  const userOnly = findSkillDir(name, scope, cwd, { userOnly: true });
  if (!userOnly) {
    const any = findSkillDir(name, scope, cwd);
    if (any) {
      const err = new Error(`Cannot remove plugin-installed skill '${name}' (origin: ${any.origin}). Use /plugin uninstall.`);
      err.code = 'PLUGIN_SKILL';
      throw err;
    }
    return false;
  }
  fs.rmSync(userOnly.path, { recursive: true, force: true });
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

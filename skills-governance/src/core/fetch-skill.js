const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');
const { copyRecursive } = require('./fs-util');
const { validateSkillName } = require('./validate');

// Local-path prefix: ./ ../ .\ ..\ / \ C:\ or C:/
const LOCAL_PATH_RE = /^(\.[\\\/]|\.\.[\\\/]|[\\\/]|[A-Za-z]:[\\\/])/;

function gitClone(url, ref, dst) {
  const args = ['clone', '--depth', '1'];
  if (ref) args.push('--branch', ref);
  args.push('--', url, dst);
  const res = spawnSync('git', args, { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' });
  if (res.status !== 0) {
    const stderr = (res.stderr || '').trim() || (res.error && res.error.message) || 'unknown error';
    throw new Error(`git clone failed for ${url}${ref ? '#' + ref : ''}: ${stderr}`);
  }
}

function gitRevParse(dir) {
  const res = spawnSync('git', ['-C', dir, 'rev-parse', 'HEAD'], { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' });
  if (res.status !== 0) throw new Error(`git rev-parse failed in ${dir}`);
  return res.stdout.trim().slice(0, 12);
}

// Fetch a skill's source into a fresh temp dir.
// Returns { tmpPath, tmpBase, source_ref }. Callers must rm tmpBase when done.
// Accepted source forms:
//   /abs/path or ./path or C:\path or .\path         → local copy
//   local:<any-path>                                  → same as local (used by pull metadata)
//   github:owner/repo[#ref]                          → git clone
//   https://... or git@...[#ref]                     → git clone
async function fetchSkill(source, skillName) {
  validateSkillName(skillName);

  // Strip local: prefix — used by install metadata source_ref
  if (source.startsWith('local:')) source = source.slice('local:'.length);

  const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-governance-'));

  try {
    if (LOCAL_PATH_RE.test(source)) {
      const src = path.resolve(source);
      if (!fs.existsSync(src)) throw new Error(`Path not found: ${source}`);
      const dst = path.join(tmpBase, skillName);
      copyRecursive(src, dst);
      return { tmpPath: dst, tmpBase, source_ref: `local:${src}` };
    }

    // Parse URL forms
    let url = source;
    let ref = null;
    if (source.startsWith('github:')) {
      const [repo, r] = source.slice('github:'.length).split('#');
      url = `https://github.com/${repo}.git`;
      ref = r || null;
    }
    const hashIdx = url.indexOf('#');
    if (hashIdx > 0) {
      ref = url.slice(hashIdx + 1);
      url = url.slice(0, hashIdx);
    }

    const clonePath = path.join(tmpBase, skillName);
    gitClone(url, ref, clonePath);
    const commit = gitRevParse(clonePath);
    fs.rmSync(path.join(clonePath, '.git'), { recursive: true, force: true });
    return { tmpPath: clonePath, tmpBase, source_ref: `${url}${ref ? '#' + ref : ''}@${commit}` };
  } catch (e) {
    // Cleanup temp on failure
    try { fs.rmSync(tmpBase, { recursive: true, force: true }); } catch (_) {}
    throw e;
  }
}

function cleanupTmp(tmpBase) {
  if (!tmpBase) return;
  try { fs.rmSync(tmpBase, { recursive: true, force: true }); } catch (_) {}
}

module.exports = { fetchSkill, cleanupTmp };

const fs = require('fs');
const path = require('path');
const { copyRecursive } = require('./fs-util');
const { homeDir } = require('./paths');

const SNAPSHOT_ROOT = path.join(homeDir(), '.skills-governance', 'snapshots');
const KEEP = 20;

function timestamp() {
  return new Date().toISOString().replace(/[:.]/g, '-').replace('Z', '');
}

function prune(keep = KEEP) {
  if (!fs.existsSync(SNAPSHOT_ROOT)) return;
  const dirs = fs.readdirSync(SNAPSHOT_ROOT, { withFileTypes: true })
    .filter(d => d.isDirectory())
    .map(d => d.name)
    .sort(); // timestamped names sort chronologically
  const excess = dirs.length - keep;
  if (excess <= 0) return;
  for (let i = 0; i < excess; i++) {
    try { fs.rmSync(path.join(SNAPSHOT_ROOT, dirs[i]), { recursive: true, force: true }); } catch (_) {}
  }
}

// Snapshot a set of source paths under a fresh timestamped dir.
// Returns { id, dir }.
function snapshot(paths, manifest = {}) {
  fs.mkdirSync(SNAPSHOT_ROOT, { recursive: true });
  const id = timestamp();
  const dir = path.join(SNAPSHOT_ROOT, id);
  const filesDir = path.join(dir, 'files');
  fs.mkdirSync(filesDir, { recursive: true });
  const captured = [];
  for (const p of paths) {
    if (!fs.existsSync(p)) continue;
    const rel = p
      .replace(/^[A-Za-z]:/, '')
      .replace(/^\/+/, '')
      .replace(/\\/g, '/');
    copyRecursive(p, path.join(filesDir, rel));
    captured.push(p);
  }
  fs.writeFileSync(
    path.join(dir, 'manifest.json'),
    JSON.stringify({ id, ts: new Date().toISOString(), ...manifest, files: captured }, null, 2)
  );
  prune();
  return { id, dir };
}

module.exports = { snapshot, SNAPSHOT_ROOT };

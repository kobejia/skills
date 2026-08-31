const crypto = require('crypto');
const { readDirFilesRecursive } = require('./fs-util');

// Hash a map of { relPath: Buffer|string } to a stable short digest.
// Excludes .skills-governance.json to avoid metadata-only changes marking drift.
function hashFiles(files) {
  const keys = Object.keys(files).filter(k => k !== '.skills-governance.json').sort();
  const h = crypto.createHash('sha256');
  for (const rel of keys) {
    h.update(rel);
    h.update('\0');
    const v = files[rel];
    h.update(Buffer.isBuffer(v) ? v : Buffer.from(String(v)));
    h.update('\0');
  }
  return h.digest('hex').slice(0, 12);
}

function hashDir(dir) {
  return hashFiles(readDirFilesRecursive(dir));
}

module.exports = { hashFiles, hashDir };

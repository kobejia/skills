const fs = require('fs');
const path = require('path');

function copyRecursive(src, dst) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dst, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }
}

function readDirFilesRecursive(root) {
  const files = {};
  if (!fs.existsSync(root)) return files;
  function walk(d, rel) {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const abs = path.join(d, entry.name);
      const rp = rel ? path.posix.join(rel, entry.name) : entry.name;
      if (entry.isDirectory()) walk(abs, rp);
      else files[rp] = fs.readFileSync(abs);
    }
  }
  walk(root, '');
  return files;
}

function writeFilesAtomically(base, name, files) {
  fs.mkdirSync(base, { recursive: true });
  const dst = path.join(base, name);
  const suffix = `${process.pid}-${Date.now()}`;
  const staging = path.join(base, `.${name}.new-${suffix}`);
  const backup = path.join(base, `.${name}.old-${suffix}`);
  let movedOld = false;

  try {
    fs.mkdirSync(staging, { recursive: true });
    for (const [relative, value] of Object.entries(files || {})) {
      if (path.isAbsolute(relative) || relative.split(/[\\/]/).includes('..')) {
        throw new Error(`Refusing suspicious file path in skill '${name}': ${relative}`);
      }
      const file = path.join(staging, relative);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, value);
    }

    if (fs.existsSync(dst)) {
      fs.renameSync(dst, backup);
      movedOld = true;
    }
    try {
      fs.renameSync(staging, dst);
    } catch (error) {
      if (movedOld && !fs.existsSync(dst)) fs.renameSync(backup, dst);
      throw error;
    }
    if (movedOld) {
      try { fs.rmSync(backup, { recursive: true, force: true }); } catch (_) {}
    }
    return { path: dst };
  } catch (error) {
    if (fs.existsSync(staging)) fs.rmSync(staging, { recursive: true, force: true });
    if (movedOld && fs.existsSync(backup) && !fs.existsSync(dst)) fs.renameSync(backup, dst);
    throw error;
  }
}

module.exports = { copyRecursive, readDirFilesRecursive, writeFilesAtomically };

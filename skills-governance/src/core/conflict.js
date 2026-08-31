const fs = require('fs');

function validateConflictFlags(flags) {
  const selected = [flags.overwrite, flags.interactive, flags.policy].filter(Boolean);
  if (selected.length > 1) {
    throw new Error(`--overwrite, --interactive, and --policy are mutually exclusive`);
  }
  if (flags.policy && flags.policy !== 'newest') {
    throw new Error(`Invalid --policy: ${flags.policy}. Use 'newest'.`);
  }
}

function readLineSync() {
  const bytes = [];
  const one = Buffer.alloc(1);
  while (true) {
    let count;
    try { count = fs.readSync(0, one, 0, 1, null); }
    catch (_) { return ''; }
    if (count === 0 || one[0] === 10) break;
    if (one[0] !== 13) bytes.push(one[0]);
  }
  return Buffer.from(bytes).toString('utf8').trim().toLowerCase();
}

function summarizeFiles(sourceFiles, targetFiles) {
  const source = new Set(Object.keys(sourceFiles));
  const target = new Set(Object.keys(targetFiles));
  const added = [...source].filter((name) => !target.has(name)).sort();
  const removed = [...target].filter((name) => !source.has(name)).sort();
  const changed = [...source].filter((name) => {
    if (!target.has(name)) return false;
    return !Buffer.from(sourceFiles[name]).equals(Buffer.from(targetFiles[name]));
  }).sort();
  return { added, removed, changed };
}

function printSummary(summary) {
  const render = (label, values) => {
    process.stdout.write(`${label}: ${values.length ? values.join(', ') : '(none)'}\n`);
  };
  render('  added', summary.added);
  render('  removed', summary.removed);
  render('  changed', summary.changed);
}

function prompt(label, sourceFiles, targetFiles) {
  while (true) {
    process.stdout.write(`conflict ${label} — overwrite? [y/n/d]: `);
    const answer = readLineSync();
    if (answer === 'y' || answer === 'yes') return 'overwrite';
    if (answer === 'n' || answer === 'no' || answer === '') return 'skip';
    if (answer === 'd' || answer === 'diff') {
      printSummary(summarizeFiles(sourceFiles, targetFiles));
      continue;
    }
    process.stdout.write(`Please answer y, n, or d.\n`);
  }
}

function resolveConflict({ flags, label, sourceFiles, targetFiles, sourceMtime, targetMtime }) {
  if (flags.overwrite) return 'overwrite';
  if (flags.interactive) return prompt(label, sourceFiles, targetFiles);
  if (flags.policy === 'newest') {
    return Number(sourceMtime || 0) > Number(targetMtime || 0) ? 'overwrite' : 'skip';
  }
  return 'skip';
}

module.exports = { resolveConflict, summarizeFiles, validateConflictFlags };

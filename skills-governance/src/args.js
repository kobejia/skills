// Simple flag parser: supports --long value, --long=value, --flag, -short.
// Value flags known to expect a value even when the next token starts with '-': --from, --to, --skills, --scope, --target, --tool, --tools, --platform, --format, --policy, -o.
// Everything else is boolean.

const VALUE_FLAGS_LONG = new Set([
  'from', 'to', 'skills', 'scope', 'target', 'tool', 'tools',
  'platform', 'format', 'policy',
]);
const VALUE_FLAGS_SHORT = new Set(['o']);

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      if (eq >= 0) {
        const key = a.slice(2, eq);
        const value = a.slice(eq + 1);
        if (VALUE_FLAGS_LONG.has(key) && value === '') throw new Error(`--${key} requires a value`);
        flags[key] = value;
        continue;
      }
      const key = a.slice(2);
      if (VALUE_FLAGS_LONG.has(key)) {
        const next = argv[i + 1];
        if (next === undefined || next.startsWith('-')) throw new Error(`--${key} requires a value`);
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    } else if (a.startsWith('-') && a.length > 1) {
      const key = a.slice(1);
      if (VALUE_FLAGS_SHORT.has(key)) {
        const next = argv[i + 1];
        if (next === undefined || next.startsWith('-')) throw new Error(`-${key} requires a value`);
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    } else {
      positional.push(a);
    }
  }
  // Alias normalizations
  if (flags.n && !flags['dry-run']) flags['dry-run'] = flags.n;
  return { positional, flags };
}

module.exports = { parseArgs };

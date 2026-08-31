const fs = require('fs');
const { detectCurrent, installed } = require('../adapters');
const sync = require('./sync');
const { log } = require('../core/log');

function readLineSync() {
  const buf = Buffer.alloc(64);
  let len = 0;
  while (len < buf.length) {
    let n;
    try { n = fs.readSync(0, buf, len, 1, null); }
    catch (_) { break; }
    if (n === 0) break;
    if (buf[len] === 10) break; // \n
    len += n;
  }
  return buf.slice(0, len).toString('utf8').trim();
}

async function run(args) {
  if (Object.keys(args.flags).length > 0 || args.positional.length > 0) {
    throw new Error(`sync-all takes no arguments. Use 'sync' for filters.`);
  }
  const src = detectCurrent();
  const others = installed(process.cwd()).filter(t => t.name !== src.name);
  if (others.length === 0) {
    throw new Error(`No other AI tools detected. Nothing to broadcast. Current: ${src.name}`);
  }

  console.log(`Broadcasting from ${src.name} to: ${others.map(t=>t.name).join(', ')}`);
  console.log(`(Conflicts default to skip. Set SKILLS_GOVERNANCE_YES=1 to auto-confirm.)`);

  if (!process.env.SKILLS_GOVERNANCE_YES) {
    process.stdout.write(`Continue? [y/N]: `);
    const line = readLineSync();
    if (line.toLowerCase() !== 'y') {
      console.log(`aborted.`);
      return 2;
    }
  }

  let failed = 0;
  for (const t of others) {
    console.log(`\n--- syncing → ${t.name} ---`);
    try {
      const code = await sync.run({ flags: { target: t.name }, positional: [] });
      if (code !== 0) failed++;
    } catch (e) {
      console.error(`sync → ${t.name} failed: ${e.message}`);
      failed++;
    }
  }
  log({ cmd: 'sync-all', targets: others.map(t=>t.name), failed, result: failed ? 'partial' : 'ok' });
  return failed > 0 ? 1 : 0;
}

module.exports = { run };

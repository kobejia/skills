const { parseArgs } = require('./args');

const commands = {
  analyze:    require('./commands/analyze'),
  list:       require('./commands/list'),
  diff:       require('./commands/diff'),
  install:    require('./commands/install'),
  remove:     require('./commands/remove'),
  pull:       require('./commands/pull'),
  copy:       require('./commands/copy'),
  sync:       require('./commands/sync'),
  'sync-all': require('./commands/sync-all'),
};

const allowedFlags = {
  analyze: new Set(['o', 'tools']),
  list: new Set(['tool', 'scope', 'json']),
  diff: new Set(['tool', 'target', 'scope', 'skills', 'format']),
  install: new Set(['tool', 'skills', 'g', 'a', 'from', 'dry-run', 'n']),
  remove: new Set(['tool', 'skills', 'g', 'a', 'dry-run', 'n', 'force']),
  pull: new Set(['tool', 'scope', 'skills', 'dry-run', 'n']),
  copy: new Set(['tool', 'to', 'from', 'skills', 'dry-run', 'n', 'overwrite', 'interactive', 'policy']),
  sync: new Set(['tool', 'target', 'scope', 'skills', 'dry-run', 'n', 'overwrite', 'interactive', 'policy']),
  'sync-all': new Set(),
};

function printUsage() {
  console.log(`Usage: skills-governance <command> [flags]

Commands:
  analyze     Full HTML report across all tools
  list        List skills in current tool
  diff        Compare two tools
  install     Search and install a skill
  remove      Uninstall a skill
  pull        Update installed skills to upstream latest
  copy        Copy skills from one project to another (same tool)
  sync        Cross-tool point-to-point sync (requires --target)
  sync-all    Broadcast to all other tools (zero-arg)

Docs:       docs/02-commands.md`);
}

async function main(argv) {
  const [cmd] = argv;
  // Handle --help anywhere (before or after a subcommand)
  if (!cmd || argv.includes('--help') || argv.includes('-h')) {
    printUsage();
    return;
  }
  if (!commands[cmd]) {
    console.error(`Unknown command: ${cmd}`);
    printUsage();
    process.exit(1);
  }
  let args;
  try {
    args = parseArgs(argv.slice(1));
    const unknown = Object.keys(args.flags).find((flag) => !allowedFlags[cmd].has(flag));
    if (unknown) throw new Error(`Unknown flag for ${cmd}: --${unknown}`);
    if (args.positional.length) throw new Error(`Unexpected argument for ${cmd}: ${args.positional[0]}`);
  } catch (e) {
    console.error(`Error: ${e.message}`);
    process.exit(1);
  }
  try {
    const code = await commands[cmd].run(args);
    process.exit(code || 0);
  } catch (e) {
    console.error(`Error: ${e.message}`);
    if (process.env.DEBUG) console.error(e.stack);
    process.exit(1);
  }
}

module.exports = { main };

const { resolveTool } = require('../adapters');
const { snapshot } = require('../core/snapshot');
const { parseSkillSelectors } = require('../core/validate');
const { log } = require('../core/log');

function scopesFrom(flags) {
  if (flags.g && flags.a) throw new Error(`-g and -a are mutually exclusive`);
  if (flags.a) return ['global', 'project'];
  if (flags.g) return ['global'];
  return ['project'];
}

async function run(args) {
  const flags = args.flags;
  const names = parseSkillSelectors(flags.skills);
  const scopes = scopesFrom(flags);
  const dryRun = !!flags['dry-run'];
  const force = !!flags.force;
  const tool = resolveTool(flags);

  let removed = 0;
  for (const name of names) {
    for (const scope of scopes) {
      const found = tool.findSkillDir(name, scope, null, { userOnly: true });
      if (!found) {
        const any = tool.findSkillDir(name, scope);
        if (any) {
          // plugin origin: refuse regardless of --force
          throw new Error(`Cannot remove plugin-installed skill '${name}' (${any.origin}). Use /plugin uninstall.`);
        }
        if (force) { console.log(`skip ${name} (${scope}, not found)`); continue; }
        throw new Error(`Skill '${name}' not found in ${scope} (use --force to skip)`);
      }
      if (dryRun) {
        console.log(`[DRY-RUN] remove ${name} from ${tool.name}/${scope} (${found.path})`);
        continue;
      }
      const snap = snapshot([found.path], { cmd: 'remove', skill: name, scope });
      tool.removeSkill(name, scope);
      removed++;
      console.log(`removed ${name} from ${tool.name}/${scope} (snapshot: ${snap.id})`);
      log({ cmd: 'remove', skill: name, scope, snapshot: snap.id, result: 'ok' });
    }
  }
  if (removed > 0 && !dryRun) console.log(`Done. Removed: ${removed}.`);
  return 0;
}

module.exports = { run };

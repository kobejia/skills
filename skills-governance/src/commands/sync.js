const { resolveTool, get } = require('../adapters');
const { hashFiles } = require('../core/hash');
const { readDirFilesRecursive } = require('../core/fs-util');
const { snapshot } = require('../core/snapshot');
const { parseSkillsFilter } = require('../core/validate');
const { log } = require('../core/log');
const { isPluginSkill } = require('../core/origin');
const fs = require('fs');
const { resolveConflict, validateConflictFlags } = require('../core/conflict');

function scopesOf(flags) {
  if (!flags.scope) return ['global', 'project'];
  if (flags.scope !== 'global' && flags.scope !== 'project') {
    throw new Error(`Invalid --scope: ${flags.scope}. Use 'global' or 'project'.`);
  }
  return [flags.scope];
}

async function run(args) {
  const flags = args.flags;
  if (!flags.target) throw new Error(`--target is required`);
  validateConflictFlags(flags);
  const src = resolveTool(flags);
  const dst = get(flags.target);
  if (src.name === dst.name) throw new Error(`--target cannot equal source tool (${src.name})`);
  if (!dst.detect().installed) throw new Error(`Target tool '${dst.name}' is not installed`);

  const scopes = scopesOf(flags);
  const dryRun = !!flags['dry-run'];
  const filter = parseSkillsFilter(flags.skills);

  let wrote = 0, skipped = 0, conflicts = 0, failed = 0;
  for (const scope of scopes) {
    const srcSkills = src.listSkills(scope);
    for (const s of srcSkills) {
      if (filter && !filter.includes(s.name)) continue;
      if (isPluginSkill(s)) continue;

      const srcFiles = readDirFilesRecursive(s.path);
      const srcHash = hashFiles(srcFiles);

      const existing = dst.findSkillDir(s.name, scope);
      if (existing) {
        const dstFiles = readDirFilesRecursive(existing.path);
        if (hashFiles(dstFiles) === srcHash) { skipped++; continue; }
        const action = resolveConflict({
          flags,
          label: `${dst.name}/${scope}/${s.name}`,
          sourceFiles: srcFiles,
          targetFiles: dstFiles,
          sourceMtime: s.mtime,
          targetMtime: fs.statSync(existing.path).mtimeMs,
        });
        if (action === 'skip') {
          console.log(`skip ${scope}/${s.name}: target conflict on ${dst.name}`);
          conflicts++;
          continue;
        }
        if (dryRun) {
          console.log(`[DRY-RUN] overwrite ${dst.name}/${scope}/${s.name}`);
          wrote++;
          continue;
        }
        snapshot([existing.path], { cmd: 'sync', target: dst.name, skill: s.name });
      }
      if (dryRun) {
        console.log(`[DRY-RUN] write ${dst.name}/${scope}/${s.name}`);
        wrote++;
        continue;
      }
      try {
        dst.writeSkill(s.name, scope, { name: s.name, files: srcFiles });
        wrote++;
      } catch (e) {
        console.log(`error ${dst.name}/${scope}/${s.name}: ${e.message}`);
        failed++;
      }
    }
  }
  console.log(`Done. Wrote: ${wrote}, no-op: ${skipped}, conflicts: ${conflicts}, Failed: ${failed}.`);
  if (!dryRun) {
    log({ cmd: 'sync', target: dst.name, wrote, skipped, conflicts, failed, result: failed ? 'partial' : 'ok' });
  }
  return failed ? 1 : 0;
}

module.exports = { run };

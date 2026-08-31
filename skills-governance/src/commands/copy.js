const fs = require('fs');
const path = require('path');
const { resolveTool } = require('../adapters');
const { hashFiles } = require('../core/hash');
const { readDirFilesRecursive } = require('../core/fs-util');
const { snapshot } = require('../core/snapshot');
const { parseSkillsFilter } = require('../core/validate');
const { log } = require('../core/log');
const { isPluginSkill } = require('../core/origin');
const { resolveConflict, validateConflictFlags } = require('../core/conflict');

async function run(args) {
  const flags = args.flags;
  if (!flags.to) throw new Error(`--to is required`);
  validateConflictFlags(flags);
  const from = flags.from ? path.resolve(flags.from) : process.cwd();
  const to = path.resolve(flags.to);
  if (from === to) throw new Error(`--from and --to point to the same project`);
  if (!fs.existsSync(to)) throw new Error(`--to path not found: ${flags.to}`);
  if (!fs.statSync(to).isDirectory()) throw new Error(`--to must be a directory: ${flags.to}`);

  const tool = resolveTool(flags, from);
  const dryRun = !!flags['dry-run'];
  const filter = parseSkillsFilter(flags.skills);

  const srcProjectDir = tool.projectDir(from);
  if (!srcProjectDir) {
    throw new Error(`Source project has no ${tool.name} project dir (${from}). Nothing to copy.`);
  }
  const srcSkills = tool.listSkills('project', from);

  let wrote = 0, skipped = 0, conflicts = 0, failed = 0;
  for (const s of srcSkills) {
    if (filter && !filter.includes(s.name)) continue;
    if (isPluginSkill(s)) continue;

    const srcFiles = readDirFilesRecursive(s.path);
    const srcHash = hashFiles(srcFiles);
    const existing = tool.findSkillDir(s.name, 'project', to);

    if (existing) {
      const dstFiles = readDirFilesRecursive(existing.path);
      if (hashFiles(dstFiles) === srcHash) { skipped++; continue; }
      const action = resolveConflict({
        flags,
        label: s.name,
        sourceFiles: srcFiles,
        targetFiles: dstFiles,
        sourceMtime: s.mtime,
        targetMtime: fs.statSync(existing.path).mtimeMs,
      });
      if (action === 'skip') {
        console.log(`skip ${s.name}: target conflict`);
        conflicts++;
        continue;
      }
      if (dryRun) {
        console.log(`[DRY-RUN] overwrite ${existing.path}`);
        wrote++;
        continue;
      }
      snapshot([existing.path], { cmd: 'copy', skill: s.name, to: existing.path });
    }
    if (dryRun) {
      console.log(`[DRY-RUN] copy ${s.name} → ${to} (project)`);
      wrote++;
      continue;
    }
    try {
      tool.writeSkill(s.name, 'project', { name: s.name, files: srcFiles }, to);
      wrote++;
    } catch (e) {
      console.log(`error copying ${s.name}: ${e.message}`);
      failed++;
    }
  }
  console.log(`Done. Wrote: ${wrote}, no-op: ${skipped}, conflicts: ${conflicts}, Failed: ${failed}.`);
  if (!dryRun) {
    log({ cmd: 'copy', from, to, wrote, skipped, conflicts, failed, result: failed ? 'partial' : 'ok' });
  }
  return failed ? 1 : 0;
}

module.exports = { run };

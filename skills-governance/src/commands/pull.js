const fs = require('fs');
const path = require('path');
const { resolveTool } = require('../adapters');
const { fetchSkill, cleanupTmp } = require('../core/fetch-skill');
const { snapshot } = require('../core/snapshot');
const { readDirFilesRecursive } = require('../core/fs-util');
const { hashFiles } = require('../core/hash');
const { parseSkillsFilter } = require('../core/validate');
const { log } = require('../core/log');
const { isPluginSkill } = require('../core/origin');

function scopesOf(flags) {
  if (!flags.scope) return ['global', 'project'];
  if (flags.scope !== 'global' && flags.scope !== 'project') {
    throw new Error(`Invalid --scope: ${flags.scope}. Use 'global' or 'project'.`);
  }
  return [flags.scope];
}

async function run(args) {
  const flags = args.flags;
  const scopes = scopesOf(flags);
  const dryRun = !!flags['dry-run'];
  const filter = parseSkillsFilter(flags.skills);
  const tool = resolveTool(flags);

  let updated = 0, skipped = 0, warned = 0;
  for (const scope of scopes) {
    const skills = tool.listSkills(scope);
    for (const s of skills) {
      if (filter && !filter.includes(s.name)) continue;
      if (isPluginSkill(s)) continue;

      const metaPath = path.join(s.path, '.skills-governance.json');
      if (!fs.existsSync(metaPath)) {
        console.log(`warn ${scope}/${s.name}: no source metadata (skipped)`);
        warned++;
        continue;
      }
      let meta;
      try { meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')); }
      catch (e) { console.log(`warn ${scope}/${s.name}: invalid metadata (${e.message})`); warned++; continue; }
      if (!meta.source) { console.log(`warn ${scope}/${s.name}: metadata missing 'source'`); warned++; continue; }

      // Strip trailing @commit for re-fetch. Preserves local: and github: prefixes.
      const url = meta.source.replace(/@[a-f0-9]{6,}$/i, '');

      let src = null;
      try {
        try { src = await fetchSkill(url, s.name); }
        catch (e) { console.log(`warn ${scope}/${s.name}: fetch failed (${e.message})`); warned++; continue; }

        const newFiles = readDirFilesRecursive(src.tmpPath);
        const curFiles = readDirFilesRecursive(s.path);
        const newHash = hashFiles(newFiles);
        const curHash = hashFiles(curFiles);
        if (newHash === curHash) { skipped++; continue; }

        if (dryRun) {
          console.log(`[DRY-RUN] pull ${scope}/${s.name}: ${curHash} → ${newHash}`);
          continue;
        }

        const snap = snapshot([s.path], { cmd: 'pull', skill: s.name, scope });
        // Filter out any metadata file from the source to preserve ours
        const filesToWrite = {};
        for (const [rel, buf] of Object.entries(newFiles)) {
          if (rel === '.skills-governance.json') continue;
          filesToWrite[rel] = buf;
        }
        // Refresh metadata in the same atomic directory write as the skill content.
        const updatedMetadata = JSON.stringify({
          ...meta,
          updated_at: new Date().toISOString(),
          source: src.source_ref,
        }, null, 2);
        filesToWrite['.skills-governance.json'] = Buffer.from(updatedMetadata);
        tool.writeSkill(s.name, scope, { name: s.name, files: filesToWrite });

        updated++;
        console.log(`updated ${scope}/${s.name} (snapshot: ${snap.id})`);
        log({ cmd: 'pull', skill: s.name, scope, snapshot: snap.id, result: 'ok' });
      } finally {
        if (src) cleanupTmp(src.tmpBase);
      }
    }
  }
  console.log(`Done. Updated: ${updated}, no-op: ${skipped}, warnings: ${warned}.`);
  return 0;
}

module.exports = { run };

const { resolveTool } = require('../adapters');
const { readDirFilesRecursive } = require('../core/fs-util');
const { hashFiles } = require('../core/hash');
const { fetchSkill, cleanupTmp } = require('../core/fetch-skill');
const { searchGithubTopic } = require('../core/search');
const { parseSkillsList } = require('../core/validate');
const { log } = require('../core/log');

function scopesFrom(flags) {
  if (flags.g && flags.a) throw new Error(`-g and -a are mutually exclusive`);
  if (flags.a) return ['global', 'project'];
  if (flags.g) return ['global'];
  return ['project'];
}

async function run(args) {
  const flags = args.flags;
  const names = parseSkillsList(flags.skills);
  const scopes = scopesFrom(flags);
  const dryRun = !!flags['dry-run'];
  const tool = resolveTool(flags);

  for (const name of names) {
    let src = null;
    try {
      if (flags.from) {
        src = await fetchSkill(flags.from, name);
      } else {
        let hit;
        try { hit = await searchGithubTopic(name); }
        catch (e) { throw new Error(`GitHub search failed: ${e.message}. Use --from to specify a source.`); }
        if (!hit) throw new Error(`Skill '${name}' not found on GitHub topic:claude-skill. Use --from to specify a source.`);
        src = await fetchSkill(`github:${hit.full_name}`, name);
      }
      const files = readDirFilesRecursive(src.tmpPath);
      if (!Object.prototype.hasOwnProperty.call(files, 'SKILL.md')) {
        throw new Error(`Skill '${name}' source must contain SKILL.md at its root`);
      }

      for (const scope of scopes) {
        const existing = tool.findSkillDir(name, scope);
        if (existing) {
          const existingHash = hashFiles(readDirFilesRecursive(existing.path));
          const sourceHash = hashFiles(files);
          if (existingHash === sourceHash) {
            console.log(`no-op ${name} → ${tool.name}/${scope} (already installed with identical content)`);
            continue;
          }
          const msg = `Skill '${name}' already installed in ${scope} at ${existing.path}. Use 'remove' or 'pull'.`;
          if (dryRun) {
            console.log(`[DRY-RUN] would fail: ${msg}`);
            continue;
          }
          throw new Error(msg);
        }
        if (dryRun) {
          console.log(`[DRY-RUN] install ${name} → ${tool.name}/${scope} (from: ${src.source_ref}, ${Object.keys(files).length} files)`);
          continue;
        }
        const metadata = JSON.stringify({
          installed_at: new Date().toISOString(),
          source: src.source_ref,
          installed_by: `skills-governance install --skills ${name}`,
        }, null, 2);
        const result = tool.writeSkill(name, scope, {
          name,
          files: { ...files, '.skills-governance.json': Buffer.from(metadata) },
        });
        console.log(`installed ${name} → ${tool.name}/${scope} (${result.path})`);
        log({ cmd: 'install', skill: name, scope, source: src.source_ref, result: 'ok' });
      }
    } finally {
      if (src) cleanupTmp(src.tmpBase);
    }
  }
  return 0;
}

module.exports = { run };

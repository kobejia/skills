const { resolveTool } = require('../adapters');

function scopesOf(flags) {
  if (!flags.scope) return ['global', 'project'];
  if (flags.scope !== 'global' && flags.scope !== 'project') {
    throw new Error(`Invalid --scope: ${flags.scope}. Use 'global' or 'project'.`);
  }
  return [flags.scope];
}

function renderTree(skills, toolName) {
  const byScope = { global: [], project: [] };
  for (const s of skills) byScope[s.scope].push(s);

  const globalNames = new Set(byScope.global.map(s => s.name));

  let out = `${toolName}\n`;
  for (const scope of ['global', 'project']) {
    if (byScope[scope].length === 0) continue;
    out += `  ${scope}\n`;
    const names = [...new Set(byScope[scope].map(s => s.name))].sort();
    for (let i = 0; i < names.length; i++) {
      const isLast = i === names.length - 1;
      const branch = isLast ? '└──' : '├──';
      let line = `    ${branch} ${names[i]}`;
      if (scope === 'project' && globalNames.has(names[i])) {
        line += `           ← shadows global/${names[i]}`;
      }
      out += line + '\n';
    }
  }
  return out;
}

async function run(args) {
  const tool = resolveTool(args.flags);
  const scopes = scopesOf(args.flags);
  const all = [];
  for (const s of scopes) {
    try { all.push(...tool.listSkills(s)); }
    catch (e) { throw new Error(`${tool.name} adapter: ${e.message}`); }
  }

  if (args.flags.json) {
    const projByName = new Map();
    for (const s of all) if (s.scope === 'project') projByName.set(s.name, s);
    const out = all.map(s => ({
      tool: s.tool,
      scope: s.scope,
      name: s.name,
      description: s.description,
      path: s.path,
      source_ref: s.source_ref,
      shadowed_by: s.scope === 'global' && projByName.has(s.name) ? projByName.get(s.name).path : null,
    }));
    console.log(JSON.stringify(out, null, 2));
    return 0;
  }

  process.stdout.write(renderTree(all, tool.name));
  return 0;
}

module.exports = { run };

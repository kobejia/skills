const { get, detectCurrent } = require('../adapters');
const { hashFiles } = require('../core/hash');
const { readDirFilesRecursive } = require('../core/fs-util');
const { parseSkillsFilter } = require('../core/validate');

function scopesOf(flags) {
  if (!flags.scope) return ['global', 'project'];
  if (flags.scope !== 'global' && flags.scope !== 'project') {
    throw new Error(`Invalid --scope: ${flags.scope}. Use 'global' or 'project'.`);
  }
  return [flags.scope];
}

function collect(tool, scopes, filter) {
  const out = [];
  for (const scope of scopes) {
    for (const s of tool.listSkills(scope)) {
      if (filter && !filter.includes(s.name)) continue;
      const hash = hashFiles(readDirFilesRecursive(s.path));
      out.push({ scope: s.scope, name: s.name, hash, path: s.path });
    }
  }
  return out;
}

async function run(args) {
  const flags = args.flags;
  if (!flags.target) throw new Error(`--target is required`);
  const a = flags.tool ? get(flags.tool) : detectCurrent();
  const b = get(flags.target);
  if (a.name === b.name) throw new Error(`--target cannot equal source tool (${a.name})`);
  if (!a.detect(process.cwd()).installed) throw new Error(`Source tool '${a.name}' is not installed`);
  if (!b.detect(process.cwd()).installed) throw new Error(`Target tool '${b.name}' is not installed`);
  const scopes = scopesOf(flags);
  const filter = parseSkillsFilter(flags.skills);
  const aList = collect(a, scopes, filter);
  const bList = collect(b, scopes, filter);
  const key = s => `${s.scope}|${s.name}`;
  const aMap = new Map(aList.map(s => [key(s), s]));
  const bMap = new Map(bList.map(s => [key(s), s]));
  const only_in_a = [], only_in_b = [], same = [], drift = [];
  for (const [k, sa] of aMap) {
    const sb = bMap.get(k);
    if (!sb) only_in_a.push({ scope: sa.scope, name: sa.name });
    else if (sa.hash === sb.hash) same.push({ scope: sa.scope, name: sa.name });
    else drift.push({ scope: sa.scope, name: sa.name, a_hash: sa.hash, b_hash: sb.hash });
  }
  for (const [k, sb] of bMap) if (!aMap.has(k)) only_in_b.push({ scope: sb.scope, name: sb.name });

  const data = { a: a.name, b: b.name, only_in_a, only_in_b, same, drift };
  const fmt = flags.format || 'text';
  if (fmt === 'json') {
    console.log(JSON.stringify(data, null, 2));
  } else if (fmt === 'markdown') {
    console.log(renderMarkdown(data));
  } else if (fmt === 'text') {
    console.log(renderText(data));
  } else {
    throw new Error(`Invalid --format: ${fmt}. Use text | json | markdown.`);
  }
  return 0;
}

function renderText(d) {
  let out = `Diff: ${d.a} vs ${d.b}\n`;
  out += `\nonly in ${d.a} (${d.only_in_a.length}):\n`;
  for (const s of d.only_in_a) out += `  - ${s.scope}/${s.name}\n`;
  out += `\nonly in ${d.b} (${d.only_in_b.length}):\n`;
  for (const s of d.only_in_b) out += `  - ${s.scope}/${s.name}\n`;
  out += `\ndrift (${d.drift.length}):\n`;
  for (const dr of d.drift) out += `  - ${dr.scope}/${dr.name}  ${dr.a_hash || '?'} vs ${dr.b_hash || '?'}\n`;
  out += `\nsame: ${d.same.length}`;
  return out;
}

function renderMarkdown(d) {
  let out = `# Diff: \`${d.a}\` vs \`${d.b}\`\n\n`;
  out += `## Only in ${d.a} (${d.only_in_a.length})\n\n`;
  for (const s of d.only_in_a) out += `- \`${s.scope}/${s.name}\`\n`;
  out += `\n## Only in ${d.b} (${d.only_in_b.length})\n\n`;
  for (const s of d.only_in_b) out += `- \`${s.scope}/${s.name}\`\n`;
  out += `\n## Drift (${d.drift.length})\n\n`;
  if (d.drift.length) {
    out += `| scope | name | ${d.a} hash | ${d.b} hash |\n|---|---|---|---|\n`;
    for (const dr of d.drift) out += `| ${dr.scope} | ${dr.name} | \`${dr.a_hash || '?'}\` | \`${dr.b_hash || '?'}\` |\n`;
  }
  out += `\n## Same (${d.same.length})\n`;
  return out;
}

module.exports = { run };

const fs = require('fs');
const path = require('path');
const { installed, get, ALL } = require('../adapters');
const { renderHtml } = require('../report/html');
const { hashFiles } = require('../core/hash');
const { readDirFilesRecursive } = require('../core/fs-util');
const { log } = require('../core/log');

function timestamp() {
  return new Date().toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-');
}

function collect(tools) {
  const skills = [];
  for (const t of tools) {
    for (const scope of ['global', 'project']) {
      try {
        for (const s of t.listSkills(scope)) {
          const files = readDirFilesRecursive(s.path);
          const size = Object.values(files).reduce((total, value) => total + value.length, 0);
          skills.push({
            ...s,
            hash: hashFiles(files),
            file_count: Object.keys(files).length,
            size,
          });
        }
      } catch (error) {
        throw new Error(`${t.name}/${scope}: ${error.message}`);
      }
    }
  }
  return skills;
}

function analyze(skills) {
  const shadowed = [];
  const byTSN = new Map();
  for (const s of skills) byTSN.set(`${s.tool}|${s.scope}|${s.name}`, s);
  for (const s of skills) {
    if (s.scope === 'project') {
      const g = byTSN.get(`${s.tool}|global|${s.name}`);
      if (g) shadowed.push({ tool: s.tool, name: s.name, project: s.path, global: g.path });
    }
  }
  const byName = new Map();
  for (const s of skills) {
    if (!byName.has(s.name)) byName.set(s.name, []);
    byName.get(s.name).push(s);
  }
  const drift = [];
  for (const [name, group] of byName) {
    if (group.length < 2) continue;
    const hashes = new Set(group.map(g => g.hash).filter(Boolean));
    if (hashes.size > 1) {
      drift.push({
        name,
        entries: group.map(g => ({ tool: g.tool, scope: g.scope, hash: g.hash, path: g.path })),
      });
    }
  }
  const cutoff = Date.now() - 180 * 86400 * 1000;
  const orphans = [];
  for (const skill of skills) {
    const reasons = [];
    if ((skill.mtime || Date.now()) < cutoff) reasons.push('older than 180 days');
    if (!skill.description) reasons.push('missing description');
    if (reasons.length) orphans.push({ ...skill, reasons });
  }
  const matrix = {};
  for (const s of skills) {
    if (!matrix[s.tool]) matrix[s.tool] = { global: 0, project: 0 };
    matrix[s.tool][s.scope]++;
  }
  return { matrix, shadowed, drift, orphans };
}

async function run(args) {
  const flags = args.flags;
  let tools = installed(process.cwd());
  if (flags.tools) {
    const wanted = flags.tools.split(',').map(x => x.trim());
    const missing = wanted.filter(w => !tools.find(t => t.name === w));
    if (missing.length) {
      const unknown = missing.filter(m => !ALL.find(a => a.name === m));
      if (unknown.length) throw new Error(`Unknown tool(s): ${unknown.join(', ')}. Known: ${ALL.map(a=>a.name).join(', ')}`);
      throw new Error(`Tool(s) not installed: ${missing.join(', ')}`);
    }
    tools = tools.filter(t => wanted.includes(t.name));
  }
  if (tools.length === 0) {
    throw new Error(`No AI tools detected. Known adapters: ${ALL.map(a=>a.name).join(', ')}`);
  }

  const skills = collect(tools);
  const analyzed = analyze(skills);
  const out = flags.o || `./skills-analyze-${timestamp()}.html`;
  const html = renderHtml({ tools: tools.map(t=>t.name), skills, ...analyzed });
  fs.writeFileSync(out, html);
  console.log(`Report written: ${path.resolve(out)}`);
  console.log(`  ${skills.length} skills · ${analyzed.shadowed.length} shadowed · ${analyzed.drift.length} drift · ${analyzed.orphans.length} orphans`);
  log({ cmd: 'analyze', tools: tools.map(t=>t.name), skills: skills.length, output: out, result: 'ok' });
  return 0;
}

module.exports = { run };

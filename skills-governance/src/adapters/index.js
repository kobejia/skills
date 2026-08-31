const cc = require('./claude-code');
const cursor = require('./cursor');

const ALL = [cc, cursor];

function names() {
  return ALL.map(a => a.name);
}

function get(name) {
  const a = ALL.find(x => x.name === name);
  if (!a) throw new Error(`Unknown tool: ${name}. Known: ${names().join(', ')}`);
  return a;
}

function installed(cwd) {
  return ALL.filter(a => a.detect(cwd).installed);
}

function detectCurrent(cwd) {
  cwd = cwd || process.cwd();
  const env = process.env.SKILLS_GOVERNANCE_TOOL;
  if (env) return get(env);
  const projMatch = ALL.filter(a => a.projectDir && a.projectDir(cwd));
  if (projMatch.length === 1) return projMatch[0];
  if (projMatch.length > 1) {
    throw new Error(`Multiple tools detected in cwd (${projMatch.map(a=>a.name).join(', ')}). Use --tool to disambiguate.`);
  }
  const inst = installed(cwd);
  if (inst.length === 1) return inst[0];
  if (inst.length === 0) throw new Error(`No AI tools detected. Known adapters: ${names().join(', ')}. Set SKILLS_GOVERNANCE_TOOL or use --tool.`);
  throw new Error(`Multiple tools detected (${inst.map(a=>a.name).join(', ')}). Use --tool to specify.`);
}

function resolveTool(flags = {}, cwd) {
  const tool = flags.tool ? get(flags.tool) : detectCurrent(cwd);
  if (!tool.detect(cwd || process.cwd()).installed) {
    throw new Error(`Tool '${tool.name}' is not installed`);
  }
  return tool;
}

module.exports = { ALL, names, get, installed, detectCurrent, resolveTool };

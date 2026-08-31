const fs = require('fs');
const path = require('path');
const { homeDir } = require('./paths');

const LOG_PATH = path.join(homeDir(), '.skills-governance', 'log.jsonl');

function log(entry) {
  try {
    fs.mkdirSync(path.dirname(LOG_PATH), { recursive: true });
    const line = JSON.stringify({ ts: new Date().toISOString(), ...entry });
    fs.appendFileSync(LOG_PATH, line + '\n');
  } catch (_) {
    // logging is best-effort
  }
}

module.exports = { log, LOG_PATH };

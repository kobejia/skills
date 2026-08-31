const os = require('os');
const path = require('path');

function homeDir() {
  return path.resolve(process.env.SKILLS_GOVERNANCE_HOME || os.homedir());
}

module.exports = { homeDir };

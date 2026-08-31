const https = require('https');

function fetchJson(url, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, { method: 'GET', headers: { 'User-Agent': 'skills-governance', Accept: 'application/vnd.github+json', ...headers } }, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        if (res.statusCode >= 400) return reject(new Error(`HTTP ${res.statusCode}: ${body.slice(0, 200)}`));
        try { resolve(JSON.parse(body)); } catch (e) { reject(e); }
      });
    });
    req.on('error', reject);
    req.end();
  });
}

// Search GitHub for a repo tagged with `topic` whose name equals skillName.
// Returns { full_name, clone_url, default_branch, description } or null.
async function searchGithubTopic(skillName, topic = 'claude-skill') {
  const q = encodeURIComponent(`topic:${topic} ${skillName} in:name`);
  const url = `https://api.github.com/search/repositories?q=${q}&per_page=10`;
  const headers = {};
  if (process.env.GITHUB_TOKEN) headers.Authorization = `token ${process.env.GITHUB_TOKEN}`;
  const data = await fetchJson(url, headers);
  const items = data.items || [];
  const exact = items.find(r => r.name === skillName);
  if (!exact) return null;
  return {
    full_name: exact.full_name,
    clone_url: exact.clone_url,
    default_branch: exact.default_branch,
    description: exact.description,
  };
}

module.exports = { searchGithubTopic, fetchJson };

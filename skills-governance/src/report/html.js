function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function idPart(value) {
  return String(value).replace(/[^a-zA-Z0-9_-]/g, '-');
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function renderMatrix(matrix, tools) {
  let html = '<table><thead><tr><th>Tool</th><th>global</th><th>project</th><th>total</th></tr></thead><tbody>';
  for (const t of tools) {
    const m = matrix[t] || { global: 0, project: 0 };
    const cell = (scope) => `<a href="#inventory-${idPart(t)}-${scope}">${m[scope]}</a>`;
    html += `<tr><td>${esc(t)}</td><td>${cell('global')}</td><td>${cell('project')}</td><td>${m.global + m.project}</td></tr>`;
  }
  html += '</tbody></table>';
  return html;
}

function renderInventory(skills, tools) {
  let html = '<div class="inventory-controls"><label for="inventory-search">Filter inventory</label><input id="inventory-search" type="search" placeholder="skill, description, source, path"></div>';
  for (const tool of tools) {
    for (const scope of ['global', 'project']) {
      const group = skills
        .filter((skill) => skill.tool === tool && skill.scope === scope)
        .sort((a, b) => a.name.localeCompare(b.name));
      html += `<section id="inventory-${idPart(tool)}-${scope}"><h3>${esc(tool)} · ${scope} (${group.length})</h3>`;
      if (!group.length) {
        html += '<p class="empty">No skills.</p></section>';
        continue;
      }
      html += '<div class="table-wrap"><table class="inventory"><thead><tr><th>Skill</th><th>Description</th><th>Origin</th><th>Files</th><th>Size</th><th>Source</th><th>Modified</th><th>Path</th></tr></thead><tbody>';
      for (const skill of group) {
        const modified = skill.mtime ? new Date(skill.mtime).toISOString() : '';
        const search = [skill.name, skill.description, skill.source_ref, skill.path].filter(Boolean).join(' ').toLowerCase();
        html += `<tr class="inventory-row" data-tool="${esc(tool)}" data-scope="${scope}" data-search="${esc(search)}">`;
        html += `<td><b>${esc(skill.name)}</b></td><td>${esc(skill.description || '')}</td><td>${esc(skill.internalOrigin || '')}</td>`;
        html += `<td>${skill.file_count}</td><td>${formatBytes(skill.size || 0)}</td><td><code>${esc(skill.source_ref || '')}</code></td>`;
        html += `<td>${esc(modified)}</td><td class="path">${esc(skill.path)}</td></tr>`;
      }
      html += '</tbody></table></div></section>';
    }
  }
  return html;
}

function renderShadowed(shadowed) {
  if (!shadowed.length) return '<p class="empty">无 shadowing。</p>';
  let html = '<ul>';
  for (const s of shadowed) {
    html += `<li><b>[${esc(s.tool)}]</b> ${esc(s.name)} — project 屏蔽 global<br>`;
    html += `<span class="path">global: ${esc(s.global)}</span><br>`;
    html += `<span class="path">project: ${esc(s.project)}</span></li>`;
  }
  html += '</ul>';
  return html;
}

function renderDrift(drift) {
  if (!drift.length) return '<p class="empty">无 drift。</p>';
  let html = '';
  for (const d of drift) {
    html += `<div class="drift"><b>skill: ${esc(d.name)}</b><ul>`;
    for (const e of d.entries) {
      html += `<li>${esc(e.tool)} · ${esc(e.scope)} — hash <code>${esc(e.hash || '(unknown)')}</code></li>`;
    }
    html += '</ul></div>';
  }
  return html;
}

function renderOrphans(orphans) {
  if (!orphans.length) return '<p class="empty">无 orphan 候选。</p>';
  let html = '<ul>';
  for (const o of orphans) {
    const age = o.mtime ? Math.round((Date.now() - o.mtime) / 86400000) : '?';
    html += `<li>${esc(o.tool)} · ${esc(o.scope)} · <b>${esc(o.name)}</b> <span class="meta">(${age} days; ${esc(o.reasons.join(', '))})</span></li>`;
  }
  html += '</ul>';
  return html;
}

function renderHtml({ tools, skills, matrix, shadowed, drift, orphans }) {
  return `<!DOCTYPE html>
<html lang="zh-CN"><head>
<meta charset="utf-8">
<title>Skills Governance · Analyze</title>
<style>
body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, sans-serif; max-width: 1280px; margin: 40px auto; padding: 0 20px; color: #222; }
h1 { border-bottom: 2px solid #333; padding-bottom: 8px; margin-bottom: 4px; }
h2 { margin-top: 40px; border-left: 4px solid #666; padding-left: 10px; }
table { border-collapse: collapse; margin: 12px 0; width: 100%; }
th, td { border: 1px solid #ccc; padding: 6px 12px; text-align: left; }
th { background: #f5f5f5; }
ul { line-height: 1.7; padding-left: 22px; }
code { background: #f4f4f4; padding: 1px 5px; border-radius: 3px; font-size: 0.9em; }
.meta { color: #888; font-size: 0.9em; }
.path { color: #666; font-size: 0.85em; font-family: monospace; }
.empty { color: #999; font-style: italic; }
.drift { border-left: 3px solid #d97706; padding-left: 10px; margin: 12px 0; }
.inventory-controls { display: flex; gap: 12px; align-items: center; margin: 16px 0; }
.inventory-controls input { min-width: 320px; padding: 7px 9px; }
.table-wrap { overflow-x: auto; }
.inventory { font-size: 0.86rem; }
.inventory .path { min-width: 260px; overflow-wrap: anywhere; }
.inventory td:nth-child(2) { min-width: 220px; }
.inventory-row[hidden] { display: none; }
</style>
</head><body>
<h1>Skills Governance · Analyze</h1>
<p class="meta">Generated ${esc(new Date().toISOString())} · Tools: ${tools.map(esc).join(', ')} · Total skills: ${skills.length}</p>

<h2>Matrix</h2>
${renderMatrix(matrix, tools)}

<h2>Inventory (${skills.length})</h2>
${renderInventory(skills, tools)}

<h2>Shadowed (${shadowed.length})</h2>
${renderShadowed(shadowed)}

<h2>Drift (${drift.length})</h2>
${renderDrift(drift)}

<h2>Orphans (${orphans.length})</h2>
${renderOrphans(orphans)}
<script>
const search = document.getElementById('inventory-search');
search.addEventListener('input', () => {
  const query = search.value.trim().toLowerCase();
  for (const row of document.querySelectorAll('.inventory-row')) {
    row.hidden = query && !row.dataset.search.includes(query);
  }
});
</script>
</body></html>`;
}

module.exports = { renderHtml };

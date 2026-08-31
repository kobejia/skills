// Skill name validation: no path traversal, no shell hostility.
// Allowed: [a-zA-Z0-9._-]  — matches typical npm-package-name shape.
// Excludes: '.' and '..' explicitly (would collapse to parent dirs).
const SKILL_NAME = /^[a-zA-Z0-9._-]+$/;
const SKILL_SELECTOR = /^[a-zA-Z0-9._-]+(?::[a-zA-Z0-9._-]+)?$/;

function validateSkillName(name) {
  if (typeof name !== 'string' || name.length === 0) {
    throw new Error(`Invalid skill name: (empty)`);
  }
  if (name === '.' || name === '..') {
    throw new Error(`Invalid skill name: '${name}'`);
  }
  if (!SKILL_NAME.test(name)) {
    throw new Error(`Invalid skill name '${name}': only letters, digits, '.', '_', '-' allowed`);
  }
  return name;
}

function validateSkillSelector(name) {
  if (typeof name !== 'string' || name.length === 0 || !SKILL_SELECTOR.test(name)) {
    throw new Error(`Invalid skill selector '${name || ''}'`);
  }
  for (const part of name.split(':')) validateSkillName(part);
  return name;
}

// Parse a required --skills CSV value. Validates each name.
function parseSkillsList(csv) {
  if (typeof csv !== 'string' || csv.trim() === '') {
    throw new Error(`--skills is required and must be non-empty`);
  }
  const names = csv.split(',').map(s => s.trim()).filter(Boolean);
  if (names.length === 0) {
    throw new Error(`--skills is empty after parsing`);
  }
  names.forEach(validateSkillName);
  return names;
}

// Parse an optional --skills filter. Returns null if flag absent, else validated array.
function parseSkillsFilter(csv) {
  if (csv === undefined || csv === null || csv === '' || csv === true) return null;
  const names = csv.split(',').map(s => s.trim()).filter(Boolean);
  if (names.length === 0) throw new Error(`--skills value is empty`);
  names.forEach(validateSkillSelector);
  return names;
}

function parseSkillSelectors(csv) {
  if (typeof csv !== 'string' || csv.trim() === '') {
    throw new Error(`--skills is required and must be non-empty`);
  }
  const names = csv.split(',').map(s => s.trim()).filter(Boolean);
  if (names.length === 0) throw new Error(`--skills is empty after parsing`);
  names.forEach(validateSkillSelector);
  return names;
}

module.exports = {
  validateSkillName,
  validateSkillSelector,
  parseSkillsList,
  parseSkillsFilter,
  parseSkillSelectors,
};

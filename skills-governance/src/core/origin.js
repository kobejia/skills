function isPluginSkill(skill) {
  return typeof skill.internalOrigin === 'string' && skill.internalOrigin.startsWith('plugin:');
}

module.exports = { isPluginSkill };

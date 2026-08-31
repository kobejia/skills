// ToolAdapter interface (documentation).
// Each adapter exports a plain object with these methods:
//
//   name: string
//   detect(): { installed: boolean, version?: string }
//   globalDir(): string | null              (absolute, may not exist yet)
//   projectDir(cwd?): string | null         (absolute; null if cwd has no project marker)
//   listSkills(scope, cwd?): Skill[]        (scope: 'global' | 'project')
//   readSkill(name, scope, cwd?): SkillContent | null
//   writeSkill(name, scope, content, cwd?): { path }
//   removeSkill(name, scope, cwd?): boolean
//   findSkillDir(name, scope, cwd?, opts?): { path, origin } | null
//
// Skill: { tool, scope, name, description?, path, source_ref?, internalOrigin?, mtime? }
// SkillContent: { name, files: { <relpath>: Buffer|string } }

module.exports = {};

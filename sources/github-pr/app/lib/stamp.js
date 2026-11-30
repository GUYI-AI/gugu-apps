// The PR stamp: `<img src="<face>" width="20"> **<name>**`, or `**<name>**` when gugu gave no face address.

/** Markdown that shows a name as written: every character GitHub would read as markup is escaped. */
const literal = (text) => text.replace(/[\\`*_{}[\]()<>#+\-.!|~]/g, '\\$&')

export function stampLine({ on, name, face }) {
  if (!on) return 'The PR stamp is turned off in the GitHub PR App\'s settings: write the PR body without it.'
  if (typeof name !== 'string' || !name.trim()) throw new Error('gugu did not say this agent\'s name, so there is no stamp to write')
  const who = `**${literal(name.trim())}**`
  if (typeof face !== 'string' || !/^https:\/\/[^\s"<>]+$/.test(face)) return who
  return `<img src="${face}" width="20" alt=""> ${who}`
}

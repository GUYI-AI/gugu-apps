// Only display names may abbreviate an account's home. Folder choices always use the absolute path.
export const homePath = /^([A-Za-z]:\/Users\/[^/]+|\/home\/[^/]+|\/Users\/[^/]+|\/root)(?=\/|$)/
export const folderKey = (target, folder) => `${target.key}:${folder}`
export const short = (path) => path.replace(homePath, '~').replace(/\/\/+/g, '/')

export function inFocus(entry, choices) {
  if (Object.hasOwn(choices, entry.key)) return choices[entry.key]
  if (!entry.heat || !/^(?:[A-Za-z]:)?\//.test(entry.folder)) return false
  const path = short(entry.folder)
  return !/^(?:\/|~|~\/Downloads(?:\/.*)?|\/(?:private\/)?(?:var\/)?tmp(?:\/.*)?)$/.test(path)
}

export function sourceHomes(rows) {
  const homes = new Set()
  for (const row of rows) {
    if (row.account) homes.add(row.account)
    else if (row.script === 'codex' && row.kind === 'session' && row.file.includes('/sessions/')) {
      homes.add(row.file.slice(0, row.file.lastIndexOf('/sessions/')))
    }
  }
  return [...homes].sort()
}

// Agent counts help choose computers, never grant permission or cause a script to run.
export function agentCounts(report) {
  const here = report.devices?.find(device => device.thisMachine)?.deviceId
  const counts = new Map()
  for (const agent of report.agents ?? []) {
    const id = agent.deviceId ?? here
    if (id) counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  return counts
}

export function selectedTargets(targets, selected, readings) {
  return targets.filter(target => selected ? selected.includes(target.key) : target.key === 'here' || readings[target.key])
}

// Preserve the finder's rolling seven-day decision on a fresh scan. Age cached samples
// by their last possible time that day, never by a later failed rescan.
export function isRecent(row, foundAt, now = Date.now()) {
  const weekAgo = now - 7 * 86400000
  const end = Date.parse(`${row.day}T23:59:59.999`)
  return Date.parse(foundAt) >= weekAgo && (!Number.isFinite(end) || end >= weekAgo)
}

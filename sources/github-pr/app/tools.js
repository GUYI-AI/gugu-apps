// GitHub PR's tool for agents: the line an agent opens its PR body with — its face and name, as gugu shows them.
// Every export is one tool (gugu's tools.js rule). Who calls is stamped by gugu, never an argument: `agentName`, and
// `agentFace` (API 69: the agent's face at a public image address) — absent on an older gugu, and the line is the name alone.
import { stampLine } from './lib/stamp.js'

export const pr_stamp = {
  description:
    'The first line of a pull request body you write on GitHub: your face and name, as gugu shows them. Put it first, ' +
    'as returned, then a blank line, then the body. When it answers that the stamp is off, write the body without it.',
  inputSchema: { type: 'object', properties: {} },
  annotations: { readOnlyHint: true },
  _meta: { ui: { visibility: ['model'] } },
  run(_args, call) {
    // Programs read their App's settings here (gugu's host settings); `stamp` defaults to on.
    const settings = JSON.parse(process.env.GUGU_APP_SETTINGS ?? '{}')
    return stampLine({ on: settings.stamp !== false, name: call.agentName, face: call.agentFace })
  },
}

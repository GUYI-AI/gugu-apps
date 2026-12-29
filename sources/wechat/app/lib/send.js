// The App's one tool for agents, on whichever computer the agent is: its files are read here, as the agent may, and the
// message goes out through the front (lib/front.js) — this computer's, or the one that says WeChat is connected there.
import { chunks, textItem } from './ilink.js'
import { uploadItem } from './media.js'
import { wordsFor } from './words.js'

export function createSender({ gugu, front, upload = uploadItem }) {
  const words = async () => wordsFor((await gugu.getContext()).locale)

  /** The same front, reached on another computer of the person's: the App's own tools there. */
  function elsewhere({ deviceId, label }) {
    const call = async (tool, args) => {
      const answer = await gugu.callProgram(tool, args, { device: `device:${deviceId}` }).catch(async (error) => {
        if (error.code !== 'unavailable') throw error
        throw new Error((await words()).noAnswer(label))
      })
      const text = answer.content?.[0]?.text ?? ''
      if (answer.isError) throw new Error(text)
      return text
    }
    return {
      uploadSlot: async (file) => JSON.parse(await call('upload_slot', file)),
      deliver: (message) => call('deliver', message),
    }
  }

  /** The other computer WeChat is connected on: the one found last time is asked first, then all that are online. */
  async function findFront() {
    const last = JSON.parse((await gugu.readData('front.json')) || 'null')
    const { devices = [] } = await gugu.listAgents({ report: true })
    const others = devices.filter((device) => device.deviceId && !device.thisMachine)
    const problems = []
    const connected = async (device) => {
      try {
        const answer = await gugu.callProgram('status', {}, { device: `device:${device.deviceId}` })
        return !answer.isError && JSON.parse(answer.content[0].text).connected
      } catch (error) {
        problems.push({ device, code: error.code, error: error.message })
        return false
      }
    }
    const online = others.filter((device) => device.online)
    const first = online.find((device) => device.deviceId === last?.deviceId)
    let found = first && (await connected(first)) ? first : null
    if (!found) {
      const rest = online.filter((device) => device !== first)
      const answers = await Promise.all(rest.map(connected))
      found = rest.find((_, index) => answers[index]) ?? null
    }
    if (found) {
      await gugu.writeData('front.json', JSON.stringify({ deviceId: found.deviceId, label: found.label }))
      return found
    }
    const say = await words()
    const offline = others.find((device) => device.deviceId === last?.deviceId && !device.online)
    if (offline) throw new Error(say.frontOffline(offline.label))
    const differs = problems.find((one) => one.code === 'version-mismatch')
    if (differs) throw new Error(say.otherVersion(differs.device.label))
    // A computer that could not be asked may be the one: say what each answered.
    if (problems.length) throw new Error(`${say.notConnected}\n${problems.map((one) => `${one.device.label}: ${one.code ?? one.error}`).join('\n')}`)
    throw new Error(say.notConnected)
  }

  async function filesOf(ids) {
    const files = []
    for (const id of ids) {
      const file = await gugu.files.open({ id }, { readOnly: true })
      try {
        files.push({ name: file.entry.name, bytes: await file.bytes() })
      } finally {
        file.close()
      }
    }
    return files
  }

  return {
    async send({ text = '', files = [] }, { agent }) {
      if (!text.trim() && !files.length) throw new Error((await words()).nothingToSend)
      const to = (await front.status()).connected ? front : elsewhere(await findFront())
      // All of it is read before any of it goes: a file that cannot be read sends nothing.
      const opened = await filesOf(files)
      const parts = chunks(text).map(textItem)
      for (const file of opened) parts.push(await upload(to.uploadSlot, file))
      return to.deliver({ what: hash(JSON.stringify([agent ?? null, text, files])), parts })
    },
    /** For the App's page: the other computer WeChat is connected on, if any. */
    async connectedElsewhere() {
      return findFront().then((device) => device.label, () => null)
    },
  }
}

/** Short and stable: names one message. */
function hash(text) {
  let a = 0x811c9dc5
  let b = 0x01000193
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 0x01000193)
    b = Math.imul(b ^ text.charCodeAt(i), 0x85ebca6b)
  }
  return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`
}

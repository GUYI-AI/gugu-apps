// The App's one tool for agents, on whichever computer the agent is: its files are read here, as the agent may, and the
// message goes out through the front (lib/front.js) — the computer the account names (lib/where.js).
import { chunks, textItem } from './ilink.js'
import { uploadItem } from './media.js'
import { otherFront } from './where.js'
import { wordsFor } from './words.js'

export function createSender({ gugu, front, upload = uploadItem }) {
  const words = async () => wordsFor((await gugu.getContext()).locale)

  /** The same front, reached on another computer of the person's: the App's own tools there. */
  function elsewhere({ id, name }) {
    const call = async (tool, args) => {
      const answer = await gugu.callProgram(tool, args, { device: id }).catch(async (error) => {
        const say = await words()
        if (error.code === 'unavailable') throw new Error(say.noAnswer(name))
        if (error.code === 'version-mismatch') throw new Error(say.otherVersion(name))
        if (error.code === 'not-installed') throw new Error(say.notConnected)
        throw error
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

  /** Where a message goes out: the computer the account names, else this one if WeChat is connected on it. */
  async function route() {
    const mine = (await front.status()).connected
    const other = await otherFront(gugu).catch((error) => {
      // One computer needs no account: what is connected here sends without it.
      if (mine) return null
      throw error
    })
    if (!other) {
      if (mine) return front
      throw new Error((await words()).notConnected)
    }
    if (!other.online) throw new Error((await words()).frontOffline(other.name))
    return elsewhere(other)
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
      const to = await route()
      // All of it is read before any of it goes: a file that cannot be read sends nothing.
      const opened = await filesOf(files)
      const parts = chunks(text).map(textItem)
      for (const file of opened) parts.push(await upload(to.uploadSlot, file))
      return to.deliver({ what: hash(JSON.stringify([agent ?? null, text, files])), parts })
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

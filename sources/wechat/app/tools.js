// The App's program: `send` for agents; the rest is what the same App on the person's other computers calls here.
import { createFront } from './lib/front.js'
import { ilinkClient } from './lib/ilink.js'
import { createSender } from './lib/send.js'

const front = createFront({ gugu, ilink: ilinkClient() })
const sender = createSender({ gugu, front })
const forTheApp = { ui: { visibility: ['app'] } }
const any = { type: 'object' }

export const send = {
  description: 'Send words and files to your owner in WeChat. Use it to answer a message that came from WeChat (they see nothing you only print), '
    + 'and to tell them something when they are away. A call whose outcome is unknown may be made again: the same content is not sent twice within 10 minutes.',
  inputSchema: {
    type: 'object',
    properties: {
      text: { type: 'string', description: 'Plain text; WeChat shows no Markdown' },
      files: { type: 'array', maxItems: 8, items: { type: 'string', format: 'gugu-file' }, description: 'Chat files (pictures, videos, any file). A file on this computer is put into a chat first.' },
    },
  },
  _meta: { ui: { visibility: ['model'] } },
  run: (args, call) => sender.send(args, call),
}

export const status = { description: 'Whether WeChat is connected on this computer.', inputSchema: any, _meta: forTheApp, run: () => front.status() }
export const upload_slot = { description: 'Where WeChat takes a file.', inputSchema: any, _meta: forTheApp, run: (file) => front.uploadSlot(file) }
export const deliver = { description: 'Send prepared parts to WeChat.', inputSchema: any, _meta: forTheApp, run: (message) => front.deliver(message) }
export const elsewhere = { description: 'The other computer WeChat is connected on.', inputSchema: any, _meta: forTheApp, run: async () => ({ label: await sender.connectedElsewhere() }) }

// Reading a chat file's bytes for the engine: the file as it is now.
// Read-only: Data Lens never writes a chat file.
import { contentOf } from './bytes.js'

/** → { entry, content (bytes, ArrayBuffer or text) } */
export async function readFile(ref) {
  const f = await gugu.files.open(ref)
  try {
    const entry = { ...f.entry }
    const content = await contentOf(f, entry.name)
    performance.mark('data-lens:read')
    return { entry, content }
  } finally {
    f.close?.()
  }
}

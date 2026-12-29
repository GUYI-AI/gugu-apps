// A picture, video or file to WeChat: encrypted, put on WeChat's CDN, named in the message.
// Ported from Tencent/openclaw-weixin (MIT, see LICENSE.openclaw-weixin): src/cdn/ and src/messaging/send.ts.
// Runs in the App's program only: it needs node:crypto (AES-128-ECB, which a page has not).
import { createCipheriv, createHash, randomBytes } from 'node:crypto'

const CDN_BASE_URL = 'https://novac2c.cdn.weixin.qq.com/c2c'
const UPLOAD_TRIES = 3

/** WeChat's upload kind and message item by the file's name; anything it does not show is a file. */
const KINDS = [
  { upload: 1, names: /\.(png|jpe?g|gif|webp|bmp)$/i, item: (media, sizes) => ({ type: 2, image_item: { media, mid_size: sizes.encrypted } }) },
  { upload: 2, names: /\.(mp4|mov|m4v|webm|mkv|avi)$/i, item: (media, sizes) => ({ type: 5, video_item: { media, video_size: sizes.encrypted } }) },
  { upload: 3, names: /(?:)/, item: (media, sizes, name) => ({ type: 4, file_item: { media, file_name: name, len: String(sizes.plain) } }) },
]

/**
 * Uploads one file and answers the message item that shows it. `slot` asks WeChat where to put it: it needs the login,
 * which may be on another computer; the bytes go from here straight to WeChat.
 */
export async function uploadItem(slot, { name, bytes }, fetchImpl = (...args) => fetch(...args)) {
  const kind = KINDS.find((one) => one.names.test(name))
  const key = randomBytes(16)
  const filekey = randomBytes(16).toString('hex')
  const cipher = createCipheriv('aes-128-ecb', key, null)
  const encrypted = Buffer.concat([cipher.update(bytes), cipher.final()])
  const where = await slot({
    filekey, media_type: kind.upload, rawsize: bytes.length, rawfilemd5: createHash('md5').update(bytes).digest('hex'),
    filesize: encrypted.length, no_need_thumb: true, aeskey: key.toString('hex'),
  })
  const url = where.upload_full_url?.trim()
    || (where.upload_param && `${CDN_BASE_URL}/upload?encrypted_query_param=${encodeURIComponent(where.upload_param)}&filekey=${filekey}`)
  if (!url) throw new Error('getuploadurl gave no upload address')
  const param = await put(fetchImpl, url, encrypted)
  // The key travels as base64 of its hex text, as the official client sends it.
  const media = { encrypt_query_param: param, aes_key: Buffer.from(key.toString('hex')).toString('base64'), encrypt_type: 1 }
  return kind.item(media, { plain: bytes.length, encrypted: encrypted.length }, name)
}

/** A server error is tried again; a refusal is not. */
async function put(fetchImpl, url, body) {
  for (let tried = 1; ; tried++) {
    let response
    try {
      response = await fetchImpl(url, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: new Uint8Array(body) })
    } catch (error) {
      if (tried < UPLOAD_TRIES) continue
      throw error
    }
    const param = response.headers.get('x-encrypted-param')
    if (response.status === 200 && param) return param
    if (response.status < 500 || tried >= UPLOAD_TRIES) throw new Error(`CDN upload HTTP ${response.status} ${response.headers.get('x-error-message') ?? ''}`.trim())
  }
}

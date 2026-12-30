// Where a chat's board is kept: the file the App's tab names for a chat (`chatFile`), in that chat's hidden
// `.appdata/team-board/` folder — the same file the page gets as getContext().file. Used by tools.js (Node) and the
// background page (the browser) alike: `files` is that side's gugu.files.
import { BOARD_NAME, emptyBoard } from './core.js'

export const BOARD_FOLDER = '.appdata/team-board'

/** The chat's board file as it is, or null when the chat has none: a read never makes a file. */
export async function findBoard(files, chat) {
  let entries
  try {
    entries = await files.list({ chat, folder: BOARD_FOLDER })
  } catch (error) {
    if (error?.code === 'not-found') return null // no App data folder yet
    throw error
  }
  const entry = entries.find((candidate) => candidate.name === BOARD_NAME)
  return entry ? files.open(entry) : null
}

/** The chat's board file, made the first time anyone writes to it; two making it at once both get the first. */
export async function openBoard(files, chat) {
  return files.open(await files.create({ chat, name: BOARD_NAME, folder: BOARD_FOLDER }, emptyBoard(), { ifExists: 'use' }))
}

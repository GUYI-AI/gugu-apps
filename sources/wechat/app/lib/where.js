// Which computer WeChat is connected on, in the App's own cell of the person's account: written by that computer, read by
// the App everywhere else. The value is its `device:<id>`.
const KEY = 'front'

const here = async (gugu) => (await gugu.computers()).find((computer) => computer.thisComputer).id

/** This computer is the front now. Without `over`, only when the account names none. */
export async function claim(gugu, { over = false } = {}) {
  if (!over && (await gugu.account.get(KEY))) return
  await gugu.account.set(KEY, await here(gugu))
}

/** This computer is the front no longer; one scanned on since stays. */
export async function release(gugu) {
  if ((await gugu.account.get(KEY)) === (await here(gugu))) await gugu.account.set(KEY, null)
}

/** The other computer the account names, as `computers()` lists it; null: none, or this one. */
export async function otherFront(gugu) {
  const id = await gugu.account.get(KEY)
  if (!id) return null
  return (await gugu.computers()).find((computer) => computer.id === id && !computer.thisComputer) ?? null
}

export const watchFront = (gugu, changed) => gugu.account.watch(KEY, changed)

import { vi } from 'vitest'

type Box = { x: number; y: number; width: number; height: number }
type Item = { id?: string; label?: string; icon?: string; title?: string; shortcut?: string; text?: string }
type Bar = { rect: Box | null; items: Item[]; onPress(id: string): void }

/**
 * gugu's one selection bar (`gugu.files.showSelectionBar`, App interface 83) as the page sees it: the runtime draws and
 * places it; the page only says what is on it, by which box (null: docked at the bottom) and what a press does. This
 * keeps what the page last asked for, and presses a button as the runtime would.
 */
export function fakeSelectionBar() {
  let last: Bar | null = null
  const item = (id: string) => {
    const found = last?.items.find((one) => one.id === id)
    if (!found) throw new Error(`the bar has no ${id} (shown: ${!!last})`)
    return found
  }
  return {
    show: vi.fn((bar: Bar | null) => {
      last = bar
    }),
    shown: () => !!last,
    /** Its words: how many are picked. */
    count: () => last?.items.find((one) => one.text !== undefined)?.text ?? '',
    /** A button's words as drawn, its key after them (`放进输入框⏎`). */
    label: (id: string) => `${item(id).label ?? ''}${item(id).shortcut ?? ''}`,
    title: (id: string) => item(id).title,
    icon: (id: string) => item(id).icon,
    /** The box it is shown by; null: docked at the bottom middle. */
    rect: () => last?.rect ?? null,
    press: (id: string) => last?.onPress(item(id).id!),
    /** ✕ when there is anything to let go. */
    clear: () => {
      if (last) last.onPress('clear')
    },
  }
}

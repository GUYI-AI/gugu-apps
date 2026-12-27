// @vitest-environment jsdom
// The real slide view with a host that captures menus and draft requests.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'

const appDir = resolve(__dirname, '../app')
const deck = new Uint8Array(readFileSync(resolve(__dirname, 'fixtures/two-slides.pptx')))
const entry = {
  id: 'deck', chat: 'group-1', name: '季度.pptx', displayName: '季度.pptx', contentType: 'application/octet-stream', type: 'binary', suffix: '.pptx',
  size: deck.length, createdAt: null, updatedAt: null, createdBy: { id: 'u1', name: 'A', kind: 'human' }, sourceMessageIds: [],
}
const ctx = { chat: { id: 'group-1', name: 'G', kind: 'group', groupId: 'group-1' }, file: { id: 'deck', chat: 'group-1' }, locale: 'zh-CN', capabilities: ['files:read'] }
let handTo: (ctx: unknown) => void = () => {}
const gugu = {
  setTabTitle: vi.fn(async () => {}),
  getContext: vi.fn(async () => ctx),
  onLink: vi.fn(),
  onContextChanged: vi.fn((handler: (ctx: unknown) => void) => {
    handTo = handler
    return () => {}
  }),
  showContextMenu: vi.fn(async (_menu: Record<string, unknown>): Promise<string | null> => null),
  dispatch: vi.fn(async (_text: string, _where: unknown): Promise<{ cancelled?: true }> => ({})),
  files: {
    list: vi.fn(async () => [entry]),
    onChanged: vi.fn(() => () => {}),
    open: vi.fn(async () => ({ entry, type: 'binary', readOnly: true, blob: async () => ({ arrayBuffer: async () => deck.slice().buffer }), close: vi.fn() })),
  },
}
const $ = (id: string) => document.getElementById(id) as HTMLElement
const until = (check: () => void, timeout = 15000) => vi.waitFor(check, { timeout })
const badges = () => $('preview').querySelectorAll('.pptx-badge')
const shown = () => badges().length > 0
const hits = () => [...$('preview').querySelectorAll<HTMLButtonElement>('.pptx-slide[data-n="1"] .pptx-hit')]
/** A click as the keyboard makes one (no pointer pressed for it): the view picks it; `shift` adds. */
const pick = (el: Element, shift = false) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: shift }))
const key = (target: EventTarget, init: KeyboardEventInit) => {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(event)
  return event
}

beforeAll(async () => {
  let n = 0
  URL.createObjectURL = vi.fn(() => `blob:slide-${++n}`)
  URL.revokeObjectURL = vi.fn()
  const html = readFileSync(resolve(appDir, 'index.html'), 'utf8')
  document.body.innerHTML = new DOMParser().parseFromString(html, 'text/html').body.innerHTML
  Object.assign(globalThis, { gugu })
  Object.assign(window, { gugu })
  // @ts-expect-error — 内置 App 是不经构建的纯 ES module,没有类型;运行时 import 可用。
  await import('../app/app.js')
  await until(() => expect($('preview').querySelectorAll('.pptx-slide')).toHaveLength(2))
}, 30000)

beforeEach(() => {
  key(document.body, { key: 'Escape' })
  gugu.dispatch.mockClear()
  gugu.showContextMenu.mockClear()
})

const context = (el: Element) => el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 22, clientY: 45 }))
const menu = () => gugu.showContextMenu.mock.calls.at(-1)![0]
describe('Slide file menu', () => {
  test('one host menu, with both selected objects in order and no automatic send', () => {
    pick(hits()[0]!)
    pick(hits()[1]!, true)
    expect($('pick-bar')).toBeNull()
    expect(badges()).toHaveLength(2)
    context(hits()[0]!)
    expect(menu()).toMatchObject({
      x: 22, y: 45, file: entry,
      items: [{ id: 'dispatch', fold: true }, { id: 'clear', fold: true }],
      selection: { places: [
        { at: { slide: '1', shape: '2', k: '1' } },
        { at: { slide: '1', shape: '3' } },
      ] },
    })
    expect((menu().selection as { places: { at: object }[] }).places[1]!.at).toEqual({ slide: '1', shape: '3' })
    expect(menu().place).toBeUndefined()
    expect(gugu.dispatch).not.toHaveBeenCalled()
  })

  test('a context click releases the hit button so Enter can cite both places', async () => {
    const [first, second] = hits()
    pick(first!)
    pick(second!, true)
    first!.focus()
    expect(document.activeElement).toBe(first)
    context(first!)
    expect(document.activeElement).not.toBe(first)
    expect(key(document.activeElement!, { key: 'Enter' }).defaultPrevented).toBe(true)
    await until(() => expect(shown()).toBe(false))
    expect(gugu.dispatch).toHaveBeenCalledWith('', { draft: true, refs: [
      expect.objectContaining({ at: { slide: 1, shape: '2', k: 1 } }),
      expect.objectContaining({ at: { slide: 1, shape: '3' } }),
    ] })
  })

  test('the keyboard keeps the original shape, locale and pointer-free position', async () => {
    pick(hits()[0]!)
    await handTo({ ...ctx, locale: 'en' })
    key(document.body, { key: 'F10', shiftKey: true })
    expect(menu()).toMatchObject({ items: [{ label: 'Hand to agent…' }, { label: 'Clear selection' }],
      place: { at: { slide: '1', shape: '2', k: '1' } } })
    await handTo(ctx)
  })

  test('a blank area without picks offers just the host file menu', () => {
    context($('preview'))
    expect(menu()).toEqual({ x: 22, y: 45, file: entry, items: [] })
  })

  test('the menu cannot dispatch stale refs after a new selection', async () => {
    gugu.showContextMenu.mockResolvedValueOnce('dispatch')
    context(hits()[0]!)
    pick(hits()[1]!)
    await Promise.resolve()
    expect(gugu.dispatch).not.toHaveBeenCalled()
    expect(hits()[1]!.classList.contains('picked')).toBe(true)
  })

  test('Enter:放进输入框(选区清空);Shift+Enter、没选东西时的 Enter、在输入框里打字的 Enter 都不管', async () => {
    pick(hits()[0]!)
    expect(key(document.body, { key: 'Enter', shiftKey: true }).defaultPrevented).toBe(false)
    const input = document.createElement('input')
    document.body.append(input)
    expect(key(input, { key: 'Enter' }).defaultPrevented).toBe(false)
    input.remove()
    expect(gugu.dispatch).not.toHaveBeenCalled()
    expect(key(document.body, { key: 'Enter' }).defaultPrevented).toBe(true)
    await until(() => expect(gugu.dispatch).toHaveBeenCalledTimes(1))
    expect(gugu.dispatch.mock.calls[0]![1]).toMatchObject({ refs: [{ at: { slide: 1, shape: '2', k: 1 } }] })
    await until(() => expect(shown()).toBe(false))
    expect(key(document.body, { key: 'Enter' }).defaultPrevented).toBe(false)
    expect(gugu.dispatch).toHaveBeenCalledTimes(1)
  })

  test('Escape and Clear selection remove all marks without dispatch', async () => {
    pick(hits()[0]!)
    key(document.body, { key: 'Escape' })
    expect(shown()).toBe(false)
    pick(hits()[0]!)
    pick(hits()[1]!, true)
    gugu.showContextMenu.mockResolvedValueOnce('clear')
    context(hits()[1]!)
    await until(() => expect(shown()).toBe(false))
    expect(gugu.dispatch).not.toHaveBeenCalled()
  })

  // 评审 2e44a6949e 要改 2: Enter on a focused button went to the composer, not to that button.
  test('焦点在按钮上时 Enter 归按钮:编号、形状上按 Enter 都不放进输入框', () => {
    pick(hits()[0]!)
    pick(hits()[1]!, true)
    for (const el of [$('preview').querySelector<HTMLElement>('.pptx-badge')!, hits()[2]!]) {
      expect(key(el, { key: 'Enter' }).defaultPrevented).toBe(false)
    }
    expect(gugu.dispatch).not.toHaveBeenCalled()
    expect(badges()).toHaveLength(2)
  })

  test('交给智能体使用同一选区的文件与版本;取消保留选区,发送才清空', async () => {
    pick(hits()[0]!)
    gugu.dispatch.mockResolvedValueOnce({ cancelled: true })
    gugu.showContextMenu.mockResolvedValueOnce('dispatch')
    context(hits()[0]!)
    await until(() => expect(gugu.dispatch).toHaveBeenCalledTimes(1))
    expect(gugu.dispatch.mock.calls[0]![1]).toEqual({ refs: [expect.objectContaining({ file: expect.objectContaining({ id: 'deck', chat: 'group-1' }), at: { slide: 1, shape: '2', k: 1 } })] })
    expect(shown()).toBe(true)
    gugu.showContextMenu.mockResolvedValueOnce('dispatch')
    context(hits()[0]!)
    await until(() => expect(gugu.dispatch).toHaveBeenCalledTimes(2))
    await until(() => expect(shown()).toBe(false))
  })
})

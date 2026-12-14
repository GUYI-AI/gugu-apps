// @vitest-environment jsdom
// 咕咕办公 · 右键:宿主的文件菜单(gugu.showContextMenu 带 file,API 68)。选中的格子是交给宿主的 selection(位置 + 字),引用就是浮条的「放进输入框」;办公自己不再往菜单里加项。
// 指针下面没选中的先选上(表格都这样);已经在一处选区里面就不动选区。手指的长按仍是表自己的。
// 运行时是假的(getContext / files.open / list / onChanged / dispatch / showContextMenu);表是真的 fixtures/xlsx-sales.xlsx。
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { fakeSelectionBar } from './support/selectionBar'
import { until } from './support/awaitCondition'

const appDir = resolve(__dirname, '../app')
const book = new Uint8Array(readFileSync(resolve(__dirname, 'fixtures/xlsx-sales.xlsx')))
const entry = {
  id: 'book', chat: 'group-1', name: '销售.xlsx', displayName: '销售.xlsx', contentType: 'application/octet-stream', type: 'binary', suffix: '.xlsx',
  size: book.length, createdAt: null, updatedAt: null, createdBy: { id: 'u1', name: 'A', kind: 'human' }, sourceMessageIds: [],
}
const ctx = { chat: { id: 'group-1', name: 'G', kind: 'group', groupId: 'group-1' }, file: { id: 'book', chat: 'group-1' }, locale: 'zh-CN', capabilities: ['files:read'] }
const selectionBar = fakeSelectionBar()
const gugu = {
  setTabTitle: vi.fn(async () => {}),
  getContext: vi.fn(async () => ctx),
  onContextChanged: vi.fn(() => () => {}),
  dispatch: vi.fn(async (_text: string, _where: unknown) => {}),
  showContextMenu: vi.fn(async (_menu: { x: number; y: number; items: Array<Record<string, unknown>> }): Promise<string | null> => null),
  onLink: vi.fn((handler: (link: { query: Record<string, string>; file: string | null }) => void) => { linked = handler }),
  files: {
    showSelectionBar: selectionBar.show,
    list: vi.fn(async () => [entry]),
    onChanged: vi.fn(() => () => {}),
    open: vi.fn(async () => ({ entry, type: 'binary', readOnly: true, blob: async () => ({ arrayBuffer: async () => book.slice().buffer }), close: vi.fn() })),
  },
}

let linked: (link: { query: Record<string, string>; file: string | null }) => void = () => {}
const $ = (id: string) => document.getElementById(id) as HTMLElement
const rect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect
const shown = () => selectionBar.shown()
/** The box the bar is shown by, as [x, y, width, height]; null: docked at the bottom. */
const place = () => { const r = selectionBar.rect(); return r && [r.x, r.y, r.width, r.height] }
const sheet = () => $('preview').querySelector<HTMLElement>('.xlsx-scroll')!
// The sheet's geometry as the view lays this file out (officeXlsxView): row numbers 36 px, header 22 px, row 1 frozen.
const at = (r: number, c: number) => ({ clientX: 36 + [0, 89, 164, 239, 314][c]! + 5, clientY: 22 + 20 * r + 5 })
const pointer = (type: string, init: Record<string, unknown>) => Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, ...init }), { pointerId: 1 })
const click = (r: number, c: number, mods: Record<string, unknown> = {}) => {
  sheet().dispatchEvent(pointer('pointerdown', { ...at(r, c), ...mods }))
  sheet().dispatchEvent(pointer('pointerup', at(r, c)))
}
const key = (target: EventTarget, init: KeyboardEventInit) => {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(event)
  return event
}
/** A press of the page's, by a mouse or a finger: the page lays the bar out for the hand used last. */
const hand = (pointerType: 'touch' | 'mouse') => document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType }))
const scrolled = (top: number) => {
  Object.defineProperty(sheet(), 'scrollTop', { configurable: true, writable: true, value: top })
  sheet().dispatchEvent(new Event('scroll'))
}

beforeAll(async () => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 900 })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 400 })
  globalThis.requestAnimationFrame ??= ((cb: FrameRequestCallback) => setTimeout(() => cb(0), 0)) as unknown as typeof requestAnimationFrame
  const html = readFileSync(resolve(appDir, 'index.html'), 'utf8')
  document.body.innerHTML = new DOMParser().parseFromString(html, 'text/html').body.innerHTML
  Object.assign(globalThis, { gugu })
  Object.assign(window, { gugu })
  window.matchMedia = vi.fn((query: string) => ({ matches: false, media: query }) as unknown as MediaQueryList)
  // The panel: 600 × 800 at the top of the page (the sheet's box at its corner: jsdom lays nothing out); the bar 220 × 36.
  $('preview').getBoundingClientRect = () => rect(0, 0, 600, 800)
  // @ts-expect-error — 内置 App 是不经构建的纯 ES module,没有类型;运行时 import 可用。
  await import('../app/app.js')
  await until('the sheet is drawn', () => $('preview').querySelector('.xlsx-scroll') !== null)
}, 30000)

beforeEach(() => {
  selectionBar.clear()
  hand('mouse')
  scrolled(0)
  gugu.dispatch.mockClear()
  gugu.showContextMenu.mockClear()
})

const rightClick = (r: number, c: number, pointerType = 'mouse') => {
  const event = Object.assign(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, ...at(r, c) }), { pointerType })
  sheet().dispatchEvent(event)
  return event
}
const file = { ...entry }
const cell = (range: string) => ({ at: { range }, label: range })
type Menu = { x: number; y: number; items: unknown[]; file: unknown; selection?: { places: unknown[]; text?: string }; place?: unknown }
const menu = () => gugu.showContextMenu.mock.calls.at(-1)![0] as unknown as Menu

describe('咕咕办公 · 右键是宿主的文件菜单', () => {
  test('右键一格没选中的:先选上它,它就是交给宿主的选区,链接指着它;菜单里没有办公自己的项', () => {
    expect(rightClick(2, 2).defaultPrevented).toBe(true)
    expect(selectionBar.count()).toBe('1 处')
    expect(menu()).toEqual({ x: at(2, 2).clientX, y: at(2, 2).clientY, items: [], file, selection: { places: [cell('销售!C3')], text: expect.any(String) }, place: { at: { range: '销售!C3' } } })
    // The host does what is picked with it (Quote Selection is the pick bar's 放进输入框): the page sends nothing itself.
    expect(gugu.dispatch).not.toHaveBeenCalled()
  })

  test('右键落在已选的一片里:选区不动,两处都交给宿主;不止一处时链接是这份文件的', () => {
    click(1, 1)
    sheet().dispatchEvent(pointer('pointerdown', { ...at(3, 3), shiftKey: true }))
    sheet().dispatchEvent(pointer('pointerup', at(3, 3)))
    click(5, 4, { metaKey: true })
    expect(selectionBar.count()).toBe('2 处')
    rightClick(2, 2)
    expect(selectionBar.count()).toBe('2 处')
    expect(menu().selection!.places).toEqual([cell('销售!B2:D4'), cell('销售!E6')])
    expect(menu().place).toBeUndefined()
  })

  test('右键另一格:换成选它(不是加一处),交给宿主的就是这一格', () => {
    click(1, 1)
    rightClick(4, 3)
    expect(selectionBar.count()).toBe('1 处')
    expect(menu().selection!.places).toEqual([cell('销售!D5')])
  })

  test('一格的字是表上显示的字;一片是每格之间一个 tab、每行一行', () => {
    rightClick(4, 3)
    const one = menu().selection!.text
    const shownText = [...$('preview').querySelectorAll<HTMLElement>('.xc')].map((el) => el.textContent ?? '')
    expect(one && shownText.includes(one)).toBeTruthy()
    selectionBar.clear()
    click(1, 1)
    sheet().dispatchEvent(pointer('pointerdown', { ...at(2, 2), shiftKey: true }))
    sheet().dispatchEvent(pointer('pointerup', at(2, 2)))
    rightClick(1, 1)
    expect(menu().selection!.text!.split('\n').map((line) => line.split('\t').length)).toEqual([2, 2])
  })

  test('手指的长按不开这份菜单(表自己的长按拉选区)', () => {
    expect(rightClick(2, 2, 'touch').defaultPrevented).toBe(false)
    expect(gugu.showContextMenu).not.toHaveBeenCalled()
    expect(shown()).toBe(false)
  })
})

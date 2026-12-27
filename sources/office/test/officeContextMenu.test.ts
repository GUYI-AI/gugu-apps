// @vitest-environment jsdom
// The real workbook and the page's public host calls. Keyboard and touch reach the same menu.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { until } from './support/awaitCondition'

const appDir = resolve(__dirname, '../app')
const book = new Uint8Array(readFileSync(resolve(__dirname, 'fixtures/xlsx-sales.xlsx')))
const entry = {
  id: 'book', chat: 'group-1', name: '销售.xlsx', displayName: '销售.xlsx', contentType: 'application/octet-stream', type: 'binary', suffix: '.xlsx',
  size: book.length, createdAt: null, updatedAt: null, createdBy: { id: 'u1', name: 'A', kind: 'human' }, sourceMessageIds: [],
}
const ctx = { chat: { id: 'group-1', name: 'G', kind: 'group', groupId: 'group-1' }, file: { id: 'book', chat: 'group-1' }, locale: 'zh-CN', capabilities: ['files:read'] }
const gugu = {
  setTabTitle: vi.fn(async () => {}),
  getContext: vi.fn(async () => ctx),
  onContextChanged: vi.fn(() => () => {}),
  dispatch: vi.fn(async (_text: string, _where: unknown) => {}),
  showContextMenu: vi.fn(async (_menu: { x: number; y: number; items: Array<Record<string, unknown>> }): Promise<string | null> => null),
  onLink: vi.fn((handler: (link: { query: Record<string, string>; file: string | null }) => void) => { linked = handler }),
  files: {
    list: vi.fn(async () => [entry]),
    onChanged: vi.fn(() => () => {}),
    open: vi.fn(async () => ({ entry, type: 'binary', readOnly: true, blob: async () => ({ arrayBuffer: async () => book.slice().buffer }), close: vi.fn() })),
  },
}

let linked: (link: { query: Record<string, string>; file: string | null }) => void = () => {}
const $ = (id: string) => document.getElementById(id) as HTMLElement
const badges = () => $('preview').querySelectorAll('.xlsx-badge')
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
beforeAll(async () => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 900 })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 400 })
  globalThis.requestAnimationFrame ??= ((cb: FrameRequestCallback) => setTimeout(() => cb(0), 0)) as unknown as typeof requestAnimationFrame
  const html = readFileSync(resolve(appDir, 'index.html'), 'utf8')
  document.body.innerHTML = new DOMParser().parseFromString(html, 'text/html').body.innerHTML
  Object.assign(globalThis, { gugu })
  Object.assign(window, { gugu })
  // @ts-expect-error — 内置 App 是不经构建的纯 ES module,没有类型;运行时 import 可用。
  await import('../app/app.js')
  await until('the sheet is drawn', () => $('preview').querySelector('.xlsx-scroll') !== null)
}, 30000)

beforeEach(() => {
  key(sheet(), { key: 'Escape' })
  gugu.dispatch.mockClear()
  gugu.showContextMenu.mockClear()
})

const rightClick = (r: number, c: number, pointerType = 'mouse') => {
  const event = Object.assign(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, ...at(r, c) }), { pointerType })
  sheet().dispatchEvent(event)
  return event
}
const file = { ...entry }
const extras = [
  { id: 'dispatch', label: '交给智能体…', fold: true },
  { id: 'clear', label: '取消全部选择', fold: true },
]
const cell = (range: string) => ({ at: { range }, label: range })
type Menu = { x: number; y: number; items: unknown[]; file: unknown; selection?: { places: unknown[]; text?: string }; place?: unknown }
const menu = () => gugu.showContextMenu.mock.calls.at(-1)![0] as unknown as Menu

describe('咕咕办公 · 右键是宿主的文件菜单', () => {
  test('右键一格没选中的:先选上它,它就是交给宿主的选区,链接指着它;宿主提供引用，附加动作折叠', () => {
    expect(rightClick(2, 2).defaultPrevented).toBe(true)
    expect(badges()).toHaveLength(1)
    expect(menu()).toEqual({ x: at(2, 2).clientX, y: at(2, 2).clientY, items: extras, file, selection: { places: [cell('销售!C3')], text: expect.any(String) }, place: { at: { range: '销售!C3' } } })
    expect($('pick-bar')).toBeNull()
    expect(gugu.dispatch).not.toHaveBeenCalled()
  })

  test('右键落在已选的一片里:选区不动,两处都交给宿主;不止一处时链接是这份文件的', () => {
    click(1, 1)
    sheet().dispatchEvent(pointer('pointerdown', { ...at(3, 3), shiftKey: true }))
    sheet().dispatchEvent(pointer('pointerup', at(3, 3)))
    click(5, 4, { metaKey: true })
    expect(badges()).toHaveLength(2)
    rightClick(2, 2)
    expect(badges()).toHaveLength(2)
    expect(menu().selection!.places).toEqual([cell('销售!B2:D4'), cell('销售!E6')])
    expect(menu().place).toBeUndefined()
  })

  test('右键另一格:换成选它(不是加一处),交给宿主的就是这一格', () => {
    click(1, 1)
    rightClick(4, 3)
    expect(badges()).toHaveLength(1)
    expect(menu().selection!.places).toEqual([cell('销售!D5')])
  })

  test('一格的字是表上显示的字;一片是每格之间一个 tab、每行一行', () => {
    rightClick(4, 3)
    const one = menu().selection!.text
    const shownText = [...$('preview').querySelectorAll<HTMLElement>('.xc')].map((el) => el.textContent ?? '')
    expect(one && shownText.includes(one)).toBeTruthy()
    key(sheet(), { key: 'Escape' })
    click(1, 1)
    sheet().dispatchEvent(pointer('pointerdown', { ...at(2, 2), shiftKey: true }))
    sheet().dispatchEvent(pointer('pointerup', at(2, 2)))
    rightClick(1, 1)
    expect(menu().selection!.text!.split('\n').map((line) => line.split('\t').length)).toEqual([2, 2])
  })

  test('an empty cell reaches the keyboard menu with its location and no invented text', () => {
    click(2, 4)
    expect(key(sheet(), { key: 'F10', shiftKey: true }).defaultPrevented).toBe(true)
    expect(menu().selection).toEqual({ places: [cell('销售!E3')] })
    expect(menu().items).toEqual(extras)
    expect(gugu.dispatch).not.toHaveBeenCalled()
  })

  test('a hold keeps the multi-selection, a drag selects and cancellation opens nothing', () => {
    vi.useFakeTimers()
    try {
      click(1, 1)
      click(2, 2, { metaKey: true })
      const touch = (type: string, row = 1) => sheet().dispatchEvent(Object.assign(
        new Event(type, { bubbles: true, cancelable: true }), { touches: type === 'touchend' ? [] : [at(row, 1)] }))
      touch('touchstart')
      vi.advanceTimersByTime(410)
      expect(rightClick(1, 1, 'touch').defaultPrevented).toBe(true)
      expect(gugu.showContextMenu).not.toHaveBeenCalled()
      touch('touchend')
      expect(menu().selection?.places).toEqual([cell('销售!B2'), cell('销售!C3')])
      touch('touchstart')
      vi.advanceTimersByTime(410)
      touch('touchmove', 4)
      touch('touchend')
      expect(badges()).toHaveLength(3)
      touch('touchstart')
      vi.advanceTimersByTime(410)
      touch('touchcancel')
      expect(gugu.showContextMenu).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  test('never submits just the first eight places of a larger selection', () => {
    for (let r = 1; r <= 9; r++) click(r, 1, { ctrlKey: true })
    key(sheet(), { key: 'ContextMenu' })
    expect(menu().items[0]).toMatchObject({ id: 'limit', enabled: false })
    expect(menu().selection).toBeUndefined()
    expect(menu().file).toBeUndefined()
    expect(badges()).toHaveLength(9)
  })

  test('Esc 是页面的:在表上按也全部取消;Enter 放进输入框：每一处一个 pill,at 是表格的地址', async () => {
    click(2, 2)
    key(sheet(), { key: 'Escape' })
    expect(badges()).toHaveLength(0)
    click(2, 2)
    click(4, 1, { metaKey: true })
    expect(key(sheet(), { key: 'Enter' }).defaultPrevented).toBe(true)
    await until('the composer was handed the picks', () => gugu.dispatch.mock.calls.length === 1)
    expect(gugu.dispatch.mock.calls[0]).toEqual(['', { draft: true, refs: [
      { file: entry, at: { range: '销售!C3' }, label: '销售!C3' },
      { file: entry, at: { range: '销售!B5' }, label: '销售!B5' },
    ] }])
    await until('the picks have cleared', () => !badges().length)
  })

  test('点 pill(onLink):切到那张表、框住那一格;这一版没有的地址说一句', async () => {
    linked({ query: { range: "'2024 预算'!A2" }, file: 'book' })
    await until(`the sheet shown is ${'2024 预算'}`, () => $('preview').querySelector('.xlsx-tab.current')!.textContent === '2024 预算')
    await until('the place is framed', () => $('preview').querySelector('.xlsx-found') !== null)
    linked({ query: { range: '没有这张表!A1' }, file: 'book' })
    await until('the page says the place is gone', () => !$('banner').hidden && $('banner').textContent === '这一处在现在这一版里找不到了。')
    $('preview').querySelectorAll<HTMLButtonElement>('.xlsx-tab')[0]!.click()
    await until(`the sheet shown is ${'销售'}`, () => $('preview').querySelector('.xlsx-tab.current')!.textContent === '销售')
  })

  test('点编号去掉一处、点表名换表以后,键盘还在表上:方向键是表的,Enter 放进输入框', async () => {
    click(2, 2)
    click(4, 1, { metaKey: true })
    // A press on a button leaves the focus on it (as a browser does); the redraw takes the button away.
    const badge = $('preview').querySelector<HTMLButtonElement>('.xlsx-badge[data-n="2"]')!
    badge.focus()
    badge.click()
    expect(badges()).toHaveLength(1)
    expect(document.activeElement).toBe(sheet())
    const tab = $('preview').querySelectorAll<HTMLButtonElement>('.xlsx-tab')[1]!
    tab.focus()
    tab.click()
    await until(`the sheet shown is ${'2024 预算'}`, () => $('preview').querySelector('.xlsx-tab.current')!.textContent === '2024 预算')
    expect(document.activeElement).toBe(sheet())
    expect(key(document.activeElement!, { key: 'Enter' }).defaultPrevented).toBe(true)
    await until('the composer was handed the picks', () => gugu.dispatch.mock.calls.length === 1)
    $('preview').querySelectorAll<HTMLButtonElement>('.xlsx-tab')[0]!.click()
    await until(`the sheet shown is ${'销售'}`, () => $('preview').querySelector('.xlsx-tab.current')!.textContent === '销售')
  })

  test('表格自己的键照旧,页面不拦:方向键挪、⌘A 整张表', () => {
    click(2, 2)
    expect(key(sheet(), { key: 'ArrowDown' }).defaultPrevented).toBe(true)
    expect(key(sheet(), { key: 'a', metaKey: true }).defaultPrevented).toBe(true)
    expect(badges()).toHaveLength(1)
    expect(gugu.dispatch).not.toHaveBeenCalled()
  })

})

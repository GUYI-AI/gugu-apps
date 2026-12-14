// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, test, vi } from 'vitest'
import { fakeSelectionBar } from './support/selectionBar'

const fixture = new Uint8Array(readFileSync(resolve(__dirname,'../app/blank.xlsx')))
const dom = (id: string) => document.getElementById(id)!
const forever = () => new Promise<ArrayBuffer>(()=>{})
test('keeps the drawn workbook and says an update is loading, then keeps it and offers retry on byte failure', async () => {
  const html = new DOMParser().parseFromString(readFileSync(resolve(__dirname,'../app/index.html'),'utf8'),'text/html')
  for (const a of html.body.attributes) document.body.setAttribute(a.name,a.value)
  document.body.innerHTML=html.body.innerHTML
  Object.defineProperty(window,'innerWidth',{configurable:true,value:390})
  window.matchMedia=vi.fn(q=>({matches:q==='(pointer: coarse)',media:q}) as MediaQueryList)
  const ref={id:'synthetic-book',chat:'synthetic-room'}
  const entry={...ref,name:'Synthetic.xlsx',suffix:'.xlsx',type:'binary',size:fixture.length,updatedAt:'2020-01-01T00:00:00Z'}
  const updated={...entry,updatedAt:'2020-01-02T00:00:00Z'}
  let change:(event:{kind:'entries',entries:typeof updated[],gone:string[]})=>void=()=>{}
  let handTo:(ctx:Record<string,unknown>)=>void=()=>{}
  let rejectRead:(error:Error)=>void=()=>{}
  const read=vi.fn<()=>Promise<ArrayBuffer>>().mockImplementation(()=>forever())
  const closeOld=vi.fn(),closeNew=vi.fn()
  const open=vi.fn()
    .mockResolvedValueOnce({entry,type:'binary',close:closeOld,blob:async()=>({arrayBuffer:async()=>fixture.slice().buffer})})
    .mockResolvedValueOnce({entry:updated,type:'binary',close:closeNew,blob:async()=>({arrayBuffer:read})})
  read.mockImplementationOnce(()=>new Promise((_ok,no)=>{ rejectRead=no }))
  const selectionBar=fakeSelectionBar()
  const ctx={file:ref,chat:{id:ref.chat},locale:'en',capabilities:['files:read']}
  const host={getContext:async()=>ctx,onContextChanged:(cb:typeof handTo)=>{handTo=cb},onLink:()=>{},setTabTitle:async()=>{},
    files:{showSelectionBar:selectionBar.show,open,onChanged:(_place:unknown, cb:typeof change)=>{change=cb;return ()=>{}}}}
  Object.assign(globalThis,{gugu:host});Object.assign(window,{gugu:host})
  // @ts-expect-error standalone packaged browser JavaScript
  await import('../app/app.js')
  await vi.waitFor(()=>expect(document.body.dataset.state).toBe('doc'),{timeout:3000})
  expect(document.body.classList.contains('fingers')).toBe(true)
  expect(selectionBar.shown()).toBe(false)
  const drawn=dom('preview').firstElementChild
  expect(drawn).not.toBeNull()
  expect(dom('banner').hidden).toBe(true)

  change({kind:'entries',entries:[updated],gone:[]})
  await vi.waitFor(()=>expect(read).toHaveBeenCalledOnce(),{timeout:2000})
  expect(dom('preview').firstElementChild).toBe(drawn)
  expect(dom('banner').getAttribute('role')).toBe('status')
  const whileReading=dom('banner').textContent
  const hiddenWhileReading=dom('banner').hidden

  rejectRead(new Error('synthetic byte read failed'))
  await vi.waitFor(()=>expect(dom('banner').textContent).toContain('synthetic byte read failed'),{timeout:2000})
  expect(dom('preview').firstElementChild).toBe(drawn)
  expect(dom('banner').querySelector('button')?.textContent).toBe('Open the new version')
  expect(closeOld).not.toHaveBeenCalled()
  expect(closeNew).toHaveBeenCalledOnce()
  expect(open).toHaveBeenCalledTimes(2)
  handTo({...ctx,file:null})
  await vi.waitFor(()=>expect(document.body.dataset.state).toBe('message'),{timeout:2000})
  expect(dom('preview').childElementCount).toBe(0)
  expect(dom('doc-message').textContent).toContain('Open a deck')

  // Red on 0.6.6: a pending read silently shows the old workbook until it fails.
  expect(hiddenWhileReading).toBe(false)
  expect(whileReading).toContain('Showing the current version while the new one opens')
})

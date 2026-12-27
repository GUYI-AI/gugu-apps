// @vitest-environment jsdom
// The panel gives the space back to the document for every input device.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, test } from 'vitest'

const css = readFileSync(resolve(__dirname, '../app/style.css'), 'utf8')

test('演示稿恢复普通页边距', () => {
  document.head.innerHTML = `<style>${css}</style>`
  document.body.innerHTML = '<article id="preview" class="preview"><div class="pptx-deck"></div></article>'
  const panel = document.querySelector<HTMLElement>('.preview')!
  const deck = document.querySelector<HTMLElement>('.pptx-deck')!
  // Under the last slide: the panel's own bottom padding plus the deck's.
  const room = () => parseFloat(getComputedStyle(panel).paddingBottom || '0') + parseFloat(getComputedStyle(deck).paddingBottom || '0')
  document.body.classList.remove('fingers')
  const mouse = room()
  document.body.classList.add('fingers')
  const finger = room()
  expect(mouse).toBe(finger)
  expect(mouse).toBeLessThanOrEqual(14)
})

test('表格也一样:底下留的空、工作表标签的高矮,两种布局一样大 —— 换手的那一下表格的高度不变', () => {
  document.head.innerHTML = `<style>${css}</style>`
  document.body.innerHTML = '<article id="preview" class="preview xlsx-host"><div class="xlsx-book"><div class="xlsx-tabs"><button class="xlsx-tab">销售</button></div></div></article>'
  const panel = document.querySelector<HTMLElement>('.preview')!
  const tab = document.querySelector<HTMLElement>('.xlsx-tab')!
  const read = () => [getComputedStyle(panel).paddingBottom, getComputedStyle(tab).paddingTop, getComputedStyle(tab).paddingBottom]
  document.body.classList.remove('fingers')
  const mouse = read()
  document.body.classList.add('fingers')
  expect(read()).toEqual(mouse)
  expect(mouse[0]).toBe('0px')
})

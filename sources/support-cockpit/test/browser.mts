import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdir, readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { officialStore, officialPalette, officialBrowser } from './official-host.mts'
import { INDEX } from '../app/model.js'
import { AGENT_A, AGENT_B, CHAT, MESSAGE_LINK, base, event, first, groupFirst, message, pushed } from './fixture.js'

test('Chromium: two tools drive the real App page live at desktop light, dark and phone widths', async () => {
  const host = await officialStore()
  const palette = await officialPalette()
  const html = (await readFile('app/index.html', 'utf8')).replace('<head>', '<head><link rel="stylesheet" href="/host.css">')
  const served = new Map([
    ['/', ['text/html; charset=utf-8', html]],
    ['/host.css', ['text/css; charset=utf-8', palette]],
    ...await Promise.all(['style.css', 'app.js', 'model.js'].map(async name =>
      ['/' + name, [name.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8', await readFile('app/' + name, 'utf8')]])),
  ])
  const server = createServer((request, response) => {
    const file = served.get(request.url ?? '')
    if (!file) { response.writeHead(404).end(); return }
    response.writeHead(200, { 'Content-Type': file[0], 'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'" })
    response.end(file[1])
  })
  const pages = new Set<any>(), forwards: Array<Promise<unknown>> = []
  const links: string[] = []
  const problems: string[] = []
  const notify = (id: string) => {
    for (const page of pages) {
      const data = host.store.view(id)
      forwards.push(page.evaluate(({ id, data }) => (window as any).fixtureUpdate(id, data), { id, data }))
    }
  }
  host.store.subscribers.add(notify)
  const flush = async () => { await Promise.all(forwards.splice(0)) }
  const write = (input: object, actor = AGENT_A) => host.call('sync', input as Record<string, unknown>, actor)
  let browser
  try {
    const dm = await write(first)
    await write(groupFirst, AGENT_B)
    const container = host.store.filesInFixture().find((file: {name: string}) => file.name === INDEX)!
    await new Promise<void>((resolve, reject) => { server.once('error', reject).listen(0, '127.0.0.1', resolve) })
    const { port } = server.address() as { port: number }
    const origin = 'http://127.0.0.1:' + port
    browser = await officialBrowser().launch({ headless: true })
    async function pageFor(width: number, height: number, theme: 'light' | 'dark', phone = false) {
      const page = await browser!.newPage({ viewport: { width, height }, colorScheme: theme, hasTouch: phone, isMobile: phone, locale: 'zh-CN', timezoneId: 'Asia/Shanghai' })
      page.on('pageerror', (error: Error) => problems.push(error.message))
      await page.route('**/*', (route: any) => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort())
      await page.exposeFunction('fixtureRead', (id: string) => host.store.view(id))
      await page.exposeFunction('fixtureLink', (url: string) => links.push(url))
      await page.exposeFunction('fixtureError', (message: string) => problems.push(message))
      page.setDefaultTimeout(5500)
      const bridge = await readFile('test/browser-bridge.js', 'utf8')
      await page.addInitScript({ content: bridge + '\ninstallFixtureGugu(' + JSON.stringify(CHAT) + ', ' + JSON.stringify(container.id) + ');' })
      await page.goto(origin + '/')
      try { await page.getByRole('button', { name: '演示商店' }).waitFor() } catch (error) {
        throw new Error('Fixture page errors: ' + JSON.stringify(problems) + '\n' + await page.locator('main').textContent(), { cause: error })
      }
      await page.evaluate(() => document.fonts.ready)
      pages.add(page)
      return page
    }

    const light = await pageFor(960, 650, 'light')
    const shopButton = () => light.getByRole('button', { name: '演示商店' })
    const messageRows = light.locator('#messages .message')
    await shopButton().click()
    await light.locator('#messages').getByText(AGENT_A.agentName, { exact: true }).waitFor()
    assert.equal(await messageRows.count(), 2)
    assert.equal(await light.locator('#events strong').textContent(), '已回复')
    await light.getByRole('button', { name: '查看咕咕消息' }).click()
    assert.deepEqual(links, [MESSAGE_LINK]) // No navigation or real messages happen in the fixture.

    await write({ ...pushed, activity: [event('engineering_conclusion', 2, '展示实施例：不含真实客户信息。')] }, AGENT_B)
    await flush()
    await light.locator('#messages .bubble').filter({ hasText: '谢谢，已经找到了！' }).waitFor()
    assert.equal(await messageRows.count(), 3)
    assert.equal(await light.locator('#owners li').count(), 2)
    assert.equal(await shopButton().locator('.pill.source').textContent(), '微信')
    assert.equal(await shopButton().locator('.pill.category').textContent(), '售后')
    assert.notEqual(await shopButton().locator('.pill.source').evaluate((element: Element) => getComputedStyle(element).backgroundColor),
      await shopButton().locator('.pill.category').evaluate((element: Element) => getComputedStyle(element).backgroundColor))
    assert.equal(await shopButton().locator('.avatars [role=img]').count(), 2)
    assert.equal(await write({ ...pushed }, AGENT_B).then(item => item.messages_added), 0)
    await flush()
    assert.equal(await messageRows.count(), 3)
    await write({ ...base, leave_owner: true, progress: 'resolved' }, AGENT_A)
    await flush()
    assert.equal(await light.locator('#owners li').count(), 1)
    await light.locator('#owners').getByText(AGENT_B.agentName, { exact: true }).waitFor()
    assert.equal(await light.locator('#events strong').count(), 2)
    assert.match(await light.locator('#messages .out').textContent(), /演示客服甲/)
    assert.equal((await host.list({ conversation: dm.conversation }, AGENT_B)).category, 'aftersales')
    await light.getByRole('button', { name: '演示协作群' }).click()
    await light.locator('#messages').getByText('演示同事甲').waitFor()
    await light.locator('#messages').getByText('演示同事乙').waitFor()
    assert.equal(await light.locator('#messages .bubble').first().textContent(), '[图片]')
    assert.equal(await light.getByRole('button', { name: '演示协作群' }).locator('.pill.category').count(), 0)

    const next = { ...base, progress: 'waiting_customer', messages: [message('shop-4', '模拟回执', 'out', '我会把这一步记进售后说明。', 4)],
      activity: [event('replied', 4, '补充了操作说明。')] }
    await write(next, AGENT_A)
    await flush()
    await shopButton().click()
    await light.locator('#messages .out').getByText(AGENT_A.agentName, { exact: true }).last().waitFor()
    await mkdir('artifacts', { recursive: true })
    await light.screenshot({ path: 'artifacts/desktop-light.png', animations: 'disabled' })
    const dark = await pageFor(960, 650, 'dark')
    await dark.locator('#messages .out').getByText(AGENT_A.agentName, { exact: true }).last().waitFor()
    await dark.screenshot({ path: 'artifacts/desktop-dark.png', animations: 'disabled' })
    for (const page of [light, dark]) {
      const bubble = await page.locator('#messages .message:not(.out) .bubble').first().evaluate((node: Element) => ({
        fill: getComputedStyle(node).backgroundColor,
        page: getComputedStyle(document.documentElement).backgroundColor,
      }))
      assert.notEqual(bubble.fill, bubble.page, 'incoming messages must be visible against the page')
      assert.notEqual(bubble.fill, 'rgba(0, 0, 0, 0)')
    }
    const phone = await pageFor(390, 844, 'light', true)
    assert.equal(await phone.locator('#conversation-list').isVisible(), true)
    assert.equal(await phone.locator('#conversation-thread').isVisible(), false)
    await phone.screenshot({ path: 'artifacts/phone-390-list.png', animations: 'disabled' })
    await phone.getByRole('button', { name: '演示商店' }).tap()
    await phone.locator('#messages .bubble').filter({ hasText: '谢谢，已经找到了！' }).waitFor()
    assert.equal(await phone.locator('#conversation-list').isVisible(), false)
    await phone.screenshot({ path: 'artifacts/phone-390-messages.png', animations: 'disabled' })
    await phone.getByRole('button', { name: '动态' }).tap()
    assert.equal(await phone.locator('#conversation-thread').isVisible(), false)
    assert.equal(await phone.locator('#conversation-activity').isVisible(), true)
    await phone.screenshot({ path: 'artifacts/phone-390-activity.png', animations: 'disabled' })
    await phone.getByRole('button', { name: '返回消息' }).tap()
    await phone.getByRole('button', { name: '返回会话' }).tap()
    assert.equal(await phone.locator('#conversation-list').isVisible(), true)
    assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth), 390)
    assert.deepEqual(problems, [])
  } catch (error) {
    if (problems.length) throw new Error('Fixture page errors: ' + JSON.stringify(problems), { cause: error })
    throw error
  } finally {
    host.store.subscribers.delete(notify)
    await browser?.close()
    await new Promise<void>(resolve => server.close(() => resolve()))
    await host.close()
  }
})

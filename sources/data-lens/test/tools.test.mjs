import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CSV, sqlite } from './fixtures.mjs'

// The host's file verbs as tools.js uses them: open by id (a binary file has blob(), a text file text), the file as it is now.
const files = new Map()
globalThis.gugu = {
  files: {
    async open({ id }) {
      const file = files.get(id)
      if (!file) throw Object.assign(new Error('gone'), { code: 'not-found' })
      const entry = { id, name: file.name, updatedAt: file.updatedAt }
      return typeof file.content === 'string'
        ? { entry, text: file.content, close() {} }
        : { entry, blob: async () => new Blob([file.content]), close() {} }
    },
  },
}
files.set('db1', { name: 'shop.sqlite', content: await sqlite(3), updatedAt: '2026-12-01T00:00:00Z' })
files.set('csv1', { name: '销售.csv', content: CSV, updatedAt: '2026-12-01T00:00:00Z' })

const tools = await import('../app/tools.js')

test('every export is a tool', () => {
  for (const [name, tool] of Object.entries(tools)) {
    assert.equal(typeof tool.run, 'function', name)
    assert.equal(tool.inputSchema.properties.file.format, 'gugu-file', name)
  }
})

test('data_schema lists tables with samples', async () => {
  const out = JSON.parse(await tools.data_schema.run({ file: 'db1' }))
  assert.equal(out.file, 'gugu-file://db1')
  assert.deepEqual(out.tables.map((t) => [t.name, t.rows]), [['customers', 2], ['orders', 3]])
  assert.equal(out.tables[1].sample.length, 3)
  assert.equal('version' in out || 'latestVersion' in out, false)
})

test('data_query reads the file as it is now: a change since the last read is read again', async () => {
  const before = JSON.parse(await tools.data_query.run({ file: 'db1', sql: 'SELECT count(*) AS n FROM orders' }))
  files.set('db1', { name: 'shop.sqlite', content: await sqlite(9), updatedAt: '2026-12-02T00:00:00Z' })
  const after = JSON.parse(await tools.data_query.run({ file: 'db1', sql: 'SELECT count(*) AS n FROM orders' }))
  assert.deepEqual([before.rows, after.rows], [[[3]], [[9]]])
  files.set('db1', { name: 'shop.sqlite', content: await sqlite(3), updatedAt: '2026-12-03T00:00:00Z' })
})

test('data_profile summarizes a whole table', async () => {
  const out = JSON.parse(await tools.data_profile.run({ file: 'db1', table: 'orders' }))
  assert.equal(out.file, 'gugu-file://db1')
  assert.equal(out.rows, 3)
  const amount = out.columns.find((c) => c.name === 'amount')
  assert.deepEqual([amount.min, amount.median, amount.max, amount.mean], [1, 11, 21, 11])
  const csv = JSON.parse(await tools.data_profile.run({ file: 'csv1' }))
  assert.deepEqual(csv.columns.find((c) => c.name === '区域').top, [['华东', 2], ['华北', 2]])
  assert.equal(csv.columns.find((c) => c.name === '金额').missing, 1)
})

test('data_card returns widget_send data naming the file, checked against the columns', async () => {
  const out = JSON.parse(await tools.data_card.run({ file: 'csv1', sql: 'SELECT 区域 AS region, sum(金额) AS total FROM t GROUP BY 1', view: { kind: 'bar', x: 'region', y: 'total', title: '各区' } }))
  assert.deepEqual(out.data, { file: 'gugu-file://csv1', sql: 'SELECT 区域 AS region, sum(金额) AS total FROM t GROUP BY 1', view: { kind: 'bar', x: 'region', y: 'total', title: '各区' } })
  assert.ok(out.bytes <= 4096)
  await assert.rejects(tools.data_card.run({ file: 'csv1', sql: 'SELECT 1 AS a', view: { kind: 'bar', x: 'a', y: 'b' } }), { code: 'bad-view' })
  await assert.rejects(tools.data_card.run({ file: 'csv1', sql: `SELECT '${'区'.repeat(1500)}' AS a` }), { code: 'too-large' })
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { dataMaintenanceTasks, jakartaDay } from '../src/shared/dataMaintenance.js'

function snapshot(checked = '2026-11-29T08:00:00Z') {
  const maintenance = Object.fromEntries(['bei', 'ihsg', 'news', 'calendar', 'intelligence', 'fundamental'].map(key => [key, { has_data: false, latest_date: null, last_import_at: null }]))
  for (const key of ['bei', 'ihsg']) maintenance[key] = { has_data: true, latest_date: '2026-11-27', last_import_at: '2026-11-28T08:00:00Z' }
  return { checked_at: checked, maintenance, providers: [] }
}
const task = (data, key) => dataMaintenanceTasks(data).find(item => item.key === key)

test('market reminders use completed trading sessions rather than weekend dates', () => {
  const data = snapshot()
  assert.equal(task(data, 'bei').needsAction, false)
  assert.equal(task(data, 'ihsg').needsAction, false)
  assert.equal(task(data, 'news').needsAction, true)
  assert.equal(task(data, 'fundamental').needsAction, false)
  assert.equal(task(data, 'ihsg').path, null)
})

test('BEI today becomes due after the existing 17:30 WIB cutoff', () => {
  assert.equal(task(snapshot('2026-11-30T10:29:00Z'), 'bei').needsAction, false)
  assert.equal(task(snapshot('2026-11-30T10:30:00Z'), 'bei').needsAction, true)
})

test('zero new articles still counts as a completed check on the Jakarta day', () => {
  const data = snapshot('2026-11-29T01:00:00Z')
  data.providers.push({ provider: 'news.manual', status: 'ok', last_success: '2026-11-28T20:00:00Z' })
  assert.equal(jakartaDay(data.providers[0].last_success), '2026-11-29')
  assert.equal(task(data, 'news').needsAction, false)
  assert.equal(task(data, 'news').status, 'Sudah dicek; belum ada data')
  data.providers[0].status = 'failed'
  data.providers[0].last_attempt = '2026-11-29T00:00:00Z'
  assert.equal(task(data, 'news').needsAction, true)
  assert.equal(task(data, 'news').tone, 'error')
})

test('future event dates do not stand in for a calendar refresh today', () => {
  const data = snapshot()
  data.maintenance.calendar = { has_data: true, latest_date: '2026-12-15', last_import_at: '2026-11-20T08:00:00Z' }
  assert.equal(task(data, 'calendar').needsAction, true)
  assert.equal(task(data, 'calendar').latestDate, '2026-12-15')
  data.providers.push({ provider: 'calendar.bi.rdg', status: 'ok', last_success: '2026-11-29T07:00:00Z' })
  assert.equal(task(data, 'calendar').needsAction, false)
})

test('import time and unsupported calendar years do not imply missing stock data', () => {
  const data = snapshot('2028-01-04T12:00:00Z')
  const row = task(data, 'bei')
  assert.equal(row.status, 'Tanggal bursa perlu diperiksa')
  assert.equal(row.needsAction, false)
  assert.deepEqual(dataMaintenanceTasks({}), [])
})

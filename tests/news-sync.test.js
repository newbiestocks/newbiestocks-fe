import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parse, compileScript } from '@vue/compiler-sfc'
import * as Vue from 'vue'
import { syncNews } from '../src/services/news.js'

function setup(bindings) {
  const { descriptor } = parse(readFileSync(new URL('../src/pages/News.vue', import.meta.url), 'utf8'))
  const compiled = compileScript(descriptor, { id:'news-sync' })
  const scope = {...Vue, onMounted(){}, useSessionStore:()=>({can:()=>true}), invalidatePage(){}, notify(){}, ...bindings}
  for (const key of Object.keys(compiled.imports)) if (!(key in scope)) scope[key] = {}
  const code = compiled.content.replace(/^import[\s\S]*?from ['"][^'"]+['"];?\s*$/gm, '').replace('export default','return')
  for (const key of Object.keys(scope)) if (!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key) || key==='default') delete scope[key]
  return new Function(...Object.keys(scope),code)(...Object.values(scope)).setup({}, {expose(){},emit(){}})
}

test('manual news sync submits once and reloads first page after success', async () => {
  let finish, submits=0
  const offsets=[]
  const model=setup({syncNews:()=>{submits++;return new Promise(resolve=>{finish=resolve})}, getNews:async offset=>{offsets.push(offset);return {data:[{id:1,title:'new'}]}}})
  model.offset.value=40
  model.keyword.value='old filter'
  const pending=model.fetchLatestNews()
  await model.fetchLatestNews()
  assert.equal(submits,1)
  assert.equal(model.syncing.value,true)
  finish({inserted:1,successful_sources:2,failed_sources:0})
  await pending
  assert.deepEqual(offsets,[0])
  assert.equal(model.offset.value,0)
  assert.equal(model.keyword.value,'')
  assert.equal(model.syncing.value,false)
})

test('manual news sync shows cooldown errors and preserves stored articles', async () => {
  const notices=[]
  const model=setup({notify:(...args)=>notices.push(args),syncNews:async()=>{throw Object.assign(new Error('Tunggu 5 menit'), {status:429})},getNews:async()=>assert.fail('must not reload on failed sync')})
  model.rows.value=[{id:1}]
  await model.fetchLatestNews()
  assert.equal(notices[0][0],'warning')
  assert.equal(notices[0][2],'Tunggu 5 menit')
  assert.equal(model.rows.value.length,1)
  assert.equal(model.syncing.value,false)
})

test('news service uses explicit POST and preserves backend error messages', async () => {
  const original=globalThis.fetch
  try {
    globalThis.fetch=async(url,options)=>{assert.equal(url,'/api/v1/news/sync');assert.equal(options.method,'POST');return {ok:false,status:429,json:async()=>({detail:'Tunggu 5 menit'})}}
    await assert.rejects(syncNews(),error=>error.status===429 && error.message==='Tunggu 5 menit')
  } finally {globalThis.fetch=original}
})


for (const failed of [0, 1]) {
  test(`news sync uses global ${failed ? 'warning' : 'success'} notification`, async () => {
    const notices=[]
    const model=setup({notify:(...args)=>notices.push(args),syncNews:async()=>({inserted:0,successful_sources:2-failed,failed_sources:failed}),getNews:async()=>({data:[]})})
    await model.fetchLatestNews()
    assert.equal(notices.length,1)
    assert.equal(notices[0][0],failed ? 'warning' : 'success')
    assert.match(notices[0][2],/0 berita baru disimpan/)
  })
}

test('failed news sync uses global error notification', async () => {
  const notices=[]
  const model=setup({notify:(...args)=>notices.push(args),syncNews:async()=>{throw Object.assign(new Error('Semua sumber gagal'),{status:503})}})
  await model.fetchLatestNews()
  assert.equal(notices[0][0],'error')
  assert.equal(model.syncing.value,false)
})

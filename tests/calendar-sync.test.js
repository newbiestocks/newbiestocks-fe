import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parse, compileScript } from '@vue/compiler-sfc'
import * as Vue from 'vue'

function setup(bindings={}) {
  const {descriptor}=parse(readFileSync(new URL('../src/pages/Calendar.vue',import.meta.url),'utf8'))
  const compiled=compileScript(descriptor,{id:'calendar-sync'})
  const scope={...Vue,onMounted(){},useSessionStore:()=>({can:()=>true}),notify(){},...bindings}
  for(const key of Object.keys(compiled.imports))if(!(key in scope))scope[key]={}
  const code=compiled.content.replace(/^import[\s\S]*?from ['"][^'"]+['"];?\s*$/gm,'').replace('export default','return')
  for(const key of Object.keys(scope))if(!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key)||key==='default')delete scope[key]
  return new Function(...Object.keys(scope),code)(...Object.values(scope)).setup({},{expose(){},emit(){}})
}

test('calendar date-only schedules never display an invented hour',()=>{
  const model=setup()
  const dateOnly=model.schedule({scheduled_date:'2026-12-15',scheduled_at:null})
  assert.match(dateOnly,/15/)
  assert.match(dateOnly,/Jam belum diumumkan/)
  assert.doesNotMatch(dateOnly,/00[.:]00/)
  assert.match(model.schedule({scheduled_at:'2026-12-15T03:00:00Z'}),/10[.:]00/)
})

test('calendar sync blocks double clicks and reloads first page',async()=>{
  let finish,called=0
  const notices=[],offsets=[]
  const model=setup({syncCalendar:()=>{called++;return new Promise(resolve=>{finish=resolve})},getCalendar:async(filters,offset)=>{offsets.push(offset);return{data:[]}},notify:(...args)=>notices.push(args)})
  model.offset.value=20
  const pending=model.fetchSchedule()
  await model.fetchSchedule()
  assert.equal(called,1)
  finish({processed:24,inserted:24,updated:0})
  await pending
  assert.deepEqual(offsets,[0])
  assert.equal(model.syncing.value,false)
  assert.equal(notices[0][0],'success')
})

test('calendar cooldown keeps existing rows and warns without retry',async()=>{
  const notices=[]
  const model=setup({syncCalendar:async()=>{throw Object.assign(new Error('Tunggu satu jam'),{status:429})},notify:(...args)=>notices.push(args)})
  model.rows.value=[{id:1}]
  await model.fetchSchedule()
  assert.equal(model.rows.value.length,1)
  assert.equal(notices[0][0],'warning')
  assert.equal(model.syncing.value,false)
})


test('calendar pagination loads later pages and resets offset for size changes',async()=>{
  const calls=[]
  const model=setup({getCalendar:async(filters,offset,size)=>{calls.push({filters:{...filters},offset,size});return{data:Array.from({length:Math.min(size,24-offset)},(_,i)=>({id:offset+i})),meta:{total:24}}}})
  model.filters.start='2026-01-01';model.filters.end='2026-12-31'
  await model.load(true)
  assert.equal(model.totalRows.value,24)
  assert.equal(model.rows.value.length,10)
  await model.changePage(10)
  assert.equal(model.offset.value,10)
  assert.equal(model.rows.value.length,10)
  model.filters.start='unsaved draft'
  await model.changePageSize(20)
  assert.equal(model.offset.value,0)
  assert.equal(model.rows.value.length,20)
  assert.deepEqual(calls.map(item=>[item.offset,item.size]),[[0,10],[10,10],[0,20]])
  assert.equal(calls[2].filters.start,'2026-01-01')
})

test('calendar transport requests filtered total and chosen page size',async()=>{
  const {getCalendar}=await import('../src/services/calendar.js')
  const previous=globalThis.fetch
  try {
    globalThis.fetch=async url=>{
      const parsed=new URL(url,'http://localhost')
      assert.equal(parsed.searchParams.get('offset'),'20')
      assert.equal(parsed.searchParams.get('limit'),'10')
      assert.equal(parsed.searchParams.get('include_total'),'true')
      assert.equal(parsed.searchParams.get('end'),'2026-12-31T17:00:00.000Z')
      return{ok:true,json:async()=>({data:[],meta:{total:24}})}
    }
    await getCalendar({start:'2026-01-01',end:'2026-12-31'},20,10)
  } finally {globalThis.fetch=previous}
})


test('calendar date and clock are separate for variable-length month names',()=>{
  const model=setup()
  const june=model.scheduleParts({scheduled_at:null,scheduled_date:'2026-06-15'})
  const august=model.scheduleParts({scheduled_at:null,scheduled_date:'2026-08-15'})
  assert.equal(june.date,'15 Juni 2026')
  assert.equal(august.date,'15 Agustus 2026')
  assert.equal(june.clock,'Jam belum diumumkan')
  assert.equal(august.clock,june.clock)
})

import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, readdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'

// Run after npm run build. Uses installed Edge; no downloads or application account.
const work = await mkdtemp(join(tmpdir(), 'newbiestocks-controls-'))
const server = await createServer({ server: { middlewareMode: true } })
let browser, socket
try {
  const [Input, Button, Select, DatePicker, Pagination] = await Promise.all(['src/components/BaseInput.vue', 'src/components/BaseButton.vue', 'src/components/BaseSelect.vue', 'src/components/market/MarketDatePicker.vue', 'src/components/BasePagination.vue'].map(async name => (await server.ssrLoadModule('/' + name)).default))
  const controls = () => h('div', { class: 'grid gap-3' }, [
    h(Input, { modelValue: '1000', 'data-check': 'input' }),
    h(Button, { 'data-check': 'button' }, () => 'Simpan'),
    h(Button, { variant: 'primary', 'data-check': 'primary' }, () => 'Utama'),
    h(Button, { size: 'compact', 'data-check': 'compact' }, () => 'Aksi'),
    h(Select, { modelValue: 'BUY', options: [{ value: 'BUY', label: 'Beli' }], 'data-check': 'select' }),
    h(DatePicker, { modelValue: '2026-11-29', 'data-check': 'date' }),
    h(Input, { multiline: true, modelValue: 'Catatan', 'data-check': 'textarea' }),
    h(Input, { disabled: true, 'data-check': 'disabled' }),
    h(Input, { 'aria-invalid': 'true', 'data-check': 'invalid' }),
  ])
  const contexts = ['plain', 'portfolio', 'trade', 'stocks', 'table']
  const app = createSSRApp({ render: () => h('div', { id: 'app' }, h('main', { class: 'app-content' }, [...contexts.map(name => h('section', { class: name === 'portfolio' ? 'portfolio-analysis-content' : name === 'stocks' ? 'stock-filter-grid' : name === 'trade' ? 'trailing-form' : '', 'data-context': name, 'data-v-ui-ebd690ca': '', 'data-v-ui-0586f399': '', 'data-v-ui-dba41292': '' }, [name === 'table' ? h('table', h('tbody', h('tr', h('td', controls())))) : controls()])), h(Pagination, { total: 945, pageSize: 10, offset: 0 })])) })
  app.component('BaseInput', Input)
  app.component('BaseButton', Button)
  const body = await renderToString(app)
  const Notice = (await server.ssrLoadModule('/src/components/GlobalNotification.vue')).default
  const notices = await server.ssrLoadModule('/src/shared/notifications.js')
  let banners = ''
  for (const type of ['success', 'error', 'warning', 'info']) {
    notices.notify(type, 'Hasil proses', '0 berita baru disimpan. 2 sumber berhasil. ' + 'Keterangan panjang tetap terbaca di layar kecil. '.repeat(5))
    notices.pauseNotification()
    banners += await renderToString(createSSRApp({ render: () => h('section', { class:'app-content', 'data-banner-context':type }, [
      h('header', [h('p','DATA LAPORAN KEUANGAN'),h('h1','Fundamental'),h('p','Metrik keuangan, periode laporan, dan sumber publikasinya.')]),
      h(Notice), h('div', { 'data-after-banner':true }, 'Konten halaman'),
    ]) }))
    notices.dismissNotification()
  }
  const css = (await readdir('dist/assets')).find(name => name.endsWith('.css'))
  const cssUrl = pathToFileURL(resolve('dist/assets', css)).href
  const tabs = await renderToString(createSSRApp({ render:()=>h('section',{class:'app-content'},h('nav', {class:'stocks-tabs grid w-max max-w-full grid-cols-2 items-stretch gap-[6px] self-start', 'data-v-ui-0586f399':'', 'data-tab-check':true},[
    h(Button,{class:'active','data-v-ui-0586f399':''},()=> 'BEI EOD'),
    h(Button,{'data-v-ui-0586f399':''},()=> 'Riwayat & Analisis'),
  ])) }))
  const stockSource = await readFile('src/pages/Stocks.vue','utf8')
  const eodClass = stockSource.match(/class="(panel stocks-table-panel[^"]*)"/)[1]
  const historyClass = stockSource.match(/class="(panel stock-filter-form[^"]*)"/)[1]
  let spacing = ''
  for (const mode of ['eod','history']) {
    const headingText = [h('p',{class:'eyebrow','data-v-ui-0586f399':''},mode==='eod'?'DATA BURSA EFEK INDONESIA':'DATA HISTORIS'),h('h2',{'data-v-ui-0586f399':''},mode==='eod'?'Ringkasan perdagangan harian':'Riwayat harga')]
    if(mode==='history') headingText.push(h('p',{'data-v-ui-0586f399':''},'Pilih saham dan rentang tanggal.'))
    const heading = mode==='eod' ? h('div',{class:'stocks-heading stocks-panel-heading','data-v-ui-0586f399':''},[h('div',{class:'history-card-heading','data-v-ui-0586f399':''},headingText)]) : h('div',{class:'history-card-heading stocks-panel-heading','data-v-ui-0586f399':''},headingText)
    spacing += await renderToString(createSSRApp({render:()=>h('main',{class:'app-content'},h('div',{class:'menu-card'},h('section',{class:'stocks-page market-data-page flex flex-col gap-[8px]', 'data-spacing-check':mode},[
      h('nav',{'data-spacing-tabs':true},'BEI EOD / Riwayat & Analisis'),
      h('section',{class:mode==='history'?'stocks-tab-content stocks-history-content':'stocks-tab-content'},[
        h('section',{class:mode==='history'?'stocks-history-section':''},[
          h('div',{class:mode==='history'?'stock-history-layout':''},[
            h(mode==='history'?'form':'section',{class:mode==='history'?historyClass:eodClass,'data-v-ui-0586f399':'','data-spacing-panel':true},[heading,h('div',{'data-panel-form':true},'Form data')])
          ])
        ])
      ])
    ])))}))
  }
  const calendarMarkup = await readFile('src/pages/Calendar.vue','utf8')
  const calendarPanelClass = calendarMarkup.match(/<section class="(panel[^"]*)"/)[1]
  const calendarTables = ['calendar','stocks'].map(mode=>`<main class="app-content"><div class="menu-card"><section class="market-data-page ${mode==='stocks'?'stocks-page':''}">${mode==='stocks'?'<section class="stocks-tab-content">':''}<section class="${mode==='stocks'?eodClass:calendarPanelClass}" data-v-ui-0586f399 data-calendar-compare="${mode}"><form class="${mode==='stocks'?'stocks-search':'market-table-filters'}" data-v-ui-0586f399><label>Filter tanggal</label></form><div class="market-table-wrap"><table><thead><tr><th data-v-ui-0586f399>Jadwal</th></tr></thead><tbody><tr><td data-v-ui-0586f399><span class="calendar-schedule"><span>15 Juni 2026</span><span>&mdash;</span><span>Jam belum diumumkan</span></span></td></tr><tr><td data-v-ui-0586f399><span class="calendar-schedule"><span>15 Agustus 2026</span><span>&mdash;</span><span>Jam belum diumumkan</span></span></td></tr></tbody></table></div></section>${mode==='stocks'?'</section>':''}</section></div></main>`).join('')
  const page = join(work, 'controls.html')
  await writeFile(page, `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${cssUrl}"></head><body>${body}${banners}${tabs}${spacing}${calendarTables}</body></html>`)
  await server.close()
  browser = spawn(process.env.CONTROL_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--allow-file-access-from-files', '--remote-debugging-port=0', `--user-data-dir=${join(work, 'profile')}`], { windowsHide: true, stdio: 'ignore' })
  let launchError
  browser.on('error', err => { launchError = err })
  let port
  for (let attempt = 0; attempt < 100; attempt++) {
    if (launchError) throw launchError
    try { port = (await readFile(join(work, 'profile', 'DevToolsActivePort'), 'utf8')).split('\n')[0]; break } catch { await new Promise(resolve => setTimeout(resolve, 100)) }
  }
  assert.ok(port, 'Browser debugging port unavailable')
  const tab = await (await fetch(`http://localhost:${port}/json/new?${encodeURIComponent(pathToFileURL(page).href)}`, { method: 'PUT' })).json()
  socket = new WebSocket(tab.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }) })
  let id = 0
  const pending = new Map()
  socket.addEventListener('message', event => { const message = JSON.parse(event.data); const task = pending.get(message.id); if (task) { pending.delete(message.id); clearTimeout(task.timer); message.error ? task.reject(Error(JSON.stringify(message.error))) : task.resolve(message.result) } })
  const send = (method, params = {}) => new Promise((resolve, reject) => { const key = ++id; const timer = setTimeout(() => { pending.delete(key); reject(Error('Browser command timed out: ' + method)) }, 10000); pending.set(key, { resolve, reject, timer }); socket.send(JSON.stringify({ id: key, method, params })) })
  await send('Page.enable')
  for (let attempt = 0; attempt < 100; attempt++) {
    const ready = await send('Runtime.evaluate', { expression: 'document.readyState === "complete" && document.styleSheets.length > 0', returnByValue: true })
    if (ready.result.value) break
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  for (const width of [375, 768, 1366, 1920]) for (const theme of ['light', 'dark']) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: false })
    const checked = await send('Runtime.evaluate', { expression: `document.documentElement.dataset.theme=${JSON.stringify(theme)}; JSON.stringify({width:innerWidth,rows:[...document.querySelectorAll('[data-context] .ui-control')].map(el=>{const c=getComputedStyle(el);return {kind:el.dataset.check||el.closest('[data-check]')?.dataset.check,context:el.closest('[data-context]').dataset.context,height:c.minHeight,border:c.borderTopWidth,style:c.borderTopStyle,padding:c.padding,font:c.fontSize,radius:c.borderRadius,opacity:c.opacity,color:c.borderTopColor}})})`, returnByValue: true })
    const result = JSON.parse(checked.result.value)
    assert.equal(result.width, width)
    assert.equal(result.rows.length, 45)
    const reference = new Map()
    for (const row of result.rows) {
      assert.equal(row.height, row.kind === 'compact' || (row.context === 'table' && ['button','primary'].includes(row.kind)) ? '26px' : row.kind === 'textarea' ? '64px' : '32px', JSON.stringify(row))
      assert.equal(row.border, '1px', JSON.stringify(row)); assert.equal(row.style, 'solid')
      if (row.kind === 'disabled') assert.equal(row.opacity, '0.55')
      if (row.kind === 'invalid') assert.equal(row.color, theme === 'dark' ? 'rgb(252, 165, 165)' : 'rgb(185, 28, 28)')
      const geometry = JSON.stringify([row.padding, row.font, row.radius])
      const key = (row.context === 'table' ? 'table-' : '') + row.kind
      if (reference.has(key)) assert.equal(geometry, reference.get(key))
      reference.set(key, geometry)
    }
    const pagination = await send('Runtime.evaluate', { expression: `JSON.stringify({text:document.querySelector('.pagination-info').textContent,pages:[...document.querySelectorAll('[aria-label^="Halaman "][aria-current], .pagination-navigation button[aria-label^="Halaman "]')].map(el=>el.getAttribute('aria-label')),overflow:document.querySelector('.table-pagination').scrollWidth>document.querySelector('.table-pagination').clientWidth,arrows:getComputedStyle(document.querySelector('.pagination-chevron')).display})`, returnByValue: true })
    const pager = JSON.parse(pagination.result.value)
    assert.ok(pager.text.includes('1–10 dari 945 data'))
    assert.equal(pager.pages.length, 7)
    assert.equal(pager.overflow, false, `pagination overflow ${width}px`)
    assert.equal(pager.arrows, width < 768 ? 'block' : 'none')
    const bannerResult = await send('Runtime.evaluate', { expression: `JSON.stringify([...document.querySelectorAll('[data-banner-context]')].map(host=>{const banner=host.querySelector('.global-notification');const box=banner.getBoundingClientRect();const style=getComputedStyle(host);return {type:host.dataset.bannerContext,fullWidth:Math.abs(box.width-(host.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)))<2,afterHeading:banner.previousElementSibling.tagName==='HEADER',beforeContent:box.bottom<=host.querySelector('[data-after-banner]').getBoundingClientRect().top,overflow:banner.scrollWidth>banner.clientWidth,role:banner.getAttribute('role'),position:getComputedStyle(banner).position}}))`, returnByValue:true })
    const bannerRows=JSON.parse(bannerResult.result.value)
    assert.equal(bannerRows.length,4)
    for (const banner of bannerRows) {
      assert.equal(banner.fullWidth,true,JSON.stringify(banner))
      assert.equal(banner.afterHeading,true)
      assert.equal(banner.beforeContent,true)
      assert.equal(banner.overflow,false,JSON.stringify(banner))
      assert.equal(banner.role,banner.type==='error'?'alert':'status')
      assert.equal(banner.position,'static')
    }
    const tabResult = await send('Runtime.evaluate', {expression:`JSON.stringify([...document.querySelectorAll('[data-tab-check] button')].map(el=>({width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height,overflow:el.scrollWidth>el.clientWidth})))`,returnByValue:true})
    const tabRows=JSON.parse(tabResult.result.value)
    assert.equal(tabRows.length,2)
    assert.equal(tabRows[0].width,tabRows[1].width)
    assert.equal(tabRows[0].height,tabRows[1].height)
    assert.equal(tabRows[0].height,32)
    assert.ok(tabRows.every(row=>!row.overflow))
    const spacingResult=await send('Runtime.evaluate',{expression:`JSON.stringify([...document.querySelectorAll('[data-spacing-check]')].map(host=>({mode:host.dataset.spacingCheck,gap:host.querySelector('[data-spacing-panel]').getBoundingClientRect().top-host.querySelector('[data-spacing-tabs]').getBoundingClientRect().bottom})))`,returnByValue:true})
    const spacingRows=JSON.parse(spacingResult.result.value)
    assert.equal(spacingRows.length,2)
    assert.equal(spacingRows[0].gap,spacingRows[1].gap,JSON.stringify(spacingRows))
    assert.equal(spacingRows[0].gap,14)
    const panelResult=await send('Runtime.evaluate',{expression:`JSON.stringify([...document.querySelectorAll('[data-spacing-panel]')].map(panel=>({padding:getComputedStyle(panel).padding,titleGap:panel.querySelector('h2').getBoundingClientRect().top-panel.querySelector('.eyebrow').getBoundingClientRect().bottom,headingGap:panel.querySelector('[data-panel-form]').getBoundingClientRect().top-panel.querySelector('.stocks-panel-heading').getBoundingClientRect().bottom})))`,returnByValue:true})
    for(const panel of JSON.parse(panelResult.result.value)) {
      assert.equal(panel.padding,'14px')
      assert.equal(panel.titleGap,4)
      assert.equal(panel.headingGap,12)
    }
    const calendarResult=await send('Runtime.evaluate',{expression:`JSON.stringify([...document.querySelectorAll('[data-calendar-compare]')].map(panel=>{const filter=getComputedStyle(panel.querySelector('form'));const cell=getComputedStyle(panel.querySelector('td'));return {mode:panel.dataset.calendarCompare,padding:getComputedStyle(panel).padding,filterTop:filter.marginTop,filterBottom:filter.marginBottom,cellPadding:cell.padding,font:cell.fontSize,lineHeight:cell.lineHeight}}))`,returnByValue:true})
    const calendarRows=JSON.parse(calendarResult.result.value)
    assert.equal(calendarRows.length,2)
    for(const row of calendarRows) {
      assert.equal(row.padding,'14px',JSON.stringify(row))
      assert.equal(row.filterTop,'16px')
      assert.equal(row.filterBottom,'8px')
      assert.equal(row.cellPadding,'6px 12px')
    }
    assert.equal(calendarRows[0].font,calendarRows[1].font)
    assert.equal(calendarRows[0].lineHeight,calendarRows[1].lineHeight)
    const separatorResult=await send('Runtime.evaluate',{expression:`JSON.stringify([...document.querySelectorAll('[data-calendar-compare]')].map(panel=>[...panel.querySelectorAll('.calendar-schedule > span:nth-child(2)')].map(el=>el.getBoundingClientRect().left)))`,returnByValue:true})
    for(const positions of JSON.parse(separatorResult.result.value)) {
      assert.equal(positions.length,2)
      assert.equal(positions[0],positions[1])
    }
    console.log(`PASS ${theme} ${width}px: ${result.rows.length} controls, FDS pagination four full-width banners equal tabs and consistent tab-to-panel spacing`)
  }
  await send('Browser.close').catch(() => {})
} finally {
  socket?.close()
  browser?.kill()
  await server.close()
  // Only this script's mkdtemp directory is removed.
  await rm(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
}

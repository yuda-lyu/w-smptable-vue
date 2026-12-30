//e2e: 虛擬捲動(只繪製可視範圍之列, 上下以撐高列代替未顯示之列)與欄寬
//spec: README〈特點〉與元件 JSDoc: 全部列皆可捲動檢視; tbody 總高 = 列數 × 列高; 只繪製可視範圍上下各 rowBuffer 列; 欄寬依全部列之文字量測一次後固定; autoFitColumn 依比例放寬至填滿
import assert from 'assert'
import { createRequire } from 'module'
import { LAUNCH_HOOK_TIMEOUT_MS } from './tools/e2eLib.mjs'
import { pageUrl, openPage, ensureBrowser, assertNoErrors, tableInfo, visibleRows, wheelTo, spacerInfo, expectedRange, parkMouse } from './tools/e2e-setup.mjs'

let require = createRequire(import.meta.url)
let { genRows, KEYS } = require('./pages/hostData.js')

let RH = 34
let BUF = 10


//cellTexts, 依 genRows 算出第 i 列各欄應顯示之文字(null 為空字串)
function cellTexts(rows, i) {
    return KEYS.map((k) => {
        let v = rows[i][k]
        return v === null || v === undefined ? '' : String(v)
    })
}


//checkAt, 捲至 target 後驗: 可視列恰為幾何算出之範圍、各列位置與內容正確、DOM 列數有上限、撐高列高度與繪製範圍相符
async function checkAt(page, rows, target, rh, buf) {
    await wheelTo(page, target)
    let info = await tableInfo(page)
    let vis = await visibleRows(page)
    let n = rows.length
    let exp = expectedRange({ scrollTop: info.scrollTop, clientHeight: info.clientHeight, headH: info.headH, rh, n })
    assert.ok(vis.length > 0, '可視列')
    assert.deepStrictEqual([vis[0].ri, vis[vis.length - 1].ri], [exp.first, exp.last], `scrollTop ${info.scrollTop} 之可視列`)
    for (let v of vis) {
        //列之畫面位置: headH + ri*rh - scrollTop(無累積誤差)
        let y = info.headH + v.ri * rh - info.scrollTop
        assert.ok(Math.abs(v.top - y) <= 0.5, `ri ${v.ri} 之位置 ${v.top} 應為 ${y}`)
        assert.deepStrictEqual(v.cells, cellTexts(rows, v.ri), `ri ${v.ri} 之內容`)
    }
    //DOM 列數上限: 可視列數 + 上下緩衝
    let maxDom = Math.ceil(info.clientHeight / rh) + 2 * buf + 2
    assert.ok(info.nDom <= maxDom, `DOM 列數 ${info.nDom} <= ${maxDom}`)
    assert.ok(info.riMin <= exp.first && info.riMax >= exp.last, '繪製範圍涵蓋可視列')
    //撐高列: 上為 riMin*rh, 下為 (n-1-riMax)*rh
    let sp = await spacerInfo(page)
    assert.ok(Math.abs(sp.top - info.riMin * rh) <= 0.5, `上撐高 ${sp.top}`)
    assert.ok(Math.abs(sp.bottom - (n - 1 - info.riMax) * rh) <= 0.5, `下撐高 ${sp.bottom}`)
    return { info, vis }
}


async function runVirtual(n, extra = '', rh = RH, buf = BUF) {
    let ctx = await openPage(pageUrl('table.html', `?n=${n}${extra}`))
    try {
        let page = ctx.page
        let rows = genRows(n)
        await parkMouse(page)
        let tShown = await page.evaluate(() => window.__tShown)
        let i0 = await tableInfo(page)
        //tbody 總高 = 列數 × 列高; 捲動高度 = 表頭 + tbody
        assert.ok(Math.abs(i0.tbodyH - n * rh) <= 1, `tbody 總高 ${i0.tbodyH} 應為 ${n * rh}`)
        assert.ok(Math.abs(i0.scrollHeight - (i0.headH + n * rh)) <= 1, `scrollHeight ${i0.scrollHeight}`)
        assert.deepStrictEqual(i0.heads, ['序號', 'IP', '次數', '名稱', '備註'])
        let top = await checkAt(page, rows, 0, rh, buf)
        assert.strictEqual(top.info.riMin, 0)
        let midTarget = Math.round((n * rh) / 2)
        let mid = await checkAt(page, rows, midTarget, rh, buf)
        assert.ok(mid.info.scrollTop > 0)
        let bot = await checkAt(page, rows, 1e12, rh, buf)
        //到底: 最末列完整顯示於底端
        let last = bot.vis[bot.vis.length - 1]
        assert.strictEqual(last.ri, n - 1)
        assert.ok(Math.abs(last.top + rh - bot.info.clientHeight) <= 0.5, '最末列下緣貼齊可視範圍底端')
        //欄寬捲動前後不變
        assert.deepStrictEqual(mid.info.colW, i0.colW)
        assert.deepStrictEqual(bot.info.colW, i0.colW)
        //最長文字(最末列之備註)未被截斷
        let trunc = await page.evaluate(() => {
            let tr = document.querySelector('#t .wst-scroller tbody tr.wst-row:last-of-type')
            return Array.from(tr.querySelectorAll('.wst-cell')).map((c) => c.scrollWidth - c.clientWidth)
        })
        assert.ok(trunc.every((d) => d <= 0), `末列各格未截斷 ${trunc}`)
        assertNoErrors(ctx)
        return { tShown, info: i0, mid: mid.info, bot: bot.info }
    }
    finally {
        await ctx.close()
    }
}


describe('e2e-virtual', function() {

    before(async function() {
        this.timeout(LAUNCH_HOOK_TIMEOUT_MS)
        await ensureBrowser()
    })

    it('EV1 5,000 列: 頂端、中段、底端之可視列位置與內容正確, DOM 列數有上限, 欄寬不變', async function() {
        let r = await runVirtual(5000)
        console.log(`      [EV1] tShown=${r.tShown.toFixed(1)}ms colW=${JSON.stringify(r.info.colW)} nDom(top/mid/bot)=${r.info.nDom}/${r.mid.nDom}/${r.bot.nDom}`)
    })

    it('EV2 100,000 列: 同上(tbody 總高 3,400,000px)', async function() {
        let r = await runVirtual(100000)
        assert.strictEqual(r.info.tbodyH, 3400000)
        console.log(`      [EV2] tShown=${r.tShown.toFixed(1)}ms colW=${JSON.stringify(r.info.colW)} nDom(top/mid/bot)=${r.info.nDom}/${r.mid.nDom}/${r.bot.nDom}`)
    })

    it('EV3 rowHeight 24: 每列高 24, 總高與可視範圍依 24 計算', async function() {
        await runVirtual(2000, '&rh=24', 24)
        let ctx = await openPage(pageUrl('table.html', '?n=2000&rh=24'))
        try {
            let hs = await ctx.page.evaluate(() => Array.from(document.querySelectorAll('#t .wst-scroller tbody tr.wst-row')).map((tr) => tr.getBoundingClientRect().height))
            assert.ok(hs.length > 0 && hs.every((h) => Math.abs(h - 24) <= 0.01), `列高 ${hs}`)
        }
        finally {
            await ctx.close()
        }
    })

    it('EV4 autoFitColumn: 欄寬合計不足容器寬時依比例放寬至恰等於容器寬; 未設時維持內容寬', async function() {
        let a = await openPage(pageUrl('table.html', '?n=200&w=1200&af=1'))
        let b = await openPage(pageUrl('table.html', '?n=200&w=1200'))
        try {
            let ia = await tableInfo(a.page)
            let ib = await tableInfo(b.page)
            let sum = (ws) => ws.reduce((s, w) => s + w, 0)
            assert.ok(sum(ib.colW) < ib.clientWidth, `未設: 合計 ${sum(ib.colW)} < ${ib.clientWidth}`)
            assert.ok(Math.abs(sum(ia.colW) - ia.clientWidth) <= 1, `autoFit: 合計 ${sum(ia.colW)} = ${ia.clientWidth}`)
            //依比例: 各欄寬之比與內容寬之比相近(取整誤差 1px)
            let r = ia.clientWidth / sum(ib.colW)
            for (let i = 0; i < ib.colW.length - 1; i++) {
                assert.ok(Math.abs(ia.colW[i] - Math.floor(ib.colW[i] * r)) <= 1, `欄 ${i}`)
            }
            assertNoErrors(a)
            assertNoErrors(b)
        }
        finally {
            await a.close()
            await b.close()
        }
    })

    it('EV5 opt.rows 替換或增列: 捲回頂端, 總高與欄寬依新資料重算', async function() {
        let ctx = await openPage(pageUrl('table.html', '?n=3000'))
        try {
            let page = ctx.page
            await wheelTo(page, 30000)
            assert.ok((await tableInfo(page)).scrollTop > 0)
            //筆數相同之新資料: 內容高度不變(瀏覽器不會自行歸零), 仍捲回頂端
            await page.evaluate(() => {
                window.__vm.opt.rows = window.hostData.genRows(3000)
            })
            await page.waitForFunction(() => document.querySelector('#t .wst-scroller').scrollTop === 0, null, { timeout: 10000 })
            assert.strictEqual((await visibleRows(page))[0].ri, 0)
            await wheelTo(page, 30000)
            assert.ok((await tableInfo(page)).scrollTop > 0)
            //宿主改變 opt.rows(使用端之資料更新)
            await page.evaluate(() => {
                window.__vm.opt.rows = window.hostData.genRows(10)
            })
            await page.waitForFunction(() => document.querySelectorAll('#t .wst-scroller tbody tr.wst-row').length === 10)
            let i1 = await tableInfo(page)
            assert.strictEqual(i1.scrollTop, 0)
            assert.ok(Math.abs(i1.tbodyH - 10 * RH) <= 1)
            //增列(push): 同一陣列之增減亦觸發
            await page.evaluate(() => {
                window.__vm.opt.rows.push({ id: 10, ip: '10.9.9.9', cnt: 1, name: 'u-push', note: 'pushed-' + 'M'.repeat(40) })
            })
            await page.waitForFunction(() => document.querySelectorAll('#t .wst-scroller tbody tr.wst-row').length === 11)
            let i2 = await tableInfo(page)
            assert.ok(Math.abs(i2.tbodyH - 11 * RH) <= 1)
            assert.ok(i2.colW[4] > i1.colW[4], `備註欄依新增之較長文字放寬 ${i1.colW[4]} → ${i2.colW[4]}`)
            let vis = await visibleRows(page)
            assert.deepStrictEqual(vis[10].cells, ['10', '10.9.9.9', '1', 'u-push', 'pushed-' + 'M'.repeat(40)])
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('EV6 rowBuffer: 繪製範圍恰為可視列上下各 rowBuffer 列(0 時只繪製可視列; 夾於首末列)', async function() {
        let n = 3000
        let rows = genRows(n)
        for (let buf of [0, 3]) {
            let ctx = await openPage(pageUrl('table.html', `?n=${n}&buf=${buf}`))
            try {
                let page = ctx.page
                await parkMouse(page)
                for (let target of [0, 41000, 1e12]) {
                    let { info } = await checkAt(page, rows, target, RH, buf)
                    //可視列由幾何獨立算出(含上下半露之列), 繪製範圍為其上下各 buf 列
                    let exp = expectedRange({ scrollTop: info.scrollTop, clientHeight: info.clientHeight, headH: info.headH, rh: RH, n })
                    let label = `buf ${buf} scrollTop ${info.scrollTop}`
                    assert.strictEqual(info.riMin, Math.max(0, exp.first - buf), `${label} 繪製首列`)
                    assert.strictEqual(info.riMax, Math.min(n - 1, exp.last + buf), `${label} 繪製末列`)
                    assert.strictEqual(info.nDom, info.riMax - info.riMin + 1, `${label} DOM 列數`)
                }
                assertNoErrors(ctx)
            }
            finally {
                await ctx.close()
            }
        }
    })

})

//e2e: cell-render 與 head-render 兩種 slot, 及 kpCellFormat
//spec: 元件 JSDoc: cell-render 之 slot props 為 { value, valueFormatted, key, row }(valueFormatted 僅於該欄有 kpCellFormat 時給予); head-render 之 slot props 為 { value, key }, 排序圖示仍顯示於其右側;
//      kpCellFormat 作用於顯示與欄寬量測, 排序與過濾仍依原值
import assert from 'assert'
import { createRequire } from 'module'
import { LAUNCH_HOOK_TIMEOUT_MS } from './tools/e2eLib.mjs'
import { pageUrl, openPage, ensureBrowser, assertNoErrors, tableInfo, visibleRows, wheelTo, parkMouse } from './tools/e2e-setup.mjs'

let require = createRequire(import.meta.url)
let { genRows, KEYS, HEADS } = require('./pages/hostData.js')


//slotCells, 可視範圍內各列之 cell-render 內容: [列索引, [{ key, id, text }]]
async function slotCells(page) {
    let vis = await visibleRows(page)
    let ris = vis.map((v) => v.ri)
    let cells = await page.evaluate((ris) => ris.map((ri) => {
        let tr = document.querySelector(`#t .wst-scroller tbody tr.wst-row[data-ri="${ri}"]`)
        return Array.from(tr.querySelectorAll('td')).map((td) => {
            let s = td.querySelector('span.sc')
            return s ? { key: s.getAttribute('data-key'), id: s.getAttribute('data-id'), text: s.textContent } : null
        })
    }), ris)
    return { vis, cells }
}


//SUF, 宿主頁 p=format 之 kpCellFormat 所加之後綴(長於表頭文字, 使欄寬由格式化文字決定)
let SUF = ' 次/formatted'


function txt(v) {
    return v === null || v === undefined ? '' : String(v)
}


describe('e2e-slots', function() {

    before(async function() {
        this.timeout(LAUNCH_HOOK_TIMEOUT_MS)
        await ensureBrowser()
    })

    it('SL1 cell-render: 每格為 slot 內容, props 之 key、row、value 對應該格; 捲動後重用之列內容正確', async function() {
        let n = 3000
        let rows = genRows(n)
        let ctx = await openPage(pageUrl('table.html', `?n=${n}&slot=cell`))
        try {
            let page = ctx.page
            for (let target of [0, 40000, 1e9]) {
                await wheelTo(page, target)
                let { vis, cells } = await slotCells(page)
                assert.ok(vis.length > 0)
                vis.forEach((v, j) => {
                    let r = rows[v.ri]
                    assert.deepStrictEqual(cells[j], KEYS.map((k) => ({ key: k, id: String(r.id), text: `${k}=${txt(r[k])}` })), `ri ${v.ri}`)
                })
            }
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('SL2 head-render: 表頭為 slot 內容(props 之 value 為 kpHead、key 為欄位), 排序圖示仍在; 點擊 slot 內容即排序', async function() {
        let ctx = await openPage(pageUrl('table.html', '?n=200&slot=head'))
        try {
            let page = ctx.page
            let hs = await page.evaluate(() => Array.from(document.querySelectorAll('#t .wst-scroller thead th')).map((th) => {
                let b = th.querySelector('b.sh')
                return { key: b && b.getAttribute('data-key'), text: b && b.textContent, icon: !!th.querySelector('.wst-sa svg'), inBtn: !!(b && b.closest('button')) }
            }))
            assert.deepStrictEqual(hs, KEYS.map((k) => ({ key: k, text: `[${HEADS[k]}]`, icon: true, inBtn: true })))
            await page.locator('#t .wst-scroller thead th:nth-child(3) b.sh').click()
            await parkMouse(page)
            let aria = await page.evaluate(() => document.querySelector('#t .wst-scroller thead th:nth-child(3)').getAttribute('aria-sort'))
            assert.strictEqual(aria, 'ascending')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('SL3 kpCellFormat 搭配兩種 slot: cnt 之 valueFormatted 為格式化值, 他欄 valueFormatted 為 undefined', async function() {
        let n = 300
        let rows = genRows(n)
        let ctx = await openPage(pageUrl('table.html', `?n=${n}&slot=both&p=format`))
        try {
            let page = ctx.page
            let { vis, cells } = await slotCells(page)
            vis.forEach((v, j) => {
                let r = rows[v.ri]
                assert.deepStrictEqual(cells[j].map((c) => c.text), KEYS.map((k) => k === 'cnt' ? `cnt=${r.cnt}${SUF}` : `${k}=${txt(r[k])}`), `ri ${v.ri}`)
            })
            let heads = await page.evaluate(() => Array.from(document.querySelectorAll('#t b.sh')).map((b) => b.textContent))
            assert.deepStrictEqual(heads, KEYS.map((k) => `[${HEADS[k]}]`))
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('SL4 kpCellFormat(無 slot): 顯示格式化文字, 排序依原值(數值序), 欄寬含格式化文字', async function() {
        let n = 300
        let rows = genRows(n)
        let a = await openPage(pageUrl('table.html', `?n=${n}&p=format`))
        let b = await openPage(pageUrl('table.html', `?n=${n}`))
        try {
            let page = a.page
            let vis = await visibleRows(page)
            assert.deepStrictEqual(vis.map((v) => v.cells[2]), vis.map((v) => `${rows[v.ri].cnt}${SUF}`))
            await page.locator('#t .wst-scroller thead th:nth-child(3) button').click()
            await parkMouse(page)
            let ids = await page.evaluate(() => window.__vm.$refs.t.getDisplayData().map((r) => r.id))
            let exp = rows.map((r, i) => ({ r, i })).sort((x, y) => (x.r.cnt - y.r.cnt) || (x.i - y.i)).map((v) => v.r.id)
            assert.deepStrictEqual(ids, exp, '數值序(非字串序)')
            let wa = (await tableInfo(a.page)).colW[2]
            let wb = (await tableInfo(b.page)).colW[2]
            assert.ok(wa > wb, `次數欄依格式化文字放寬 ${wb} → ${wa}`)
            let over = await page.evaluate(() => Array.from(document.querySelectorAll('#t .wst-scroller tbody tr.wst-row td:nth-child(3) .wst-cell')).map((c) => c.scrollWidth - c.clientWidth))
            assert.ok(over.length > 0 && over.every((d) => d <= 0), `格式化文字未截斷 ${over}`)
            assertNoErrors(a)
            assertNoErrors(b)
        }
        finally {
            await a.close()
            await b.close()
        }
    })

})

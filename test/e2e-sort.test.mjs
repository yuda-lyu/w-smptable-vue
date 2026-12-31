//e2e: 表頭點擊排序(真滑鼠、真鍵盤)
//spec: 元件 JSDoc: 可排序欄未排序時顯示淡灰雙向箭頭、已排序顯示單向箭頭; 點擊依 sortingOrder 循環(預設 asc → desc → 不排序); 比較結果相同者維持原序; 換排序時捲回頂端;
//      kpHeadSort 為 false 之欄無排序鈕; sortChange 傳 { key, order }; sortInit 為初始排序; 自訂比較函數之簽名同 ag-grid comparator(valueA, valueB, nodeA, nodeB, isInverted)
import assert from 'assert'
import { createRequire } from 'module'
import { LAUNCH_HOOK_TIMEOUT_MS } from './tools/e2eLib.mjs'
import { pageUrl, openPage, ensureBrowser, assertNoErrors, tableInfo, visibleRows, wheelTo, parkMouse } from './tools/e2e-setup.mjs'

let require = createRequire(import.meta.url)
let { genRows } = require('./pages/hostData.js')

let PATH_NONE = 'M5 6.5 8 3.5 11 6.5M5 9.5 8 12.5 11 9.5'
let PATH_ASC = 'M3.5 10 8 5.5 12.5 10'
let PATH_DESC = 'M3.5 6 8 10.5 12.5 6'
let COLS = ['id', 'ip', 'cnt', 'name', 'note']


//expectIds, 獨立算出之穩定排序結果(比較值相同者依原序): cmpv 為兩值之比較, order 為 asc/desc/null
function expectIds(rows, cmpv, order) {
    let a = rows.map((r, i) => ({ r, i }))
    if (order === 'asc' || order === 'desc') {
        let s = order === 'asc' ? 1 : -1
        a.sort((x, y) => (s * cmpv(x.r, y.r)) || (x.i - y.i))
    }
    return a.map((v) => v.r.id)
}


async function headState(page) {
    return page.evaluate(() => Array.from(document.querySelectorAll('#t .wst-scroller thead th')).map((th) => {
        let btn = th.querySelector('button')
        let p = th.querySelector('svg path')
        return { aria: th.getAttribute('aria-sort'), btn: !!btn, on: !!(btn && btn.classList.contains('on')), d: p ? p.getAttribute('d') : null }
    }))
}


async function displayIds(page) {
    return page.evaluate(() => window.__vm.$refs.t.getDisplayData().map((r) => r.id))
}


async function clickHead(page, key) {
    let i = COLS.indexOf(key) + 1
    await page.locator(`#t .wst-scroller thead th:nth-child(${i}) button`).click()
    await parkMouse(page)
}


function events(page) {
    return page.evaluate(() => window.__ev.filter((e) => e.type === 'sortChange').map((e) => [e.key, e.order]))
}


describe('e2e-sort', function() {

    before(async function() {
        this.timeout(LAUNCH_HOOK_TIMEOUT_MS)
        await ensureBrowser()
    })

    it('ES1 預設循環 asc → desc → 不排序: 圖示、aria-sort、資料序(穩定)、換排序捲回頂端', async function() {
        let n = 5000
        let rows = genRows(n)
        let byCnt = (a, b) => a.cnt - b.cnt
        let ctx = await openPage(pageUrl('table.html', `?n=${n}`))
        try {
            let page = ctx.page
            let h0 = await headState(page)
            assert.deepStrictEqual(h0.map((h) => [h.aria, h.btn, h.on, h.d]), COLS.map(() => ['none', true, false, PATH_NONE]))
            //捲到中段後點「次數」
            await wheelTo(page, 30000)
            await clickHead(page, 'cnt')
            let i1 = await tableInfo(page)
            assert.strictEqual(i1.scrollTop, 0, '換排序捲回頂端')
            let h1 = await headState(page)
            assert.deepStrictEqual(h1[2], { aria: 'ascending', btn: true, on: true, d: PATH_ASC })
            assert.deepStrictEqual(h1.filter((h, i) => i !== 2).map((h) => [h.aria, h.d]), [0, 1, 2, 3].map(() => ['none', PATH_NONE]))
            assert.deepStrictEqual(await displayIds(page), expectIds(rows, byCnt, 'asc'))
            let vis = await visibleRows(page)
            assert.deepStrictEqual(vis.map((v) => Number(v.cells[0])), expectIds(rows, byCnt, 'asc').slice(0, vis.length), '畫面之列序')
            //再點: desc
            await clickHead(page, 'cnt')
            let h2 = await headState(page)
            assert.deepStrictEqual(h2[2], { aria: 'descending', btn: true, on: true, d: PATH_DESC })
            assert.deepStrictEqual(await displayIds(page), expectIds(rows, byCnt, 'desc'))
            //再點: 不排序(原序)
            await clickHead(page, 'cnt')
            let h3 = await headState(page)
            assert.deepStrictEqual(h3[2], { aria: 'none', btn: true, on: false, d: PATH_NONE })
            assert.deepStrictEqual(await displayIds(page), rows.map((r) => r.id))
            //改點他欄: 該欄自 asc 開始, 原欄圖示回雙向
            await clickHead(page, 'cnt')
            await clickHead(page, 'name')
            let h4 = await headState(page)
            assert.deepStrictEqual(h4.map((h) => h.aria), ['none', 'none', 'none', 'ascending', 'none'])
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('ES2 鍵盤: 自過濾框以 Tab 移至「次數」之排序鈕, Enter 排序(排序鈕為原生 button)', async function() {
        let rows = genRows(300)
        let ctx = await openPage(pageUrl('table.html', '?n=300'))
        try {
            let page = ctx.page
            await page.locator('#flt').click()
            for (let i = 0; i < 3; i++) {
                await page.keyboard.press('Tab')
            }
            let focused = await page.evaluate(() => {
                let a = document.activeElement
                let th = a.closest('th')
                return { tag: a.tagName, idx: th ? Array.from(th.parentNode.children).indexOf(th) : -1 }
            })
            assert.deepStrictEqual(focused, { tag: 'BUTTON', idx: 2 })
            await page.keyboard.press('Enter')
            assert.deepStrictEqual(await displayIds(page), expectIds(rows, (a, b) => a.cnt - b.cnt, 'asc'))
            await page.keyboard.press('Space')
            assert.deepStrictEqual(await displayIds(page), expectIds(rows, (a, b) => a.cnt - b.cnt, 'desc'))
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('ES3 kpHeadSortingOrder、kpHeadSort、sortChange: cnt 為 desc ↔ asc; 備註欄無排序鈕且點擊無作用; sortChange 依序收到 { key, order }', async function() {
        let rows = genRows(500)
        let byCnt = (a, b) => a.cnt - b.cnt
        let ctx = await openPage(pageUrl('table.html', '?n=500&p=sortcfg'))
        try {
            let page = ctx.page
            let h0 = await headState(page)
            assert.deepStrictEqual(h0[4], { aria: null, btn: false, on: false, d: null }, '備註欄無排序鈕')
            await clickHead(page, 'cnt')
            assert.deepStrictEqual(await displayIds(page), expectIds(rows, byCnt, 'desc'))
            await clickHead(page, 'cnt')
            assert.deepStrictEqual(await displayIds(page), expectIds(rows, byCnt, 'asc'))
            await clickHead(page, 'cnt')
            assert.deepStrictEqual(await displayIds(page), expectIds(rows, byCnt, 'desc'))
            //備註欄: 真點擊表頭文字, 不改變排序、不觸發 sortChange
            await page.locator('#t .wst-scroller thead th:nth-child(5)').click()
            assert.deepStrictEqual(await displayIds(page), expectIds(rows, byCnt, 'desc'))
            //預設欄 id: asc → desc → null
            await clickHead(page, 'id')
            await clickHead(page, 'id')
            await clickHead(page, 'id')
            assert.deepStrictEqual(await events(page), [['cnt', 'desc'], ['cnt', 'asc'], ['cnt', 'desc'], ['id', 'asc'], ['id', 'desc'], ['id', null]])
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('ES4 sortInit: 初始為 cnt 降冪, 再點自 desc 循環至不排序', async function() {
        let rows = genRows(500)
        let ctx = await openPage(pageUrl('table.html', '?n=500&p=sortinit'))
        try {
            let page = ctx.page
            let h0 = await headState(page)
            assert.deepStrictEqual(h0[2], { aria: 'descending', btn: true, on: true, d: PATH_DESC })
            assert.deepStrictEqual(await displayIds(page), expectIds(rows, (a, b) => a.cnt - b.cnt, 'desc'))
            let vis = await visibleRows(page)
            assert.strictEqual(vis[0].cells[2], String(Math.max.apply(null, rows.map((r) => r.cnt))))
            await clickHead(page, 'cnt')
            assert.deepStrictEqual(await displayIds(page), rows.map((r) => r.id))
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('ES6 sortInit 之 key 與 opt.keys 之型別不同(數字與其文字): 照常套用, 表頭標示該欄, 再點自 desc 循環至不排序', async function() {
        //spec: sortInit 之 key 須在 keys 內(依文字比對, 數字與其文字視為同一欄)
        for (let [keys, key] of [[[0, 1], '1'], [['0', '1'], 1]]) {
            let label = `keys ${JSON.stringify(keys)}`
            let ctx = await openPage(pageUrl('table.html', '?n=5'))
            try {
                let page = ctx.page
                await page.evaluate(async ([keys, key]) => {
                    window.__vm.opt = { keys, sortInit: { key, order: 'desc' }, rows: [['a', 2], ['b', 3], ['c', 1]] }
                    await window.__vm.$nextTick()
                    await window.__vm.$nextTick()
                }, [keys, key])
                let shown = async () => (await visibleRows(page)).map((v) => v.cells[0])
                assert.deepStrictEqual((await headState(page)).map((h) => h.aria), ['none', 'descending'], label)
                assert.deepStrictEqual(await shown(), ['b', 'a', 'c'], label)
                await page.locator('#t .wst-scroller thead th:nth-child(2) button').click()
                await parkMouse(page)
                assert.deepStrictEqual((await headState(page)).map((h) => h.aria), ['none', 'none'], label)
                assert.deepStrictEqual(await shown(), ['a', 'b', 'c'], label)
                assertNoErrors(ctx)
            }
            finally {
                await ctx.close()
            }
        }
    })

    it('ES5 自訂比較函數與 auto: 引數 5 個、nodeA/nodeB 帶 data、isInverted 於降冪為 true; auto 依字串長度後 localeCompare', async function() {
        let rows = genRows(600)
        let byOctet = (a, b) => Number(a.ip.split('.').pop()) - Number(b.ip.split('.').pop())
        let ctx = await openPage(pageUrl('table.html', '?n=600&p=methods'))
        try {
            let page = ctx.page
            await clickHead(page, 'ip')
            assert.deepStrictEqual(await displayIds(page), expectIds(rows, byOctet, 'asc'))
            let c1 = await page.evaluate(() => window.__ev.filter((e) => e.type === 'cmp'))
            assert.ok(c1.length > 0 && c1.every((e) => e.argc === 5 && e.hasData && e.inv === false), 'asc 之比較引數')
            await page.evaluate(() => {
                window.__ev = []
            })
            await clickHead(page, 'ip')
            assert.deepStrictEqual(await displayIds(page), expectIds(rows, byOctet, 'desc'))
            let c2 = await page.evaluate(() => window.__ev.filter((e) => e.type === 'cmp'))
            assert.ok(c2.length > 0 && c2.every((e) => e.argc === 5 && e.hasData && e.inv === true), 'desc 之 isInverted')
            //auto: name 皆為 7 字元, 依 localeCompare
            await clickHead(page, 'name')
            assert.deepStrictEqual(await displayIds(page), expectIds(rows, (a, b) => (a.name.length - b.name.length) || a.name.localeCompare(b.name), 'asc'))
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

})

//e2e: 空資料與過濾為空之提示文字, filterall 之過濾(真鍵盤輸入)
//spec: 元件 JSDoc: 數據為空顯示 noRowsToShow; 數據列數大於 0 而 filterall 使顯示列數為 0 時顯示 noRowsToShowFiltered(showOverlayWhenFilteredEmpty 預設 true);
//      localeText 優先於內建字典; filterall 同 w-aggrid-vue: 各列全部值串接後以 binstr 判斷是否含整串(區分大小寫, 不以空白分割); 改變時捲回頂端
import assert from 'assert'
import { createRequire } from 'module'
import { LAUNCH_HOOK_TIMEOUT_MS } from './tools/e2eLib.mjs'
import { pageUrl, openPage, ensureBrowser, assertNoErrors, tableInfo, visibleRows, wheelTo } from './tools/e2e-setup.mjs'

let require = createRequire(import.meta.url)
let { genRows, KEYS } = require('./pages/hostData.js')


//expectFiltered, 獨立算出之過濾結果: 各列全部值(依屬性序)串接(null、undefined 為空字串)後含整串者
function expectFiltered(rows, s) {
    if (s === '') {
        return rows.map((r) => r.id)
    }
    return rows.filter((r) => Object.keys(r).map((k) => (r[k] === null || r[k] === undefined ? '' : String(r[k]))).join('').indexOf(s) >= 0).map((r) => r.id)
}


async function emptyInfo(page) {
    return page.evaluate(() => {
        let e = document.querySelector('#t .wst-empty')
        let th = document.querySelector('#t .wst-scroller thead th')
        let sc = document.querySelector('#t .wst-scroller')
        if (!e) {
            return null
        }
        let b = e.getBoundingClientRect()
        let rc = sc.getBoundingClientRect()
        return { text: e.textContent, top: b.top - rc.top, headH: th ? th.getBoundingClientRect().height : 0, nTh: sc.querySelectorAll('thead th').length }
    })
}


async function typeFilter(page, s) {
    await page.locator('#flt').click()
    await page.keyboard.press('Control+A')
    await page.keyboard.press('Backspace')
    if (s !== '') {
        await page.keyboard.type(s)
    }
    await page.waitForFunction((v) => window.__vm.filterall === v, s)
}


describe('e2e-empty', function() {

    before(async function() {
        this.timeout(LAUNCH_HOOK_TIMEOUT_MS)
        await ensureBrowser()
    })

    it('EM1 數據為空: 表頭照常, 表頭下方顯示 No Rows To Show, 無資料列', async function() {
        let ctx = await openPage(pageUrl('table.html', '?p=empty'))
        try {
            let e = await emptyInfo(ctx.page)
            assert.deepStrictEqual({ text: e.text, nTh: e.nTh }, { text: 'No Rows To Show', nTh: 5 })
            assert.ok(Math.abs(e.top - e.headH) <= 0.5, '提示區自表頭下緣起')
            let info = await tableInfo(ctx.page)
            assert.strictEqual(info.nDom, 0)
            //空資料時過濾: 仍為 noRowsToShow(資料本身為空)
            await typeFilter(ctx.page, 'x')
            assert.strictEqual((await emptyInfo(ctx.page)).text, 'No Rows To Show')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('EM2 filterall(真鍵盤): 整串比對、區分大小寫、跨欄位串接; 過濾為空顯示 localeText 之自訂文字; 清除後恢復並捲回頂端', async function() {
        let n = 2000
        let rows = genRows(n)
        let ctx = await openPage(pageUrl('table.html', `?n=${n}&p=locale`))
        try {
            let page = ctx.page
            let ids = () => page.evaluate(() => window.__vm.$refs.t.getNowData().map((r) => r.id))
            await wheelTo(page, 20000)
            for (let s of ['10.0.1.5', 'u00012', '5u0000', 'n1 n2', 'U000', 'LONGEST']) {
                await typeFilter(page, s)
                let got = await ids()
                assert.deepStrictEqual(got, expectFiltered(rows, s), `filterall ${s}`)
                let info = await tableInfo(page)
                assert.strictEqual(info.scrollTop, 0, `filterall ${s}: 捲回頂端`)
                let vis = await visibleRows(page)
                assert.deepStrictEqual(vis.map((v) => Number(v.cells[0])), got.slice(0, vis.length), `filterall ${s}: 畫面之列`)
                if (got.length === 0) {
                    assert.strictEqual((await emptyInfo(page)).text, '查無符合之資料')
                }
                else {
                    assert.strictEqual(await emptyInfo(page), null)
                }
            }
            //'5u0000' 為跨欄位(cnt 之末字與 name 之首)串接命中; 'n1 n2'、'U000' 為 0 筆(不分割、區分大小寫)
            assert.ok(expectFiltered(rows, '5u0000').length > 0)
            assert.strictEqual(expectFiltered(rows, 'n1 n2').length, 0)
            assert.strictEqual(expectFiltered(rows, 'U000').length, 0)
            await typeFilter(page, '')
            assert.deepStrictEqual(await ids(), rows.map((r) => r.id))
            assert.strictEqual(await emptyInfo(page), null)
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('EM3 language zh-tw 之內建文字(未覆寫之鍵): 數據為空顯示 無資料可顯示', async function() {
        let ctx = await openPage(pageUrl('table.html', '?p=locale&n=0'))
        try {
            assert.strictEqual((await emptyInfo(ctx.page)).text, '無資料可顯示')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('EM4 getNowData 不含 keys 以外之鍵, 受 filterall 影響而不受排序影響; getDisplayData 依排序與顯示欄', async function() {
        let rows = genRows(100)
        let ctx = await openPage(pageUrl('table.html', '?n=100&p=hide'))
        try {
            let page = ctx.page
            await typeFilter(page, 'n1')
            await page.locator('#t .wst-scroller thead th:nth-child(3) button').click()
            let r = await page.evaluate(() => {
                let t = window.__vm.$refs.t
                return { now: t.getNowData(), disp: t.getDisplayData(), keys: t.getDisplayDataKeys() }
            })
            let fid = expectFiltered(rows, 'n1')
            let pick = (row, ks) => {
                let o = {}
                for (let k of ks) {
                    o[k] = row[k] === undefined ? '' : row[k]
                }
                return o
            }
            assert.deepStrictEqual(r.keys, ['id', 'ip', 'cnt', 'name'])
            assert.deepStrictEqual(r.now, fid.map((id) => pick(rows[id], KEYS)))
            let sorted = fid.map((id, i) => ({ id, i })).sort((a, b) => (rows[a.id].cnt - rows[b.id].cnt) || (a.i - b.i)).map((v) => v.id)
            assert.deepStrictEqual(r.disp, sorted.map((id) => pick(rows[id], r.keys)))
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('EM5 keys 含 \'__proto__\': 列具該自有鍵者結果保有之(值保留)、不具者結果之該鍵為列之原型; 原型皆為 Object.prototype; 不含 keys 以外之鍵, 缺鍵為空字串; 結果為深拷貝', async function() {
        //spec: getNowData、getDisplayData 之各列以 w-component-vue 之 pickRowsByKeys 提取, 鍵名為 '__proto__' 者以自有鍵寫入(README〈與 w-aggrid-vue 之差異〉); 值依序為字串、物件、null
        //spec: 列不具自有 '__proto__' 鍵時, 依 lodash get 取得其原型而寫為自有鍵(README 同條; 改前無此鍵)
        //spec: 方法之列只含 keys, 取不到之值為 ''; 回傳深拷貝(規則帳本 R9; EM4 之宿主資料各列恰含全部 keys 且值皆為原始型別, 此三項由本案驗)
        //自有鍵與原型須於頁內判定(序列化回測試端時 '__proto__' 鍵之語意不保證)
        let ctx = await openPage(pageUrl('table.html', '?p=protokey'))
        try {
            let page = ctx.page
            let r = await page.evaluate(() => {
                let t = window.__vm.$refs.t
                let desc = (rs) => rs.map((o) => {
                    let d = Object.getOwnPropertyDescriptor(o, '__proto__')
                    return {
                        keys: Object.keys(o),
                        own: Object.prototype.hasOwnProperty.call(o, '__proto__'),
                        val: d ? (d.value === Object.prototype ? 'Object.prototype' : JSON.stringify(d.value)) : 'NO-KEY',
                        protoIsObject: Object.getPrototypeOf(o) === Object.prototype,
                        id: o.id,
                        name: o.name,
                    }
                })
                let cells = Array.from(document.querySelectorAll('#t .wst-scroller tbody tr')).map((tr) => Array.from(tr.querySelectorAll('td')).map((td) => td.textContent.trim())).filter((a) => a.length > 0)
                let heads = Array.from(document.querySelectorAll('#t .wst-scroller thead th')).map((th) => th.textContent.trim())
                let now = t.getNowData()
                let disp = t.getDisplayData()
                let res = { now: desc(now), disp: desc(disp), keys: t.getDisplayDataKeys(), cells, heads }
                //深拷貝: 改回傳列之巢狀值後, 來源列與再次取得之結果不變
                //結果列不具自有 '__proto__' 鍵者(改前之行為)不改寫, 由上方 now、disp 之斷言以差異呈現
                let edit1 = (rs, x) => {
                    let d = Object.getOwnPropertyDescriptor(rs[1], '__proto__')
                    if (d && d.value) {
                        d.value.x = x
                    }
                }
                edit1(now, 99)
                edit1(disp, 98)
                let own1 = (rs) => {
                    let d = Object.getOwnPropertyDescriptor(rs[1], '__proto__')
                    return d ? JSON.stringify(d.value) : 'NO-KEY'
                }
                //來源列經 Vue 觀察, 其自有 '__proto__' 鍵為存取器: 以 Reflect.get 取值(同 row['__proto__'], 經 getter)
                res.afterEdit = { src: JSON.stringify(Reflect.get(window.__vm.opt.rows[1], '__proto__')), now: own1(t.getNowData()), disp: own1(t.getDisplayData()) }
                return res
            })
            let expect = [
                { keys: ['id', '__proto__', 'name'], own: true, val: '"v0"', protoIsObject: true, id: 'p0', name: 'n0' },
                { keys: ['id', '__proto__', 'name'], own: true, val: '{"x":1}', protoIsObject: true, id: 'p1', name: 'n1' },
                { keys: ['id', '__proto__', 'name'], own: true, val: 'null', protoIsObject: true, id: 'p2', name: '' },
                { keys: ['id', '__proto__', 'name'], own: true, val: 'Object.prototype', protoIsObject: true, id: 'p3', name: 'n3' },
            ]
            assert.deepStrictEqual(r.keys, ['id', '__proto__', 'name'])
            assert.deepStrictEqual(r.now, expect)
            assert.deepStrictEqual(r.disp, expect)
            assert.deepStrictEqual(r.afterEdit, { src: '{"x":1}', now: '{"x":1}', disp: '{"x":1}' })
            //畫面: 表頭與儲存格之顯示(null 顯示為空字串; 不具自有鍵之列依 lodash get 取得原型, 顯示為 {})
            assert.deepStrictEqual(r.heads, ['序號', 'PK', '名稱'])
            assert.deepStrictEqual(r.cells, [['p0', 'v0', 'n0'], ['p1', '{"x":1}', 'n1'], ['p2', '', ''], ['p3', '{}', 'n3']])
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

})

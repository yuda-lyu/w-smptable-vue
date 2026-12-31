//e2e: 空資料與過濾為空之提示文字, filterall 之過濾(真鍵盤輸入)
//spec: 元件 JSDoc: 數據為空顯示 noRowsToShow; 數據列數大於 0 而 filterall 使顯示列數為 0 時顯示 noRowsToShowFiltered(showOverlayWhenFilteredEmpty 預設 true);
//      localeText 優先於內建字典; filterall 同 w-aggrid-vue: 逐欄比對 opt.keys 各欄(含隱藏欄)之顯示文字(有 kpCellFormat 者為其結果), 任一欄之文字含整串者保留, keys 以外之鍵不比對, 不因相鄰兩欄之文字相接而命中(區分大小寫, 不以空白分割); 改變時捲回頂端
import assert from 'assert'
import { createRequire } from 'module'
import { LAUNCH_HOOK_TIMEOUT_MS } from './tools/e2eLib.mjs'
import { pageUrl, openPage, ensureBrowser, assertNoErrors, tableInfo, visibleRows, wheelTo } from './tools/e2e-setup.mjs'

let require = createRequire(import.meta.url)
let { genRows, KEYS } = require('./pages/hostData.js')


//expectFiltered, 獨立算出之過濾結果(未給 kpCellFormat): keys 任一欄之文字(null、undefined 為空字串)含整串者
function expectFiltered(rows, s) {
    if (s === '') {
        return rows.map((r) => r.id)
    }
    return rows.filter((r) => KEYS.some((k) => (r[k] === null || r[k] === undefined ? '' : String(r[k])).indexOf(s) >= 0)).map((r) => r.id)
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

    it('EM2 filterall(真鍵盤): 整串比對、區分大小寫、逐欄比對而不跨欄; 過濾為空顯示 localeText 之自訂文字; 清除後恢復並捲回頂端', async function() {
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
            //'5u0000' 只存在於相鄰兩欄之文字相接處(cnt 之末字與 name 之首), 不命中; 'n1 n2'、'U000' 亦為 0 筆(不分割、區分大小寫)
            assert.ok(rows.some((r) => `${r.cnt}${r.name}`.includes('5u0000')))
            assert.strictEqual(expectFiltered(rows, '5u0000').length, 0)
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

    it('EM5 keys 含 \'__proto__\': 列具該自有鍵者結果保有之(值保留)、不具者結果之該鍵為空字串; 原型皆為 Object.prototype; 不含 keys 以外之鍵, 缺鍵為空字串; 結果為深拷貝', async function() {
        //spec: getNowData、getDisplayData 之各列以 w-component-vue 之 pickRowsByKeys 提取, 鍵名為 '__proto__' 者以自有鍵寫入(README〈與 w-aggrid-vue 之差異〉); 值依序為字串、物件、null
        //spec: 列不具自有 '__proto__' 鍵時視為缺鍵, 其值為 ''(README 同條)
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
                { keys: ['id', '__proto__', 'name'], own: true, val: '""', protoIsObject: true, id: 'p3', name: 'n3' },
            ]
            assert.deepStrictEqual(r.keys, ['id', '__proto__', 'name'])
            assert.deepStrictEqual(r.now, expect)
            assert.deepStrictEqual(r.disp, expect)
            assert.deepStrictEqual(r.afterEdit, { src: '{"x":1}', now: '{"x":1}', disp: '{"x":1}' })
            //畫面: 表頭與儲存格之顯示(null 顯示為空字串; 不具自有鍵之列視為缺值, 同 getNowData, 顯示為空字串)
            assert.deepStrictEqual(r.heads, ['序號', 'PK', '名稱'])
            assert.deepStrictEqual(r.cells, [['p0', 'v0', 'n0'], ['p1', '{"x":1}', 'n1'], ['p2', '', ''], ['p3', '', 'n3']])
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('EM6 filterall 比對 opt.keys 各欄(含隱藏欄)之顯示文字: keys 以外之文字不命中; 隱藏欄命中; 有 kpCellFormat 者依其結果而非原值(回傳 null 者依原值); 物件依其顯示文字; 過濾中更換 keys、kpCellFormat 者重新比對', async function() {
        //spec: 比對範圍與文字同 w-aggrid-vue: opt.keys 各欄(含隱藏欄)之顯示文字, 與畫面同一轉換; opt.keys 以外之鍵不比對
        let ctx = await openPage(pageUrl('table.html', '?n=5'))
        try {
            let page = ctx.page
            await page.evaluate(() => {
                window.__args = {}
                window.__mk = (extra) => Object.assign({
                    keys: ['id', 'n', 'h', 'o'],
                    kpHeadHide: { h: true },
                    kpCellFormat: {
                        n: function(v, key, row, params) {
                            window.__args[[arguments.length, key, row.n === v, params].join()] = true
                            return v === 3 ? null : 'No.' + ['one', 'two'][v - 1]
                        },
                    },
                    rows: [
                        { id: 'a', n: 1, h: 'hx', o: { k: 'obj' }, x: 'ext1' },
                        { id: 'b', n: 2, h: 'hy', o: [7, 8], x: 'ext2' },
                        { id: 'c', n: 3, h: 'hz', o: null, x: 'ext3' },
                    ],
                }, extra)
                window.__vm.opt = window.__mk({})
            })
            await page.waitForFunction(() => document.querySelectorAll('#t .wst-scroller tbody tr td').length >= 9)
            let ids = () => page.evaluate(() => window.__vm.$refs.t.getNowData().map((r) => r.id))
            let shown = async () => (await visibleRows(page)).map((v) => v.cells[0])
            let cases = [
                ['ext1', []], //只存在於 keys 以外之鍵
                ['hy', ['b']], //隱藏欄
                ['No.', ['a', 'b']], ['No.two', ['b']], //格式化後之文字
                ['1', []], ['2', []], //格式化前之原值(該欄之顯示文字不含之)
                ['3', ['c']], //格式化函數回傳 null, 顯示原值
                ['"k":"obj"', ['a']], ['[7,8]', ['b']], ['object', []], //物件之顯示文字為 JSON
                ['null', []], //null 顯示為空字串
            ]
            for (let [s, exp] of cases) {
                await typeFilter(page, s)
                assert.deepStrictEqual(await ids(), exp, `filterall ${s}`)
                assert.deepStrictEqual(await shown(), exp, `filterall ${s}: 畫面之列`)
            }
            //函數之引數: (value, key, row, null), 同顯示時
            assert.deepStrictEqual(await page.evaluate(() => Object.keys(window.__args)), ['4,n,true,'])
            //過濾中更換 opt: 依新的 keys 與 kpCellFormat 重新比對
            await typeFilter(page, 'ext2')
            assert.deepStrictEqual(await ids(), [])
            let give = async (src) => {
                await page.evaluate(async (s) => {
                    window.__vm.opt = window.__mk((new Function('return ' + s))()) // eslint-disable-line no-new-func
                    await window.__vm.$nextTick()
                    await window.__vm.$nextTick()
                }, src)
                return ids()
            }
            assert.deepStrictEqual(await give('({ keys: ["id", "x"] })'), ['b'], 'x 列入 keys')
            assert.deepStrictEqual(await give('({ kpCellFormat: { n: (v) => "ext" + v } })'), ['b'], '更換 kpCellFormat')
            assert.deepStrictEqual(await give('({})'), [], '還原')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('EM8 opt.keys 之項含 \'.\': 儲存格、kpCellFormat、kpRowStyle、點擊排序、過濾與三個方法皆取列之同名欄位, 不取巢狀值; 列只有巢狀值者視為缺值', async function() {
        //spec: README〈排序與過濾〉: opt.keys 之各項為字面鍵名, 含 '.' 者取列之同名欄位, 不解析為巢狀路徑
        let ctx = await openPage(pageUrl('table.html', '?n=5'))
        try {
            let page = ctx.page
            await page.evaluate(async () => {
                window.__seen = { fmt: [], row: [] }
                window.__vm.opt = {
                    keys: ['id', 'a.b', 'c.d'],
                    kpCellFormat: {
                        'c.d': (v) => {
                            window.__seen.fmt.push(String(v))
                            return 'F' + v
                        },
                    },
                    kpRowStyle: {
                        'a.b': (v) => {
                            window.__seen.row.push(String(v))
                            return v === undefined ? { color: 'rgb(1, 2, 3)' } : { color: 'rgb(4, 5, 6)' }
                        },
                    },
                    rows: [
                        { 'id': 'r0', 'a.b': 'own2', 'a': { b: 'nest1' }, 'c.d': 1, 'c': { d: 91 } },
                        { 'id': 'r1', 'a': { b: 'nest2' }, 'c.d': 2, 'c': { d: 92 } },
                        { 'id': 'r2', 'a.b': 'own1', 'a': { b: 'nest3' }, 'c.d': 3, 'c': { d: 93 } },
                    ],
                }
                await window.__vm.$nextTick()
                await window.__vm.$nextTick()
            })
            let cells = async () => (await visibleRows(page)).map((v) => v.cells)
            let ids = () => page.evaluate(() => window.__vm.$refs.t.getNowData().map((r) => r.id))
            //顯示、格式化、列樣式
            assert.deepStrictEqual(await cells(), [['r0', 'own2', 'F1'], ['r1', '', 'F2'], ['r2', 'own1', 'F3']])
            assert.deepStrictEqual(await page.evaluate(() => Array.from(document.querySelectorAll('#t .wst-row')).map((tr) => tr.style.color)), ['rgb(4, 5, 6)', 'rgb(1, 2, 3)', 'rgb(4, 5, 6)'])
            let seen = await page.evaluate(() => window.__seen)
            assert.deepStrictEqual([Array.from(new Set(seen.fmt)).sort(), Array.from(new Set(seen.row)).sort()], [['1', '2', '3'], ['own1', 'own2', 'undefined']])
            //過濾: 同名欄位之文字命中, 巢狀值之文字不命中
            for (let [s, exp] of [['own', ['r0', 'r2']], ['nest', []], ['F2', ['r1']], ['F9', []], ['', ['r0', 'r1', 'r2']]]) {
                await typeFilter(page, s)
                assert.deepStrictEqual(await ids(), exp, `filterall ${s}`)
            }
            //排序與方法: 缺值最前, 其餘依同名欄位; 結果之鍵為 keys 之原文字, 只有巢狀值者為 ''
            await page.locator('#t .wst-scroller thead th:nth-child(2) button').click()
            let r = await page.evaluate(() => {
                let t = window.__vm.$refs.t
                return { now: t.getNowData(), disp: t.getDisplayData(), keys: t.getDisplayDataKeys() }
            })
            let [d0, d1, d2] = [{ 'id': 'r0', 'a.b': 'own2', 'c.d': 1 }, { 'id': 'r1', 'a.b': '', 'c.d': 2 }, { 'id': 'r2', 'a.b': 'own1', 'c.d': 3 }]
            assert.deepStrictEqual(r, { now: [d0, d1, d2], disp: [d1, d2, d0], keys: ['id', 'a.b', 'c.d'] })
            assert.deepStrictEqual((await cells()).map((c) => c[0]), ['r1', 'r2', 'r0'])
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('EM7 隱藏欄之 kpCellFormat 於過濾時拋錯: 該欄依原值比對, 其他欄照常, 不中斷過濾; 每份 opt 提示一次並附欄位 key', async function() {
        //spec: 函數拋錯時比對之文字同畫面(用原值)並提示一次(README kpCellFormat); 隱藏欄不顯示亦不量測欄寬, 故提示只能出自過濾
        let ctx = await openPage(pageUrl('table.html', '?n=5'))
        try {
            let page = ctx.page
            await page.evaluate(async () => {
                window.__fl = []
                window.__give = async () => {
                    window.__vm.opt = {
                        keys: ['id', 'h', 'n'],
                        kpHeadHide: { h: true },
                        kpCellFormat: {
                            h: (v) => {
                                if (v === 'hy') {
                                    throw new Error('CANARY_fmt')
                                }
                                return 'F' + v
                            },
                            n: (v) => 'No.' + v,
                        },
                        rows: [{ id: 'a', h: 'hx', n: 1 }, { id: 'b', h: 'hy', n: 2 }, { id: 'c', h: 'hz', n: 3 }],
                        funLog: (label, safe, detail) => window.__fl.push([label, safe.colKey, detail && detail.message]),
                    }
                    await window.__vm.$nextTick()
                    await window.__vm.$nextTick()
                }
                await window.__give()
            })
            let ids = () => page.evaluate(() => window.__vm.$refs.t.getNowData().map((r) => r.id))
            let logs = () => page.evaluate(() => window.__fl)
            assert.deepStrictEqual(await logs(), [], '未過濾時不呼叫隱藏欄之函數')
            let hint = ['[w-smptable-vue] opt.kpCellFormat function threw, the raw value is shown', 'h', 'CANARY_fmt']
            for (let [s, exp] of [['hy', ['b']], ['Fhz', ['c']], ['Fhy', []], ['No.', ['a', 'b', 'c']], ['No.1', ['a']]]) {
                await typeFilter(page, s)
                assert.deepStrictEqual(await ids(), exp, `filterall ${s}`)
                assert.deepStrictEqual(await logs(), [hint], `filterall ${s}: 提示一次`)
            }
            //另一份 opt: 再提示一次
            await page.evaluate(() => window.__give())
            assert.deepStrictEqual(await logs(), [hint, hint])
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

})

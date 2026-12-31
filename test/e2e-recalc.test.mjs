//e2e: opt 改為未給、filterall 之各種值、欄寬之重新量測(字型載入、重給 opt、空白字元)、總高超限之判定、無法比較之值之排序
//spec: 規則帳本 R2(欄寬)、R4(排序)、R5(過濾)、R10(opt)、R13(總高)、R15(kpColStyle); 各案註明所驗之句
import fs from 'fs'
import path from 'path'
import assert from 'assert/strict'
import { LAUNCH_HOOK_TIMEOUT_MS } from './tools/e2eLib.mjs'
import { pageUrl, openPage, ensureBrowser, assertNoErrors, visibleRows, tableInfo, wheelTo, parkMouse, colFit, testDir } from './tools/e2e-setup.mjs'
import genFont from './tools/genFont.mjs'


let PREFIX = '[w-smptable-vue]'
let LABEL_TOTAL_H = `${PREFIX} the total height of rows exceeds the browser limit, the rows beyond it can not be scrolled to`


//頁內輔助: __settle 等畫面更新完成; __setOpt 宿主更換 opt
function init() {
    window.__settle = async function() {
        await window.__vm.$nextTick()
        await window.__vm.$nextTick()
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    }
    window.__setOpt = async function(opt) {
        window.__vm.opt = opt
        await window.__settle()
    }
}


async function open(q = '?n=50', opt = {}) {
    let ctx = await openPage(pageUrl('table.html', q), { initScript: init, ...opt })
    ctx.labels = async () => (await ctx.cap.items()).map((m) => m.args[0]).filter((s) => typeof s === 'string' && s.startsWith(PREFIX))
    return ctx
}


let widths = (page) => page.evaluate(() => Array.from(document.querySelectorAll('#t .wst-scroller thead th')).map((e) => e.getBoundingClientRect().width))


describe('e2e-recalc', function() {

    before(async function() {
        this.timeout(LAUNCH_HOOK_TIMEOUT_MS)
        await ensureBrowser()
    })

    it('RC1 opt 由有效改為 null 或 undefined: 清空為初始之空白表格(無欄、無列、方法回空陣列); 再給有效者照常顯示並重新套用 sortInit; 改為無效者維持現況', async function() {
        //spec: R10 opt 未給時表格為空白, 與初始未給相同; 給了而無效時表格不更新
        let ctx = await open('?n=500&p=sortinit')
        try {
            let page = ctx.page
            let state = () => page.evaluate(() => {
                let t = window.__vm.$refs.t
                let e = document.querySelector('#t .wst-empty')
                return {
                    nTh: document.querySelectorAll('#t .wst-scroller th').length,
                    nTr: document.querySelectorAll('#t .wst-scroller tbody tr').length,
                    empty: e ? e.textContent : null,
                    now: t.getNowData().length,
                    disp: t.getDisplayData().length,
                    keys: t.getDisplayDataKeys().length,
                    scrollTop: document.querySelector('#t .wst-scroller').scrollTop,
                }
            })
            let first = () => page.evaluate(() => window.__vm.$refs.t.getDisplayData()[0].cnt)
            let blank = { nTh: 0, nTr: 0, empty: 'No Rows To Show', now: 0, disp: 0, keys: 0, scrollTop: 0 }
            await page.evaluate(() => {
                window.__opt0 = window.__vm.opt
            })
            let max = await first()
            let full = await state()
            assert.equal(full.now, 500)
            for (let v of [null, undefined]) {
                await wheelTo(page, 3000)
                await page.evaluate((x) => window.__setOpt(x === 'null' ? null : undefined), String(v))
                assert.deepEqual(await state(), blank, String(v))
                await page.evaluate(() => window.__setOpt(Object.assign({}, window.__opt0)))
                assert.deepEqual(await state(), full, `${v} 之後再給`)
                assert.equal(await first(), max, `${v} 之後再給: sortInit 重新套用`)
            }
            //無效: 維持現況
            for (let s of ['{}', '{ rows: [] }', '{ keys: ["id"] }']) {
                await page.evaluate((x) => window.__setOpt((new Function('return ' + x))()), s) // eslint-disable-line no-new-func
                assert.deepEqual(await state(), full, `無效 ${s}`)
            }
            //清空時一併還原列高與排序
            await page.evaluate(() => window.__setOpt(Object.assign({}, window.__opt0, { rowHeight: 50 })))
            await page.evaluate(() => window.__setOpt(null))
            assert.deepEqual(await page.evaluate(() => {
                let t = window.__vm.$refs.t
                return [t.rowHeight, t.sortKey, t.sortOrder === undefined]
            }), [34, null, true])
            //清空後之內部狀態同新建立而未給 opt 之元件(欄、列、排序、快取、提示之旗標皆還原)
            let [cleared, fresh] = await page.evaluate(() => {
                let ks = ['cfg', 'cols', 'filtered', 'view', 'baseWidths', 'lastSortInitSig', 'lastRows', 'lastRowsLen', 'lastKeysSig', 'hintedTotalH', 'hintedUnbounded']
                let snap = (t) => ks.map((k) => {
                    let v = t.$_st[k]
                    return `${k}: ${Array.isArray(v) ? `[${v.length}]` : String(v)}`
                }).concat(Object.keys(t.$_st.cw).map((k) => `cw.${k}: ${t.$_st.cw[k].size}`))
                let t0 = new (window.Vue.extend(window['w-smptable-vue']))().$mount()
                let r = [snap(window.__vm.$refs.t), snap(t0)]
                t0.$destroy()
                return r
            })
            assert.deepEqual(cleared, fresh)
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('RC2 filterall: null、undefined 為未給; 數字以其文字比對; 其他型別為未給並於 debug 提示一次', async function() {
        let ctx = await open('?n=300&dbg=1')
        try {
            let page = ctx.page
            let ids = (src) => page.evaluate(async (s) => {
                window.__vm.filterall = (new Function('return ' + s))() // eslint-disable-line no-new-func
                await window.__settle()
                return window.__vm.$refs.t.getNowData().map((r) => r.id)
            }, src)
            let all = Array.from({ length: 300 }, (v, i) => i)
            let hit = await ids('"257"')
            assert.ok(hit.length > 0 && hit.length < 300)
            assert.deepEqual(await ids('null'), all)
            assert.deepEqual(await ids('257'), hit, '數字同其文字')
            assert.deepEqual(await ids('undefined'), all)
            assertNoErrors(ctx)
            assert.deepEqual(await ctx.labels(), [], '以上皆不提示')
            for (let s of ['true', '["257"]', '{}', 'NaN', 'true']) {
                assert.deepEqual(await ids(s), all, s)
            }
            //屬性之型別宣告為字串與數字: 其他型別者 Vue(開發版)亦提示
            assert.ok((await ctx.cap.items()).some((m) => String(m.args[0]).includes('Invalid prop: type check failed for prop "filterall". Expected String, Number')))
            assert.deepEqual(await ctx.labels(), [`${PREFIX} invalid filterall: must be a string or a number, using default ''`])
            assert.deepEqual(ctx.pageErrors, [])
        }
        finally {
            await ctx.close()
        }
    })

    it('RC2b 初次給予即無效之 filterall 亦提示; 未給 debug 不提示', async function() {
        for (let dbg of [true, false]) {
            let ctx = await open('?n=20')
            try {
                await ctx.page.evaluate(async (d) => {
                    window.__vm.filterall = true
                    await window.__setOpt(Object.assign({}, window.__vm.opt, { debug: d }))
                }, dbg)
                assert.equal((await ctx.labels()).length, dbg ? 1 : 0)
            }
            finally {
                await ctx.close()
            }
        }
    })

    it('RC3 filterall 比對時列之欄位(keys 內, 此為隱藏欄)讀取拋錯: 該列之該欄視為空文字, 其餘欄(在該欄之前與之後者)與其他列照常比對; 每份 opt 提示一次並附欄位 key, 排序與其後之資料更換照常', async function() {
        //spec: README〈排序與過濾〉: 讀取某列之某欄即拋錯者, 該欄視為空文字, 其餘欄照常比對, 於 console 提示一次並附該欄之 key
        let ctx = await open()
        try {
            let page = ctx.page
            let r = await page.evaluate(async () => {
                let mk = () => {
                    let rows = [3, 1, 2].map((v) => ({ id: v, name: 'n' + v, zz: 'z' + v, tail: 't' + v }))
                    let get = () => {
                        throw new Error('CANARY_get')
                    }
                    Object.defineProperty(rows[1], 'zz', { enumerable: true, get })
                    return { keys: ['id', 'name', 'zz', 'tail'], kpHeadHide: { zz: true }, rows: Object.freeze(rows.map(Object.freeze)) }
                }
                await window.__setOpt(mk())
                let t = window.__vm.$refs.t
                let text = () => Array.from(document.querySelectorAll('#t .wst-row')).map((tr) => tr.innerText.trim().split(/\s+/)[1])
                let out = []
                for (let f of ['n1', 't1', 'z1', 'z', 'n']) {
                    window.__vm.filterall = f
                    await window.__settle()
                    out.push(text())
                }
                document.querySelector('#t .wst-scroller th button').click()
                await window.__settle()
                out.push(text())
                await window.__setOpt({ keys: ['id', 'name'], rows: [{ id: 8, name: 'n8' }, { id: 9, name: 'n3x' }] })
                out.push(text(), t.sortOrder)
                return out
            })
            //n1、t1: 讀取拋錯之列仍依其前後之欄命中, 不命中之列不留下; z1: 該欄視為空文字而不命中; z: 只有他列命中; n: 全部
            assert.deepEqual(r, [['n1'], ['n1'], [], ['n3', 'n2'], ['n3', 'n1', 'n2'], ['n1', 'n2', 'n3'], ['n8', 'n3x'], 'asc'])
            assert.deepEqual(await ctx.labels(), [`${PREFIX} reading the column named in colKey threw when filtering, it is treated as empty`])
            let own = (await ctx.cap.items()).filter((m) => String(m.args[0]).startsWith(PREFIX))
            assert.deepEqual(own.map((m) => m.args[1]), [{ colKey: 'zz', errType: 'Error' }], '附欄位 key 與錯誤之類別')
            assert.ok(!JSON.stringify(await ctx.cap.items()).includes('CANARY'))
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('RC3b filterall 不讀取 keys 以外之欄位: 其讀取拋錯者不影響過濾, 亦不提示', async function() {
        //spec: R5 只比對 opt.keys 各欄, opt.keys 以外之鍵不比對
        let ctx = await open()
        try {
            let r = await ctx.page.evaluate(async () => {
                let n = 0
                let rows = ['n1', 'n2', 'n3'].map((name, id) => Object.freeze(Object.defineProperty({ id, name }, 'zz', {
                    enumerable: true,
                    get: () => {
                        n++
                        throw new Error('CANARY_get')
                    },
                })))
                await window.__setOpt({ keys: ['id', 'name'], rows: Object.freeze(rows) })
                window.__vm.filterall = 'n2'
                await window.__settle()
                return { text: Array.from(document.querySelectorAll('#t .wst-row')).map((tr) => tr.innerText.trim().split(/\s+/)[1]), n }
            })
            assert.deepEqual(r, { text: ['n2'], n: 0 })
            assert.deepEqual(await ctx.labels(), [])
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('RC4 kpColStyle 之函數: 顯示與量測各欄各取一次, 捲動不重取; 讀取響應式資料者隨其改變', async function() {
        let ctx = await open('?n=2000')
        try {
            let page = ctx.page
            await page.evaluate(async () => {
                window.__calls = 0
                window.__dark = window.Vue.observable({ v: 'rgb(1, 2, 3)' })
                await window.__setOpt(Object.assign({}, window.__vm.opt, {
                    kpColStyle: {
                        ip: function() {
                            window.__calls++
                            return { color: window.__dark.v }
                        },
                    },
                }))
            })
            let info = () => page.evaluate(() => ({ calls: window.__calls, colors: Array.from(new Set(Array.from(document.querySelectorAll('#t .wst-row td[data-ci="1"]')).map((e) => getComputedStyle(e).color))) }))
            let a = await info()
            assert.deepEqual(a.colors, ['rgb(1, 2, 3)'])
            assert.equal(a.calls, 2, '量測 1 次、顯示 1 次')
            await wheelTo(page, 9000)
            assert.ok((await visibleRows(page))[0].ri > 100, '已捲動')
            assert.deepEqual(await info(), a, '捲動不重取')
            await page.evaluate(async () => {
                window.__dark.v = 'rgb(9, 8, 7)'
                await window.__settle()
            })
            assert.deepEqual(await info(), { calls: 3, colors: ['rgb(9, 8, 7)'] })
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('RC5 掛載後才載入完成之網頁字型: 載入完成後重新量測一次, 欄寬隨之改變且不截字; 銷毀後不再量測', async function() {
        //字型之各字寬恰為 2em(genFont): 欄寬由字數獨立算出
        let html = fs.readFileSync(path.join(testDir, 'pages', 'table.html'), 'utf8').replace('<style>', '<style>@font-face { font-family: wstTest; src: url("./wst-test.ttf"); } .wst-table { font-family: wstTest, Arial; }</style><style>')
        let gate = null
        let pm = new Promise((resolve) => {
            gate = resolve
        })
        let ctx = await open('?n=30', {
            route: async (page) => {
                await page.route(/\/pages\/table\.html/, (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html }))
                await page.route(/\/wst-test\.ttf$/, async (r) => {
                    await pm
                    await r.fulfill({ status: 200, contentType: 'font/ttf', headers: { 'access-control-allow-origin': '*' }, body: genFont(2000, 1800) }) //行高 2em, 高於排序圖示, 使表頭變高
                })
            },
        })
        try {
            let page = ctx.page
            let before = await widths(page)
            let headHs = () => page.evaluate(() => [window.__vm.$refs.t.headH, document.querySelector('#t .wst-scroller thead').offsetHeight])
            let h0 = await headHs()
            await page.evaluate(() => {
                let t = window.__vm.$refs.t
                let f = t.measureWidths
                window.__nMeasure = 0
                t.measureWidths = function() {
                    window.__nMeasure++
                    return f.apply(this, arguments)
                }
            })
            //捲動位置與排序於重新量測前後相同(以降冪排序並捲動後之首個繪製列為準)
            await page.locator('#t .wst-scroller thead button').first().dblclick()
            await page.locator('#t .wst-row').first().hover()
            await page.mouse.wheel(0, 600)
            let pos = () => page.evaluate(async () => {
                await window.__settle()
                return [document.querySelector('#t .wst-scroller').scrollTop, document.querySelector('#t .wst-row').innerText, document.querySelectorAll('#t th[aria-sort="descending"]').length]
            })
            await page.waitForFunction(() => document.querySelector('#t .wst-scroller').scrollTop === 600, null, { timeout: 10000 })
            let pos0 = await pos()
            assert.equal(pos0[2], 1)
            assert.equal(await page.evaluate(() => document.fonts.status), 'loading')
            gate()
            await page.waitForFunction(() => window.__nMeasure > 0, null, { timeout: 10000 })
            await page.evaluate(async () => {
                for (let i = 0; i < 5; i++) {
                    await window.__settle()
                }
            })
            assert.equal(await page.evaluate(() => window.__nMeasure), 1, '只重新量測一次(不因量測而重複)')
            assert.deepEqual(await pos(), pos0)
            let after = await widths(page)
            //name 欄: 'u000000' 共 7 字, 13px 下每字 26px; 加左右內距 20 與餘裕 2
            assert.ok(before[3] < 100, `載入前 ${before[3]}`)
            assert.equal(after[3], 7 * 26 + 22)
            //表頭高隨字型改變, 元件所記者(決定無資料文字之位置與可視範圍)同步更新
            let h1 = await headHs()
            assert.ok(h1[1] !== h0[1], `表頭高 ${h0[1]} → ${h1[1]}`)
            assert.equal(h1[0], h1[1])
            for (let c of await colFit(page)) {
                assert.equal(c.clipped, 0, '不截字')
            }
            //同一文字再次由字型事件觸發時重新量測而結果不變; 銷毀後不再量測
            let n = await page.evaluate(async () => {
                document.fonts.dispatchEvent(new Event('loadingdone'))
                document.fonts.dispatchEvent(new Event('loadingdone'))
                await window.__settle()
                let a = window.__nMeasure
                document.fonts.dispatchEvent(new Event('loadingdone'))
                window.__vm.$destroy()
                document.fonts.dispatchEvent(new Event('loadingdone'))
                await window.__settle()
                return [a, window.__nMeasure]
            })
            assert.deepEqual(n, [2, 2])
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('RC5b 瀏覽器無 document.fonts 時照常顯示; 掛載時字型載入中者, ready 完成後重新量測', async function() {
        let initScripts = {
            none: () => {
                window.__settle = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
                Object.defineProperty(document, 'fonts', { value: undefined })
            },
            ready: () => {
                window.__settle = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
                //只有 ready 而不發 loadingdone 之替身
                window.__ls = []
                let done = null
                let ready = new Promise((resolve) => {
                    done = resolve
                })
                window.__done = done
                let addEventListener = (n, f) => window.__ls.push([n, f])
                let removeEventListener = (n, f) => { //同瀏覽器: 事件名與函數皆相同者才移除
                    window.__ls = window.__ls.filter((x) => x[0] !== n || x[1] !== f)
                }
                Object.defineProperty(document, 'fonts', { value: { status: 'loading', ready, addEventListener, removeEventListener } })
            },
        }
        for (let kind of ['none', 'ready']) {
            let ctx = await open('?n=30', { initScript: initScripts[kind] })
            try {
                let r = await ctx.page.evaluate(async (k) => {
                    let t = window.__vm.$refs.t
                    let st = t.$_st
                    if (k === 'none') {
                        let nRow = document.querySelectorAll('#t .wst-row').length
                        window.__vm.$destroy()
                        return [nRow > 0]
                    }
                    let cw = st.cw
                    let n0 = window.__ls.filter((x) => x[0] === 'loadingdone').length
                    window.__done()
                    await window.__settle()
                    let b = st.cw !== cw
                    window.__vm.$destroy()
                    return [n0, b, window.__ls.length]
                }, kind)
                assert.deepEqual(r, kind === 'none' ? [true] : [1, true, 0], kind)
                assertNoErrors(ctx)
            }
            finally {
                await ctx.close()
            }
        }
    })

    it('RC6 重新給予 opt 時清空字寬快取: 宿主改字型後重給 opt 得新欄寬; 連續套用 200 種字級, 快取筆數不隨次數增加', async function() {
        let ctx = await open('?n=20')
        try {
            let page = ctx.page
            let w0 = await widths(page)
            await page.addStyleTag({ content: '#t .wst-table td { font-size: 26px; }' })
            await page.evaluate(() => window.__setOpt(Object.assign({}, window.__vm.opt)))
            let w1 = await widths(page)
            assert.ok(w1[3] > w0[3] * 1.5, `改字型後重給 opt: ${w0[3]} → ${w1[3]}`)
            for (let c of await colFit(page)) {
                assert.equal(c.clipped, 0)
            }
            let sizes = await page.evaluate(async () => {
                let st = window.__vm.$refs.t.$_st
                let rs = []
                for (let i = 0; i < 200; i++) {
                    window.__vm.opt = Object.assign({}, window.__vm.opt, { kpColStyle: { ip: () => ({ fontSize: (10 + i * 0.1) + 'px' }) } })
                    await window.__vm.$nextTick()
                    rs.push([st.cw.sig.size, st.cw.td.size, st.cw.th.size])
                }
                return rs
            })
            assert.deepEqual(sizes[199], sizes[1])
            assert.equal(sizes[199][0], 1, '只保留本次用到之簽章')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('RC7 含換行、tab、連續空格之文字: 依顯示之空白規則量測(摺為一個空格, 首尾不計), 不截字; 不摺疊之樣式以全部字元計', async function() {
        let ctx = await open('?n=5')
        try {
            let page = ctx.page
            let give = (texts) => page.evaluate(async (ts) => {
                let keys = ts.map((t, i) => 'k' + i)
                let row = {}
                let kpHead = {}
                ts.forEach((t, i) => {
                    row['k' + i] = t
                    kpHead['k' + i] = '.'
                })
                await window.__setOpt({ keys, kpHead, rows: [row], defHeadSort: false })
            }, texts)
            let raws = ['alpha\nbeta', 'alpha\r\nbeta', 'alpha\tbeta', 'alpha   beta', ' \n alpha beta \t ', 'alpha \n\n beta']
            await give(raws.concat(['alpha beta', 'a\nb\nc\nd\ne\nf\ng\nh\ni\nj', 'a b c d e f g h i j']))
            let w = await widths(page)
            for (let c of await colFit(page)) {
                assert.equal(c.clipped, 0, '不截字')
            }
            assert.deepEqual(w.slice(0, raws.length), raws.map(() => w[raws.length]), '各寫法之欄寬同一般空格')
            assert.equal(w[raws.length + 1], w[raws.length + 2])
            //表頭同規則
            await page.evaluate(() => window.__setOpt({ keys: ['a', 'b'], kpHead: { a: 'x\ny\nz\nx\ny\nz\nx\ny\nz', b: 'x y z x y z x y z' }, rows: [] }))
            let h = await widths(page)
            assert.equal(h[0], h[1])
            //宿主使儲存格不摺疊空白時, 以全部字元計
            await page.addStyleTag({ content: '#t .wst-cell { white-space: pre; }' })
            await give(['alpha          beta', 'alpha beta'])
            let p = await widths(page)
            assert.ok(p[0] > p[1] + 20, `${p[0]} ${p[1]}`)
            for (let c of await colFit(page)) {
                assert.equal(c.clipped, 0)
            }
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('RC8 總高之提示以版面計算後之實得高度判定: 瀏覽器上限較低者亦提示; 每份資料一次, 過濾後還原不重複; 小數列高、隱藏之祖先、全部欄隱藏、kpRowStyle 使列不佔版面時不提示', async function() {
        //替身: 表格之 offsetHeight 至多 17895697(較 Chromium 低之上限)
        let initScript = function() {
            window.__settle = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))))
            let d = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')
            let get = function() {
                return Math.min(d.get.call(this), 17895697)
            }
            Object.defineProperty(HTMLTableElement.prototype, 'offsetHeight', { configurable: true, get })
        }
        let ctx = await open('?n=1000&rh=20000', { initScript })
        try {
            let page = ctx.page
            assert.deepEqual(await ctx.labels(), [LABEL_TOTAL_H])
            await page.evaluate(async () => {
                for (let f of ['u000001', '', 'u000002', '']) {
                    window.__vm.filterall = f
                    await window.__settle()
                }
                window.__vm.opt = Object.assign({}, window.__vm.opt)
                await window.__settle()
            })
            assert.equal((await ctx.labels()).length, 1, '同一份資料不重複')
            await page.evaluate(async () => {
                window.__vm.opt = Object.assign({}, window.__vm.opt, { rowHeight: 19999 })
                await window.__settle()
            })
            assert.equal((await ctx.labels()).length, 2, '列高改變時再提示')
            await page.evaluate(async () => {
                window.__vm.opt = Object.assign({}, window.__vm.opt, { rows: window.__vm.opt.rows.slice() })
                await window.__settle()
            })
            assert.equal((await ctx.labels()).length, 3, '更換資料時再提示')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
        //實得之高小於所設而非因上限者皆不提示(正向證據: 各組皆確有列高小數、不佔版面之表格或列)
        let extras = {
            '?n=800': '{ kpHeadHide: { id: true, ip: true, cnt: true, name: true, note: true } }',
            '?n=801': '{ kpRowStyle: { id: (v) => (v % 2 === 1 ? { display: "none" } : {}) } }',
        }
        for (let q of ['?n=100000&rh=33.3&buf=600', '?n=3000&rh=20.01&buf=1500', '?n=100&xs=display:none', ...Object.keys(extras)]) {
            let c = await open(q)
            try {
                if (extras[q]) {
                    await c.page.evaluate((s) => window.__setOpt(Object.assign({}, window.__vm.opt, (new Function('return ' + s))())), extras[q]) // eslint-disable-line no-new-func
                    let miss = await c.page.evaluate(() => window.__vm.$refs.t.headH + window.__vm.$refs.t.n * 34 - document.querySelector('#t .wst-table').offsetHeight)
                    assert.ok(miss > 34, `${q} ${miss}`)
                }
                assert.deepEqual(await c.labels(), [], q)
            }
            finally {
                await c.close()
            }
        }
    })

    it('RC8b 總高提示之界線: 實得之高較所設少 1px 即提示(不佔版面之列與列高小數之捨去不計), 少於 1px 不提示; 只有一列一欄者亦判定, 無列者不判定', async function() {
        //替身: 表格之 offsetHeight 較實際少 __cut(px)
        let initScript = function() {
            window.__cut = 0
            window.__settle = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))))
            let d = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')
            let get = function() {
                return d.get.call(this) - window.__cut
            }
            Object.defineProperty(HTMLTableElement.prototype, 'offsetHeight', { configurable: true, get })
        }
        let ctx = await open('?n=5', { initScript })
        try {
            //[列數, 各列是否不佔版面, 少幾px, 是否提示]
            let cases = [
                [1000, false, 0, false],
                [1000, false, 10, true], //顯示中之列各扣捨去量後仍逾1px
                [1, false, 30, true],
                [0, false, 10, false],
                [5, false, 1.5, true],
                [5, false, 1, false], //扣除5列之捨去量後不足1px
                [5, true, 1, true],
                [5, true, 0.5, false],
            ]
            let n = 0
            for (let [nRow, hidden, cut, hint] of cases) {
                let name = JSON.stringify([nRow, hidden, cut])
                let hs = await ctx.page.evaluate(async ([nRow, hidden, cut]) => {
                    window.__cut = cut
                    window.__vm.opt = {
                        keys: ['id'],
                        rows: Array.from({ length: nRow }, (_, id) => ({ id })),
                        kpRowStyle: hidden ? { id: () => ({ display: 'none' }) } : {},
                    }
                    await window.__vm.$nextTick()
                    await window.__settle()
                    return Array.from(document.querySelectorAll('#t .wst-row')).map((tr) => tr.offsetHeight)
                }, [nRow, hidden, cut])
                assert.equal(hs.length > 0, nRow > 0, name)
                assert.ok(hs.every((h) => (h === 0) === hidden), `${name} ${hs}`)
                n += hint ? 1 : 0
                assert.deepEqual(await ctx.labels(), Array(n).fill(LABEL_TOTAL_H), name)
            }
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('RC9 總高超限之大量資料換成小資料後, 元件不保留舊資料列之參照', async function() {
        let ctx = await open('?n=2000&rh=20000')
        try {
            let r = await ctx.page.evaluate(async () => {
                let st = window.__vm.$refs.t.$_st
                let old = window.__vm.opt.rows
                //refs, 狀態內(至多 3 層)指向舊資料列之路徑
                let refs = () => {
                    let rs = []
                    let walk = (o, p, d) => {
                        for (let k of Object.keys(o)) {
                            let v = o[k]
                            if (v === old || v === old[0]) {
                                rs.push(p + k)
                            }
                            else if (d < 3 && v && typeof v === 'object' && !(v instanceof Node) && !(v instanceof Map) && !(v.$options)) {
                                walk(v, p + k + '.', d + 1)
                            }
                        }
                    }
                    walk(st, '', 0)
                    return rs
                }
                let a = refs().length
                await window.__setOpt({ keys: ['id'], rows: [{ id: 1 }] })
                return [a > 0, refs()]
            })
            assert.deepEqual(r, [true, []])
            assert.deepEqual(await ctx.labels(), [LABEL_TOTAL_H])
        }
        finally {
            await ctx.close()
        }
    })

    it('RC10 點表頭排序含無法比較之值(Symbol、無原型物件)或自訂比較回傳 BigInt、Symbol: 不拋錯, 排序圖示、列序、sortChange 一致, 提示一次', async function() {
        let ctx = await open()
        try {
            let page = ctx.page
            let run = (src) => page.evaluate(async (s) => {
                window.__sc = []
                await window.__setOpt(null) //清空以還原排序狀態
                let o = (new Function('return ' + s))() // eslint-disable-line no-new-func
                await window.__setOpt(Object.assign({ keys: ['v', 'id'], sortChange: (e) => window.__sc.push(e.order) }, o, { rows: Object.freeze(o.vs.map((v, id) => Object.freeze({ v, id }))) }))
                let rs = []
                for (let i = 0; i < 2; i++) {
                    document.querySelector('#t .wst-scroller th button').click()
                    await window.__settle()
                    rs.push(Array.from(document.querySelectorAll('#t .wst-row')).map((tr) => tr.lastElementChild.innerText).join(','))
                }
                return { rs, sc: window.__sc, aria: document.querySelector('#t .wst-scroller th').getAttribute('aria-sort') }
            }, src)
            let done = { sc: ['asc', 'desc'], aria: 'descending' }
            assert.deepEqual(await run('({ vs: [3, Symbol("CANARY_a"), 1, Object.create(null), 2, null] })'), { rs: ['5,2,4,0,1,3', '1,3,0,4,2,5'], ...done })
            assert.deepEqual(await run('({ vs: [3n, 10n, 2n, 9007199254740993n], kpHeadSortMethod: { v: (a, b) => a - b } })'), { rs: ['2,0,1,3', '3,1,0,2'], ...done })
            assert.equal(await page.locator('#t .wst-row').first().locator('td').first().innerText(), '9007199254740993', 'BigInt 之顯示')
            assert.deepEqual(await run('({ vs: [3, 1, 2], kpHeadSortMethod: { v: () => Symbol("CANARY_b") } })'), { rs: ['0,1,2', '0,1,2'], ...done })
            assert.deepEqual(await ctx.labels(), [
                `${PREFIX} some values of the column can not be compared, they are treated as equal`,
                `${PREFIX} opt.kpHeadSortMethod function threw, the rows are treated as equal`,
            ])
            assert.ok(!JSON.stringify(await ctx.cap.items()).includes('CANARY'))
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('RC11 autoFitColumn 之欄寬含小數: 各欄不小於放寬前, 合計等於容器寬; 放寬後可超過 defHeadMaxWidth 與 kpHeadWidth', async function() {
        let ctx = await open('?n=5&w=700')
        try {
            let page = ctx.page
            let base = { id: 100.5, ip: 90.25, cnt: 80.75, name: 120.5, note: 150.5 }
            await page.evaluate((b) => window.__setOpt(Object.assign({}, window.__vm.opt, { kpHeadWidth: b, defHeadMaxWidth: 130, autoFitColumn: true })), base)
            let w = await widths(page)
            let lim = Object.values(base).map((v) => Math.min(v, 130))
            w.forEach((v, i) => assert.ok(v >= lim[i], `第 ${i} 欄 ${v} >= ${lim[i]}`))
            assert.equal(w.reduce((a, b) => a + b, 0), (await tableInfo(page)).clientWidth)
            assert.ok(w[4] > 130, `放寬後可超過最大寬度 ${w[4]}`)
            //容器只比合計寬 3px: 各欄取整後仍不小於放寬前
            let cw = (await tableInfo(page)).clientWidth
            let near = { id: 100.6, ip: 90.6, cnt: 80.6, name: 120.6 }
            near.note = cw - 3 - 392.4
            await page.evaluate((b) => window.__setOpt(Object.assign({}, window.__vm.opt, { kpHeadWidth: b, defHeadMaxWidth: 900, autoFitColumn: true })), near)
            let v = await widths(page)
            Object.values(near).forEach((x, i) => assert.ok(v[i] >= x, `第 ${i} 欄 ${v[i]} >= ${x}`))
            assert.equal(v.reduce((a, b) => a + b, 0), cw)
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('RC12 README 所載之既定行為: 滑鼠移入之底色蓋過 kpRowStyle 之列底色而不蓋 kpColStyle 之儲存格底色; 隱藏與停用排序之欄仍可作為 sortInit 之依據', async function() {
        let ctx = await open()
        try {
            let page = ctx.page
            await parkMouse(page)
            await page.evaluate(() => window.__setOpt(Object.assign({}, window.__vm.opt, {
                kpRowStyle: { id: () => ({ backgroundColor: 'rgb(255, 0, 0)' }) },
                kpColStyle: { ip: () => ({ backgroundColor: 'rgb(0, 0, 255)' }) },
                kpHeadHide: { cnt: true },
                kpHeadSort: { cnt: false },
                sortInit: { key: 'cnt', order: 'desc' },
            })))
            let bg = () => page.evaluate(() => {
                let tr = document.querySelector('#t .wst-row')
                return [tr, tr.children[0], tr.children[1]].map((e) => getComputedStyle(e).backgroundColor)
            })
            assert.deepEqual(await bg(), ['rgb(255, 0, 0)', 'rgba(0, 0, 0, 0)', 'rgb(0, 0, 255)'])
            await page.locator('#t .wst-row td').first().hover()
            assert.deepEqual(await bg(), ['rgb(255, 0, 0)', 'rgb(248, 249, 251)', 'rgb(0, 0, 255)'])
            let r = await page.evaluate(() => {
                let t = window.__vm.$refs.t
                let by = Object.fromEntries(window.__vm.opt.rows.map((x) => [x.id, x.cnt]))
                return { keys: t.getDisplayDataKeys(), cnt: t.getDisplayData().map((x) => by[x.id]) }
            })
            assert.deepEqual(r.keys, ['id', 'ip', 'name', 'note'])
            assert.deepEqual(r.cnt, r.cnt.slice().sort((a, b) => b - a))
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('RC13 給予 opt.funLog 時, 排序、過濾、事件回呼之提示各附欄位 key(排序、過濾者)與原錯誤', async function() {
        let ctx = await open()
        try {
            let logs = await ctx.page.evaluate(async () => {
                let logs = []
                let thr = (s) => () => {
                    throw new Error(s)
                }
                let give = (extra) => window.__setOpt(Object.assign({
                    keys: ['v', 'id'],
                    rows: Object.freeze([Object.freeze({ v: Symbol('x'), id: 0 }), Object.freeze({ v: 1, id: 1 })]),
                    funLog: (label, safe, detail) => logs.push([label, safe.colKey, String(detail && detail.message ? detail.message : JSON.stringify(detail))]),
                }, extra))
                let sort = async () => {
                    document.querySelector('#t .wst-scroller th button').click()
                    await window.__settle()
                }
                await give({ sortChange: thr('e-cb') })
                await sort()
                await give({ kpHeadSortMethod: { v: thr('e-method') } })
                let row = Object.defineProperty({ v: 1, id: 0 }, 'zz', { enumerable: true, get: thr('e-get') })
                window.__vm.filterall = 'zq' //各欄皆不含, 使其比對至會拋錯之欄
                await window.__settle()
                await give({ keys: ['v', 'id', 'zz'], kpHeadHide: { zz: true }, rows: Object.freeze([Object.freeze(row)]) })
                return logs
            })
            let ls = logs.map(([label, key, detail]) => [label.replace(`${PREFIX} `, ''), key, detail])
            assert.equal(ls.length, 4, JSON.stringify(ls))
            assert.deepEqual(ls.slice(1).map((l) => l[0]), [
                'opt.sortChange function threw, the error is ignored',
                'opt.kpHeadSortMethod function threw, the rows are treated as equal',
                'reading the column named in colKey threw when filtering, it is treated as empty',
            ])
            assert.equal(ls[0][0], 'some values of the column can not be compared, they are treated as equal')
            assert.deepEqual(ls.map((l) => l[1]), ['v', undefined, 'v', 'zz'])
            assert.ok(/symbol/i.test(ls[0][2]), ls[0][2])
            assert.deepEqual(ls.slice(1).map((l) => l[2]), ['e-cb', 'e-method', 'e-get'])
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('RC14 欄位 key 為 Object.prototype 之成員名而列無該欄位: 儲存格、cell-render 之 slot props、kpRowStyle、點擊排序、過濾與三個方法皆視為缺值, 彼此一致; 列自有該欄位者依其值', async function() {
        //spec: 儲存格、排序、kpRowStyle 之取值同 getNowData、getDisplayData(w-component-vue 之 getRowValue)
        for (let slot of ['', '&slot=cell']) {
            let ctx = await open(`?n=5${slot}`)
            try {
                let page = ctx.page
                let r = await page.evaluate(async () => {
                    let seen = []
                    let logs = []
                    await window.__setOpt({
                        keys: ['id', 'constructor', 'toString'],
                        rows: Object.freeze([{ id: 'r0', constructor: 'cb' }, { id: 'r1' }, { id: 'r2', constructor: 'ca', toString: 'ts' }].map(Object.freeze)),
                        kpRowStyle: {
                            constructor: (v) => {
                                seen.push(typeof v)
                                return v === undefined ? { color: 'rgb(1, 2, 3)' } : { color: 'rgb(4, 5, 6)' }
                            },
                        },
                        funLog: (label) => logs.push(label),
                    })
                    let t = window.__vm.$refs.t
                    let snap = () => ({
                        cells: Array.from(document.querySelectorAll('#t .wst-row')).map((tr) => Array.from(tr.querySelectorAll('td')).map((td) => td.textContent.trim())),
                        colors: Array.from(document.querySelectorAll('#t .wst-row')).map((tr) => tr.style.color),
                        disp: t.getDisplayData().map((x) => ['id', 'constructor', 'toString'].map((k) => x[k])),
                    })
                    let out = { init: snap() }
                    document.querySelector('#t .wst-scroller th:nth-child(2) button').click()
                    await window.__settle()
                    out.asc = snap()
                    //過濾: 內建成員之文字(函數之原始碼)不命中
                    window.__vm.filterall = 'native code'
                    await window.__settle()
                    out.native = t.getNowData().length
                    window.__vm.filterall = 'ca'
                    await window.__settle()
                    out.ca = t.getNowData().map((x) => x.id)
                    out.seen = Array.from(new Set(seen)).sort()
                    out.logs = logs
                    return out
                })
                let lab = slot || '無 slot'
                let rows = [['r0', 'cb', ''], ['r1', '', ''], ['r2', 'ca', 'ts']]
                let colors = ['rgb(4, 5, 6)', 'rgb(1, 2, 3)', 'rgb(4, 5, 6)']
                assert.deepEqual(r.init.disp, rows, lab)
                assert.deepEqual(r.asc.disp, [rows[1], rows[2], rows[0]], lab)
                assert.deepEqual(r.init.colors, colors, lab)
                assert.deepEqual(r.asc.colors, [colors[1], colors[2], colors[0]], lab)
                if (slot === '') {
                    assert.deepEqual(r.init.cells, rows)
                    assert.deepEqual(r.asc.cells, [rows[1], rows[2], rows[0]])
                }
                else {
                    //宿主之 slot 顯示 key=value(value 為 undefined 者為空)
                    assert.deepEqual(r.init.cells, rows.map((vs) => [`id=${vs[0]}`, `constructor=${vs[1]}`, `toString=${vs[2]}`]))
                }
                assert.deepEqual([r.native, r.ca, r.seen, r.logs], [0, ['r2'], ['string', 'undefined'], []], lab)
                assertNoErrors(ctx)
            }
            finally {
                await ctx.close()
            }
        }
    })

})

//e2e: 診斷輸出(瀏覽器 console 與 funLog)與 opt 無效值之提示
//spec: 跨套件規格〈診斷輸出與遮罩〉D1、D2 與元件 JSDoc(logDetail、funLog): 診斷預設只輸出固定詞彙與鍵名, 不輸出使用端之值、錯誤訊息原文與堆疊;
//      logDetail 為 true 時輸出細節; funLog 給予時全部輸出只交給它(不寫 console); 使用端函數拋錯時提示一次且表格照常顯示
//spec: 〈輸入參數之檢測機制〉K3 與元件 JSDoc(opt.debug): opt 之無效值只在 opt.debug 恰為 true 時提示(經 wsemi getOptReader: funLog 以 (msg, { fn, reason, key }) 呼叫, 未給則 console.warn),
//      同一鍵每個行程一次(再次套用不再提示); 狀態訊息(總高超過瀏覽器上限、容器高未受限)經診斷出口, 不須 debug
import assert from 'assert'
import { createRequire } from 'module'
import { LAUNCH_HOOK_TIMEOUT_MS } from './tools/e2eLib.mjs'
import { pageUrl, openPage, ensureBrowser, assertNoErrors, tableInfo, visibleRows, parkMouse } from './tools/e2e-setup.mjs'
import { own, hasText, PREFIX } from './tools/consoleCapture.mjs'

let require = createRequire(import.meta.url)
let { genRows } = require('./pages/hostData.js')

//p=warns 之 4 種無效值(getOptReader 之訊息格式)
let WARN_LABELS = [
    `${PREFIX} invalid opt.localeText[<key>]: must be a string, using default text`,
    `${PREFIX} invalid opt.rowHeight: must be a positive number, using default 34`,
    `${PREFIX} invalid opt.kpHeadSortingOrder[<key>]: must be a non-empty array of 'asc', 'desc' or null, using default opt.defHeadSortingOrder`,
    `${PREFIX} invalid opt.sortChange: must be a function, using the default`,
]
let KEYS_MSG = `${PREFIX} invalid opt.keys: must be a non-empty array of strings or numbers, ignored`
let HEIGHT_MSG = `${PREFIX} invalid opt.height: must be a non-negative number or a valid CSS height, using default 300`
let LABEL_TOTAL_H = `${PREFIX} the total height of rows exceeds the browser limit, the rows beyond it can not be scrolled to`
let LABEL_UNBOUNDED = `${PREFIX} the table height is not limited, all rows are rendered without virtual scrolling`
let SAFE_KEYS = ['colKey', 'errType', 'errCode']


//info, getOptReader 交給 funLog 之第 2 引數
function info(key, reason = 'invalid') {
    return JSON.stringify({ fn: 'w-smptable-vue', reason, key })
}


//settle, 宿主改變 opt 或 height 後, 等元件之 watcher、重建與其後之版面計算(nextTick 內之 layout)完成
function settle(page) {
    return page.evaluate(() => new Promise((resolve) => {
        window.__vm.$nextTick(() => {
            requestAnimationFrame(() => {
                requestAnimationFrame(() => resolve())
            })
        })
    }))
}


//boxH, 捲動容器之盒高(同 e2e-style ST3 之量法; 不受水平捲軸影響)
function boxH(page) {
    return page.evaluate(() => document.querySelector('#t .wst-scroller').getBoundingClientRect().height)
}


//typeFilter, 以真鍵盤於過濾框輸入, 等宿主之 filterall 更新並等版面計算完成
async function typeFilter(page, s) {
    await page.locator('#flt').click()
    await page.keyboard.type(s)
    await page.waitForFunction((v) => window.__vm.filterall === v, s)
    await settle(page)
}


//assertOnlyOwnWarnings, opt.debug 且未給 funLog 時之 console.warn 為本套件之提示; 其餘不得有 pageerror 或 console error/warning
function assertOnlyOwnWarnings(ctx) {
    let errs = ctx.pageErrors.concat(ctx.logs.filter((m) => (m.type === 'error' || m.type === 'warning') && !m.text.startsWith(PREFIX)).map((m) => m.text))
    assert.deepStrictEqual(errs, [], 'pageerror 或非本套件之 console error/warning')
}


describe('e2e-console', function() {

    before(async function() {
        this.timeout(LAUNCH_HOOK_TIMEOUT_MS)
        await ensureBrowser()
    })

    it('EC1 opt.keys 無效: 表格不更新(無表頭、無列), state 仍轉為 shown; 未給 debug 不提示, debug 時經 funLog 提示一次, 再套用無效之 opt 不再提示', async function() {
        //未給 debug: 0 則
        let ctx = await openPage(pageUrl('table.html', '?p=invalid'))
        try {
            assert.deepStrictEqual(own(await ctx.cap.items()), [])
            let info0 = await tableInfo(ctx.page)
            assert.deepStrictEqual([info0.heads.length, info0.nDom], [0, 0])
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
        //debug: funLog 恰一則(msg, { fn, reason, key }), 不寫 console
        ctx = await openPage(pageUrl('table.html', '?p=invalid&dbg=1&log=fun'))
        try {
            let page = ctx.page
            assert.deepStrictEqual(own(await ctx.cap.items()), [])
            assert.deepStrictEqual(await page.evaluate(() => window.__logs), [{ argc: 2, label: KEYS_MSG, safe: info('keys'), detail: 'undefined' }])
            let info1 = await tableInfo(page)
            assert.deepStrictEqual([info1.heads.length, info1.nDom], [0, 0])
            //再套用無效之 opt(新物件; keys 以存取器計讀取次數, 作為已重新正規化之正向證據)
            await page.evaluate(() => {
                window.__keysReads = 0
                let o = { rows: [], debug: true, funLog: window.__vm.opt.funLog }
                Object.defineProperty(o, 'keys', {
                    enumerable: true,
                    configurable: true,
                    get: function() {
                        window.__keysReads++
                        return []
                    },
                })
                window.__vm.opt = o
            })
            await settle(page)
            assert.ok(await page.evaluate(() => window.__keysReads) >= 1, '已重新正規化')
            assert.strictEqual((await page.evaluate(() => window.__logs)).length, 1, '不再提示')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('EC2 無效之選配鍵: 無效鍵用預設值; 未給 debug 不提示; debug 時每種恰一則 console.warn(固定詞彙, 不含值); 再套用不再提示', async function() {
        let n = 300
        //未給 debug
        let ctx = await openPage(pageUrl('table.html', `?n=${n}&p=warns`))
        try {
            assert.deepStrictEqual(own(await ctx.cap.items()), [])
            //rowHeight 用預設 34
            let info0 = await tableInfo(ctx.page)
            assert.ok(Math.abs(info0.tbodyH - n * 34) <= 1)
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
        //debug, 未給 funLog: console.warn
        ctx = await openPage(pageUrl('table.html', `?n=${n}&p=warns&dbg=1`))
        try {
            let page = ctx.page
            let all = await ctx.cap.items()
            let items = own(all)
            assert.deepStrictEqual(items.map((m) => m.args[0]).sort(), WARN_LABELS.slice().sort())
            for (let m of items) {
                assert.strictEqual(m.type, 'warning')
                assert.strictEqual(m.args.length, 1)
            }
            assert.strictEqual(hasText(all, 'CANARY'), false)
            let info1 = await tableInfo(page)
            assert.ok(Math.abs(info1.tbodyH - n * 34) <= 1)
            //再套用(rows 改為 301 列; 同一組無效值): 表格已更新(正向證據), 提示不再增加
            await page.evaluate(() => {
                window.__vm.opt = Object.assign({}, window.__vm.opt, { rows: window.hostData.genRows(301) })
            })
            await settle(page)
            let info2 = await tableInfo(page)
            assert.ok(Math.abs(info2.tbodyH - 301 * 34) <= 1, '已重新套用')
            assert.strictEqual(own(await ctx.cap.items()).length, 4, '不再提示')
            assertOnlyOwnWarnings(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('EC3 funLog 收兩種形狀: debug 之無效值警告(msg, { fn, reason, key })不含值; 診斷(label, safe, detail)帶細節; 皆不寫 console', async function() {
        let ctx = await openPage(pageUrl('table.html', '?n=200&p=throw&log=fun&dbg=1&rh=CANARY_rh'))
        try {
            let all = await ctx.cap.items()
            assert.deepStrictEqual(own(all), [])
            let logs = await ctx.page.evaluate(() => window.__logs)
            let warns = logs.filter((l) => l.argc === 2)
            assert.deepStrictEqual(warns, [{ argc: 2, label: `${PREFIX} invalid opt.rowHeight: must be a positive number, using default 34`, safe: info('rowHeight'), detail: 'undefined' }])
            let diags = logs.filter((l) => l.argc === 3)
            assert.deepStrictEqual(diags.map((l) => l.label), [`${PREFIX} opt.kpCellFormat function threw, the raw value is shown`])
            assert.strictEqual(JSON.parse(diags[0].safe).colKey, 'cnt')
            assert.ok(diags[0].detail.indexOf('CANARY_fmt') >= 0, `detail ${diags[0].detail}`)
            assert.ok(!JSON.stringify(warns).includes('CANARY'), '警告不含值')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('EC4 logDetail: 診斷於 console 輸出細節(含錯誤訊息原文); debug 之無效值警告仍不含值', async function() {
        let ctx = await openPage(pageUrl('table.html', '?n=200&p=throw&log=detail&dbg=1&rh=CANARY_rh'))
        try {
            let all = await ctx.cap.items()
            let items = own(all)
            let diag = items.filter((m) => m.type === 'log')
            assert.deepStrictEqual(diag.map((m) => [m.args[0], m.args.length]), [[`${PREFIX} opt.kpCellFormat function threw, the raw value is shown`, 2]])
            assert.ok(diag[0].text.includes('CANARY_fmt') || JSON.stringify(diag[0].args).includes('CANARY_fmt'), diag[0].text)
            let warns = items.filter((m) => m.type === 'warning')
            assert.deepStrictEqual(warns.map((m) => m.args), [[`${PREFIX} invalid opt.rowHeight: must be a positive number, using default 34`]])
            //警告不含值(細節之堆疊含頁面網址, 其查詢字串有 rh=CANARY_rh, 故只對警告斷言)
            assert.strictEqual(hasText(warns, 'CANARY'), false)
            assertOnlyOwnWarnings(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('EC5 使用端函數拋錯: kpCellFormat 拋錯時顯示原值並提示一次; kpHeadSortMethod 拋錯時視為相同(維持原序)並提示一次; 不輸出錯誤訊息原文', async function() {
        let n = 200
        let rows = genRows(n)
        let ctx = await openPage(pageUrl('table.html', `?n=${n}&p=throw`))
        try {
            let page = ctx.page
            let vis = await visibleRows(page)
            assert.deepStrictEqual(vis.map((v) => v.cells[2]), vis.map((v) => String(rows[v.ri].cnt)), '顯示原值')
            await page.locator('#t .wst-scroller thead th:nth-child(2) button').click()
            await parkMouse(page)
            let ids = await page.evaluate(() => window.__vm.$refs.t.getDisplayData().map((r) => r.id))
            assert.deepStrictEqual(ids, rows.map((r) => r.id), '比較拋錯視為相同, 維持原序')
            let all = await ctx.cap.items()
            let items = own(all)
            assert.deepStrictEqual(items.map((m) => m.args[0]), [
                `${PREFIX} opt.kpCellFormat function threw, the raw value is shown`,
                `${PREFIX} opt.kpHeadSortMethod function threw, the rows are treated as equal`,
            ])
            for (let m of items) {
                let ks = Object.keys(m.args[1])
                assert.ok(ks.length > 0 && ks.every((k) => SAFE_KEYS.indexOf(k) >= 0), `safe 之鍵 ${ks}`)
            }
            assert.strictEqual(items[0].args[1].colKey, 'cnt')
            assert.strictEqual(items[0].args[1].errType, 'Error')
            assert.strictEqual(items[1].args[1].colKey, 'ip')
            assert.strictEqual(hasText(all, 'CANARY'), false)
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('EC6 height 無效(\'abc\'、-5): 用預設 300 且仍為虛擬捲動; 未給 debug 不提示; debug 時提示一次, 其後再改為無效值不再提示', async function() {
        //spec: height 先判非負數字, 其餘字串須為有效之 CSS 高度, 否則 300; 提示同 opt 之無效值(K3: debug 才提示, 每個行程一次)
        let ctx = await openPage(pageUrl('table.html', '?n=300&h=abc'))
        try {
            let info0 = await tableInfo(ctx.page)
            assert.strictEqual(await boxH(ctx.page), 300)
            assert.ok(info0.nDom < 300, `繪製 ${info0.nDom} 列`)
            assert.deepStrictEqual(own(await ctx.cap.items()), [])
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
        for (let h of ['abc', '-5']) {
            ctx = await openPage(pageUrl('table.html', `?n=300&h=${h}&dbg=1&log=fun`))
            try {
                let page = ctx.page
                assert.strictEqual(await boxH(page), 300, h)
                assert.deepStrictEqual(await page.evaluate(() => window.__logs), [{ argc: 2, label: HEIGHT_MSG, safe: info('height'), detail: 'undefined' }], h)
                //宿主改為有效之 250(正向證據: 高度隨之改變)再改為無效之 'xyz': 回到 300, 不再提示
                await page.evaluate(() => {
                    window.__vm.height = 250
                })
                await settle(page)
                assert.strictEqual(await boxH(page), 250)
                await page.evaluate(() => {
                    window.__vm.height = 'xyz'
                })
                await settle(page)
                assert.strictEqual(await boxH(page), 300)
                assert.strictEqual((await page.evaluate(() => window.__logs)).length, 1, `${h} 不再提示`)
                assert.deepStrictEqual(own(await ctx.cap.items()), [])
                assertNoErrors(ctx)
            }
            finally {
                await ctx.close()
            }
        }
        //載入時有效(未給, 300), 其後宿主改為無效之 'xyz': 於變更時提示一次, 再改為另一無效值不再提示
        ctx = await openPage(pageUrl('table.html', '?n=300&dbg=1&log=fun'))
        try {
            let page = ctx.page
            assert.deepStrictEqual(await page.evaluate(() => window.__logs), [], '載入時有效, 不提示')
            await page.evaluate(() => {
                window.__vm.height = 'xyz'
            })
            await settle(page)
            assert.strictEqual(await boxH(page), 300)
            assert.deepStrictEqual(await page.evaluate(() => window.__logs), [{ argc: 2, label: HEIGHT_MSG, safe: info('height'), detail: 'undefined' }], '變更為無效時提示')
            await page.evaluate(() => {
                window.__vm.height = 'qq'
            })
            await settle(page)
            assert.strictEqual((await page.evaluate(() => window.__logs)).length, 1, '不再提示')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('EC7 容器高未受限(版面計算後: 容器高等於表格高且高於視窗): \'auto\' 與父層無定高之 \'100%\' 提示; \'300px\'、父層定高之 \'100%\'、列少者、高於視窗之定高(2000px)不提示; 每次套用至多一次', async function() {
        //spec: 狀態訊息經診斷出口(console.log), 不須 debug; 判準為可觀察之版面事實(README height)
        let n = 300
        for (let h of ['auto', '100%25']) {
            let ctx = await openPage(pageUrl('table.html', `?n=${n}&h=${h}`))
            try {
                let page = ctx.page
                let info0 = await tableInfo(page)
                //事實: 全部列皆繪製, 容器不能捲動
                assert.strictEqual(info0.nDom, n, h)
                assert.ok(info0.scrollHeight - info0.clientHeight <= 1, h)
                assert.deepStrictEqual(own(await ctx.cap.items()).map((m) => [m.type, m.args]), [['log', [LABEL_UNBOUNDED]]], h)
                //再次版面計算(過濾 'u' 符合全部列; 正向證據: 元件已重建)不再提示
                let rev0 = await page.evaluate(() => window.__vm.$refs.t.rev)
                await typeFilter(page, 'u')
                assert.ok(await page.evaluate(() => window.__vm.$refs.t.rev) > rev0, '已重建')
                assert.strictEqual((await tableInfo(page)).nDom, n)
                assert.strictEqual(own(await ctx.cap.items()).length, 1, `${h} 版面計算不重複提示`)
                //新套用 opt: 再提示一次
                await page.evaluate(() => {
                    window.__vm.opt = Object.assign({}, window.__vm.opt)
                })
                await settle(page)
                assert.deepStrictEqual(own(await ctx.cap.items()).map((m) => m.args[0]), [LABEL_UNBOUNDED, LABEL_UNBOUNDED], `${h} 新套用`)
                assertNoErrors(ctx)
            }
            finally {
                await ctx.close()
            }
        }
        //反例: 定高(300px)、父層定高之 100%、列少(容器不高於視窗);
        //高於視窗之定高 2000px: 列多者容器可捲動(scrollHeight 大於容器高), 列少者容器高於表格高, 兩者皆受限
        let vh = await (async () => {
            let c = await openPage(pageUrl('table.html', '?n=5'))
            try {
                return await c.page.evaluate(() => window.innerHeight)
            }
            finally {
                await c.close()
            }
        })()
        assert.ok(vh < 2000, `視窗高 ${vh} 須小於 2000`)
        for (let [q, expH, virt] of [[`?n=${n}&h=300px`, 300, true], [`?n=${n}&h=100%25&ph=500`, 500, true], ['?n=5&h=auto', null, false], [`?n=${n}&h=2000px`, 2000, true], ['?n=5&h=2000px', 2000, false]]) {
            let ctx = await openPage(pageUrl('table.html', q))
            try {
                let info1 = await tableInfo(ctx.page)
                if (expH !== null) {
                    assert.strictEqual(await boxH(ctx.page), expH, q)
                }
                if (virt) {
                    assert.ok(info1.nDom < n, `${q} 繪製 ${info1.nDom} 列`)
                }
                assert.deepStrictEqual(own(await ctx.cap.items()), [], q)
                assertNoErrors(ctx)
            }
            finally {
                await ctx.close()
            }
        }
    })

    it('EC8 總高超過瀏覽器之元素高度上限: 提示一次; 同一資料再次版面計算不重複; 資料改變(列數)或列高改變再提示; 未超過者不提示', async function() {
        //2000 列 x 20000px = 40000000px, 高於 Chromium 實測之表格最大高度 33554432px
        let ctx = await openPage(pageUrl('table.html', '?n=2000&rh=20000'))
        try {
            let page = ctx.page
            assert.deepStrictEqual(own(await ctx.cap.items()).map((m) => [m.type, m.args]), [['log', [LABEL_TOTAL_H]]])
            let rev0 = await page.evaluate(() => window.__vm.$refs.t.rev)
            await typeFilter(page, 'u')
            assert.ok(await page.evaluate(() => window.__vm.$refs.t.rev) > rev0, '已重建')
            assert.strictEqual(own(await ctx.cap.items()).length, 1, '同一資料不重複')
            //宿主增加一列: 再提示
            await page.evaluate(() => {
                window.__vm.opt.rows.push({ id: 2000, ip: '10.9.9.9', cnt: 1, name: 'u-push', note: 'pushed' })
            })
            await settle(page)
            assert.strictEqual(await page.evaluate(() => window.__vm.$refs.t.getNowData().length), 2001)
            assert.deepStrictEqual(own(await ctx.cap.items()).map((m) => m.args[0]), [LABEL_TOTAL_H, LABEL_TOTAL_H])
            //同一份 rows 改列高(新套用 opt, 正向證據: 列高已改變): 簽名改變, 再提示; 列高與列數皆不變之新套用不再提示
            await page.evaluate(() => {
                window.__vm.opt = Object.assign({}, window.__vm.opt, { rowHeight: 20001 })
            })
            await settle(page)
            assert.strictEqual(await page.evaluate(() => window.__vm.$refs.t.rowHeight), 20001)
            assert.strictEqual(own(await ctx.cap.items()).length, 3, '列高改變再提示')
            await page.evaluate(() => {
                window.__vm.opt = Object.assign({}, window.__vm.opt)
            })
            await settle(page)
            assert.strictEqual(own(await ctx.cap.items()).length, 3, '同一資料與列高之新套用不再提示')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
        ctx = await openPage(pageUrl('table.html', '?n=2000'))
        try {
            assert.deepStrictEqual(own(await ctx.cap.items()), [])
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('EC9 診斷出口只取 opt 自有之 funLog、logDetail: Object.prototype 上之同名鍵不採用', async function() {
        //spec: V4 只讀自有屬性; 繼承之 funLog 不被呼叫, 繼承之 logDetail 不使細節輸出
        let init = () => {
            window.__inh = 0
            // eslint-disable-next-line no-extend-native
            Object.defineProperty(Object.prototype, 'funLog', {
                configurable: true,
                writable: true,
                value: function() {
                    window.__inh++
                },
            })
            // eslint-disable-next-line no-extend-native
            Object.defineProperty(Object.prototype, 'logDetail', { configurable: true, writable: true, value: true })
        }
        let ctx = await openPage(pageUrl('table.html', '?n=200&p=throw'), { initScript: init })
        try {
            let all = await ctx.cap.items()
            //正向證據: 診斷已經 console 輸出(安全摘要)
            assert.deepStrictEqual(own(all).map((m) => m.args[0]), [`${PREFIX} opt.kpCellFormat function threw, the raw value is shown`])
            assert.strictEqual(await ctx.page.evaluate(() => window.__inh), 0, '繼承之 funLog 不被呼叫')
            assert.strictEqual(hasText(all, 'CANARY'), false, '繼承之 logDetail 不採用')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('EC10 funLog 於每次套用 opt 時讀取一次: 其後之診斷輸出不再讀 opt', async function() {
        let ctx = await openPage(pageUrl('table.html', '?n=200&p=throw&log=getter'))
        try {
            let page = ctx.page
            assert.strictEqual(await page.evaluate(() => window.__flReads), 1)
            //排序 ip(比較函數拋錯): 第 2 則診斷仍交給同一 funLog, 不再讀取
            await page.locator('#t .wst-scroller thead th:nth-child(2) button').click()
            await parkMouse(page)
            let logs = await page.evaluate(() => window.__logs)
            assert.deepStrictEqual(logs.map((l) => l.label), [
                `${PREFIX} opt.kpCellFormat function threw, the raw value is shown`,
                `${PREFIX} opt.kpHeadSortMethod function threw, the rows are treated as equal`,
            ])
            assert.strictEqual(await page.evaluate(() => window.__flReads), 1)
            //新套用(rows 改變): 再讀一次
            await page.evaluate(() => {
                window.__vm.opt.rows = window.hostData.genRows(201)
            })
            await settle(page)
            assert.strictEqual(await page.evaluate(() => window.__vm.$refs.t.getNowData().length), 201)
            assert.strictEqual(await page.evaluate(() => window.__flReads), 2)
            assert.deepStrictEqual(own(await ctx.cap.items()), [])
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

})

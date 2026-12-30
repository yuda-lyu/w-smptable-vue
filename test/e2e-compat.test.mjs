//e2e: 與已安裝之 w-aggrid-vue 之相容性(同一份 opt 給兩元件, 比對其對外方法之結果與點擊表頭後之列序)
//spec: 任務需求「接口名稱與 w-aggrid-vue 一致, 僅使用其有限功能時可直接換用」: getNowData、getDisplayData、getDisplayDataKeys、filterall 與表頭排序(預設比較、自訂比較、auto)之結果須與 w-aggrid-vue 相同
//      例外(刻意): 預設比較而同一欄混有數字與字串者, 本元件之結果與輸入次序無關(README〈與 w-aggrid-vue 之差異〉), 不在此比對
//      filterall 之比對範圍: 兩元件皆逐欄比對 opt.keys 各欄(含隱藏欄)之顯示文字(w-aggrid-vue 2.1.109 起), EC-A5 另附獨立算出之期望
//oracle 為已安裝之 w-aggrid-vue 之 dist(內含 ag-grid-community 31.3.4), 兩者皆以真滑鼠點擊表頭、真鍵盤輸入過濾字串
import assert from 'assert'
import { LAUNCH_HOOK_TIMEOUT_MS, waitUntilExist } from './tools/e2eLib.mjs'
import { pageUrl, openPage, ensureBrowser, parkMouse } from './tools/e2e-setup.mjs'


let COLS = ['id', 'ip', 'cnt', 'name', 'note']


async function snapshot(page) {
    return page.evaluate(() => {
        let a = window.__vm.$refs.a
        let s = window.__vm.$refs.s
        return {
            a: { now: a.getNowData(), disp: a.getDisplayData(), keys: a.getDisplayDataKeys() },
            s: { now: s.getNowData(), disp: s.getDisplayData(), keys: s.getDisplayDataKeys() },
        }
    })
}


function assertSame(snap, label) {
    assert.deepStrictEqual(snap.s.keys, snap.a.keys, `${label}: getDisplayDataKeys`)
    assert.deepStrictEqual(snap.s.now, snap.a.now, `${label}: getNowData`)
    assert.deepStrictEqual(snap.s.disp, snap.a.disp, `${label}: getDisplayData`)
}


//sortOf, 兩元件目前之排序: ag-grid 之 column state 與本元件之 sortKey/sortOrder
function sortOf(page, key) {
    return page.evaluate((k) => {
        let api = window.__vm.$refs.a.getApi()
        let st = api.getColumnState().find((c) => c.colId === k)
        let s = window.__vm.$refs.s
        return { a: st ? (st.sort || null) : 'none', s: s.sortKey === k ? (s.sortOrder || null) : null }
    }, key)
}


async function clickBoth(page, key) {
    //本元件之表頭依顯示中之欄位排列(隱藏欄不佔位)
    let shown = await page.evaluate(() => window.__vm.$refs.s.getDisplayDataKeys())
    let ci = shown.indexOf(key) + 1
    await page.locator(`.CompCssWAggridVue .ag-header-cell[col-id="${key}"] .ag-header-cell-label`).click()
    await page.locator(`#t .wst-scroller thead th:nth-child(${ci}) button`).click()
    await parkMouse(page)
}


//typeFilter, 以真鍵盤輸入兩元件共用之過濾字串並等兩者更新; 逾時不拋錯, 由其後之比對呈現差異
async function typeFilter(page, f) {
    await page.locator('#flt').click()
    await page.keyboard.press('Control+A')
    await page.keyboard.press('Backspace')
    if (f !== '') {
        await page.keyboard.type(f)
    }
    await page.waitForFunction((v) => window.__vm.filterall === v, f)
    //w-aggrid-vue 之 filterall 經 computed 改 rowData, 等 ag-grid 之列數與本元件相同
    await waitUntilExist(page, `filterall ${f} 兩元件列數相同`, () => {
        let a = window.__vm.$refs.a.getNowData().length
        let s = window.__vm.$refs.s.getNowData().length
        return a === s
    }, { timeout: 10000 }).catch(() => null)
}


async function runPreset(p, sortKeys, filters) {
    let ctx = await openPage(pageUrl('compat.html', `?p=${p}`), { sel: '.CompCssWAggridVue, .CompCssWSmptableVue', count: 2 })
    try {
        let page = ctx.page
        let s0 = await snapshot(page)
        assertSame(s0, `${p} 初始`)
        assert.strictEqual(s0.a.now.length, 300, '比對之對象非空')
        let cycle = ['asc', 'desc', null]
        for (let key of sortKeys) {
            for (let k = 0; k < 3; k++) {
                await clickBoth(page, key)
                let exp = cycle[k]
                await waitUntilExist(page, `${key} 兩元件排序為 ${exp}`, ({ key, exp }) => {
                    let api = window.__vm.$refs.a.getApi()
                    let st = api.getColumnState().find((c) => c.colId === key)
                    let s = window.__vm.$refs.s
                    let sa = st ? (st.sort || null) : null
                    let ss = s.sortKey === key ? (s.sortOrder || null) : null
                    return sa === exp && ss === exp
                }, { timeout: 10000, arg: { key, exp } }).catch(async (err) => {
                    throw new Error(`${err.message} ${JSON.stringify(await sortOf(page, key))}`)
                })
                let sn = await snapshot(page)
                assertSame(sn, `${p} ${key} ${exp}`)
                //正向證據: 非 id 欄排序後之列序確與原序不同(排序確已作用)
                if (exp !== null && key !== 'id') {
                    assert.notDeepStrictEqual(sn.s.disp.map((r) => r.id), sn.s.now.map((r) => r.id), `${p} ${key} ${exp}: 列序已改變`)
                }
            }
        }
        for (let f of filters) {
            await typeFilter(page, f)
            assertSame(await snapshot(page), `${p} filterall ${f}`)
        }
        let errs = ctx.pageErrors
        assert.deepStrictEqual(errs, [], 'pageerror')
        return ctx
    }
    finally {
        await ctx.close()
    }
}


describe('e2e-compat', function() {

    before(async function() {
        this.timeout(LAUNCH_HOOK_TIMEOUT_MS)
        await ensureBrowser()
    })

    it('EC-A1 預設比較(各欄為單一型別, 含 null、undefined、缺鍵): 各欄 asc/desc/不排序之列序與三個方法之結果皆同 w-aggrid-vue', async function() {
        await runPreset('basic', COLS, ['1', 'n1', 'E7', '10.0.0.1', 'zz-none', ''])
    })

    it('EC-A2 自訂比較函數與 auto(kpHeadSortMethod)', async function() {
        await runPreset('methods', ['ip', 'name', 'cnt'], [])
    })

    it('EC-A3 defHeadSortMethod 為 auto(全部欄)', async function() {
        await runPreset('auto', COLS, [])
    })

    it('EC-A4 kpHeadHide: getDisplayDataKeys 與 getDisplayData 不含隱藏欄, getNowData 含之', async function() {
        await runPreset('hide', ['cnt'], ['n2'])
    })

    it('EC-A5 filterall 之比對範圍: 兩元件留下之列相同, 且同獨立算出之期望(keys 各欄含隱藏欄之顯示文字; keys 以外之鍵與格式化前之原值不命中)', async function() {
        let ctx = await openPage(pageUrl('compat.html', '?p=scope'), { sel: '.CompCssWAggridVue, .CompCssWSmptableVue', count: 2 })
        try {
            let page = ctx.page
            //期望: 由宿主頁之輸入列(非兩元件之輸出)依規格算出各列各欄之顯示文字
            let rows = await page.evaluate(() => window.__vm.optA.rows.map((r) => ({ id: r.id, ip: r.ip, cnt: r.cnt, name: r.name === undefined ? null : r.name, note: r.note === undefined ? null : r.note, extra: r.extra || null })))
            let texts = rows.map((r) => [String(r.id), r.ip, r.cnt % 2 === 0 ? `No.${r.cnt}` : String(r.cnt), r.name === null ? 'NONAME' : r.name.toUpperCase(), r.note === null ? '' : r.note])
            let expect = (f) => rows.filter((r, i) => texts[i].some((t) => t.includes(f))).map((r) => r.id)
            //各過濾字之性質(以輸入資料確認, 使該字確有鑑別力)
            let raws = (f) => rows.filter((r) => [r.id, r.ip, r.cnt, r.name, r.note, r.extra].some((v) => v !== null && String(v).includes(f))).length
            assert.ok(raws('E7') > 0 && expect('E7').length === 0, 'E7 只存在於 keys 以外之鍵')
            assert.ok(raws('u0000') > 0 && expect('u0000').length === 0, 'u0000 只存在於格式化前之原值')
            assert.ok(raws('No.4') === 0 && expect('No.4').length > 0, 'No.4 只存在於格式化後之文字')
            assert.ok(expect('n23').length > 0 && rows.every((r) => !`${r.id},${r.ip},${r.cnt},${r.name}`.includes('n23')), 'n23 只存在於隱藏欄')
            for (let f of ['E7', 'u0000', 'U0000', 'No.4', 'n23', 'NONAME', '433', '10.0.0.1', '']) {
                await typeFilter(page, f)
                let sn = await snapshot(page)
                assertSame(sn, `scope filterall ${f}`)
                assert.deepStrictEqual(sn.s.now.map((r) => r.id), f === '' ? rows.map((r) => r.id) : expect(f), `scope filterall ${f}: 期望之列`)
            }
            assert.deepStrictEqual(ctx.pageErrors, [], 'pageerror')
        }
        finally {
            await ctx.close()
        }
    })

    it('EC-A6 keys 含 Object.prototype 之成員名: 儲存格之文字與三個方法之結果(含自有鍵與原型)皆同 w-aggrid-vue', async function() {
        let ctx = await openPage(pageUrl('compat.html', '?p=builtin'), { sel: '.CompCssWAggridVue, .CompCssWSmptableVue', count: 2 })
        try {
            let page = ctx.page
            await waitUntilExist(page, 'w-aggrid-vue 之儲存格', () => document.querySelectorAll('.CompCssWAggridVue .ag-center-cols-container .ag-cell').length === 16, { timeout: 10000 })
            //自有鍵與原型須於頁內判定(序列化回測試端時 '__proto__' 鍵之語意不保證)
            let r = await page.evaluate(() => {
                let ks = ['id', '__proto__', 'constructor', 'toString']
                let desc = (rs) => rs.map((o) => [Object.keys(o).join(), Object.getPrototypeOf(o) === Object.prototype].concat(ks.map((k) => {
                    let d = Object.getOwnPropertyDescriptor(o, k)
                    return d ? JSON.stringify(d.value) : 'NO-KEY'
                })))
                let of = (t) => ({ now: desc(t.getNowData()), disp: desc(t.getDisplayData()), keys: t.getDisplayDataKeys() })
                let num = (e, k) => Number(e.getAttribute(k))
                let ag = Array.from(document.querySelectorAll('.CompCssWAggridVue .ag-center-cols-container .ag-row')).sort((x, y) => num(x, 'row-index') - num(y, 'row-index'))
                return {
                    a: of(window.__vm.$refs.a),
                    s: of(window.__vm.$refs.s),
                    ca: ag.map((tr) => Array.from(tr.querySelectorAll('.ag-cell')).sort((x, y) => num(x, 'aria-colindex') - num(y, 'aria-colindex')).map((e) => e.textContent.trim())),
                    cs: Array.from(document.querySelectorAll('#t .wst-row')).map((tr) => Array.from(tr.querySelectorAll('td')).map((e) => e.textContent.trim())),
                }
            })
            assert.deepStrictEqual(r.s, r.a)
            assert.deepStrictEqual(r.cs, r.ca)
            assert.deepStrictEqual(r.cs, [['p0', 'v0', '', ''], ['p1', '{"x":1}', 'c1', ''], ['p2', '', '', ''], ['p3', '', '', '']])
            assert.deepStrictEqual(ctx.pageErrors, [], 'pageerror')
        }
        finally {
            await ctx.close()
        }
    })

})

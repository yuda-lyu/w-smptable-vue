//e2e: 與 w-aggrid-vue 2.1.87 之相容性(同一份 opt 給兩元件, 比對其對外方法之結果與點擊表頭後之列序)
//spec: 任務需求「接口名稱與 w-aggrid-vue 一致, 僅使用其有限功能時可直接換用」: getNowData、getDisplayData、getDisplayDataKeys、filterall 與表頭排序(預設比較、自訂比較、auto)之結果須與 w-aggrid-vue 相同
//oracle 為已安裝之 w-aggrid-vue 2.1.87 dist(內含 ag-grid-community 31.3.4), 兩者皆以真滑鼠點擊表頭、真鍵盤輸入過濾字串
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

    it('EC-A1 預設比較(含 null、undefined、缺鍵、字串數字混雜): 各欄 asc/desc/不排序之列序與三個方法之結果皆同 w-aggrid-vue', async function() {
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

})

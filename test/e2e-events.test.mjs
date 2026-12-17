//e2e: 儲存格與列之滑鼠事件(真滑鼠)
//spec: 元件 JSDoc 與 w-aggrid-vue 2.1.84 同義: cellClick、rowClick 傳 (key, row), rowClick 於 cellClick 之後; dblclick 同; mouseenter/leave 傳 (key, row) 之深拷貝,
//      要觸發 enter 前先觸發 leave, 先 cell 後 row, row 之 key 為滑鼠最初移入之欄; 有 click 類回呼時列游標為 pointer
import assert from 'assert'
import { LAUNCH_HOOK_TIMEOUT_MS } from './tools/e2eLib.mjs'
import { pageUrl, openPage, ensureBrowser, assertNoErrors, parkMouse } from './tools/e2e-setup.mjs'


let COLS = ['id', 'ip', 'cnt', 'name', 'note']


async function cellCenter(page, ri, key) {
    let ci = COLS.indexOf(key)
    return page.evaluate(({ ri, ci }) => {
        let td = document.querySelector(`#t .wst-scroller tbody tr.wst-row[data-ri="${ri}"] td[data-ci="${ci}"]`)
        let b = td.getBoundingClientRect()
        return { x: b.left + b.width / 2, y: b.top + b.height / 2 }
    }, { ri, ci })
}


async function takeEv(page) {
    let ev = await page.evaluate(() => {
        let e = window.__ev
        window.__ev = []
        return e
    })
    return ev.map((e) => [e.type, e.key, e.id, e.argc])
}


async function moveTo(page, ri, key) {
    let p = await cellCenter(page, ri, key)
    //單一 move 事件直達目標格(多步移動會經過中間之格, 依序觸發其 enter/leave, 屬正確行為但使序列依路徑而變)
    await page.mouse.move(p.x, p.y, { steps: 1 })
}


describe('e2e-events', function() {

    before(async function() {
        this.timeout(LAUNCH_HOOK_TIMEOUT_MS)
        await ensureBrowser()
    })

    it('EE1 click 與 dblclick: cell 先於 row, 引數為 (key, row); 點表頭不觸發; 列游標為 pointer', async function() {
        let ctx = await openPage(pageUrl('table.html', '?n=50&p=events'))
        try {
            let page = ctx.page
            await parkMouse(page)
            await takeEv(page)
            let p = await cellCenter(page, 2, 'ip')
            await page.mouse.click(p.x, p.y)
            let ev = (await takeEv(page)).filter((e) => e[0].indexOf('Mouse') < 0)
            assert.deepStrictEqual(ev, [['cellClick', 'ip', 2, 2], ['rowClick', 'ip', 2, 2]])
            //dblclick: 瀏覽器先送 2 次 click 再送 dblclick
            await page.mouse.dblclick(p.x, p.y)
            ev = (await takeEv(page)).filter((e) => e[0].indexOf('Mouse') < 0)
            assert.deepStrictEqual(ev, [['cellClick', 'ip', 2, 2], ['rowClick', 'ip', 2, 2], ['cellClick', 'ip', 2, 2], ['rowClick', 'ip', 2, 2], ['cellDbClick', 'ip', 2, 2], ['rowDbClick', 'ip', 2, 2]])
            //表頭: 不觸發 cell/row 事件
            await page.locator('#t .wst-scroller thead th:nth-child(2) button').click()
            ev = (await takeEv(page)).filter((e) => e[0].indexOf('Click') >= 0)
            assert.deepStrictEqual(ev, [])
            let cursor = await page.evaluate(() => getComputedStyle(document.querySelector('#t .wst-scroller tbody tr.wst-row')).cursor)
            assert.strictEqual(cursor, 'pointer')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('EE2 click 傳入之 row 為該列原物件(排序後亦對應畫面之列)', async function() {
        let ctx = await openPage(pageUrl('table.html', '?n=50&p=events'))
        try {
            let page = ctx.page
            await page.evaluate(() => {
                window.__same = null
                let f = window.__vm.opt.cellClick
                window.__vm.opt.cellClick = function(key, row) {
                    window.__same = window.__vm.opt.rows.indexOf(row)
                    f.apply(null, arguments)
                }
            })
            //排序: 次數降冪後點畫面第 1 列
            await page.locator('#t .wst-scroller thead th:nth-child(3) button').click()
            await page.locator('#t .wst-scroller thead th:nth-child(3) button').click()
            await takeEv(page)
            let first = await page.evaluate(() => Number(document.querySelector('#t .wst-scroller tbody tr.wst-row').querySelector('td').innerText))
            let p = await cellCenter(page, 0, 'name')
            await page.mouse.click(p.x, p.y)
            let ev = (await takeEv(page)).filter((e) => e[0] === 'cellClick')
            assert.deepStrictEqual(ev, [['cellClick', 'name', first, 2]])
            assert.strictEqual(await page.evaluate(() => window.__same), first, '傳入之 row 為 opt.rows 內之同一物件')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('EE3 mouseenter/leave: 先 leave 後 enter、先 cell 後 row; row 之 key 為最初移入之欄; 移出表格送出離開事件', async function() {
        let ctx = await openPage(pageUrl('table.html', '?n=50&p=events'))
        try {
            let page = ctx.page
            await parkMouse(page)
            await takeEv(page)
            await moveTo(page, 2, 'ip')
            assert.deepStrictEqual(await takeEv(page), [['cellMouseEnter', 'ip', 2, 2], ['rowMouseEnter', 'ip', 2, 2]])
            await moveTo(page, 2, 'name')
            assert.deepStrictEqual(await takeEv(page), [['cellMouseLeave', 'ip', 2, 2], ['cellMouseEnter', 'name', 2, 2]])
            await moveTo(page, 3, 'name')
            assert.deepStrictEqual(await takeEv(page), [['cellMouseLeave', 'name', 2, 2], ['cellMouseEnter', 'name', 3, 2], ['rowMouseLeave', 'ip', 2, 2], ['rowMouseEnter', 'name', 3, 2]])
            await parkMouse(page)
            assert.deepStrictEqual(await takeEv(page), [['cellMouseLeave', 'name', 3, 2], ['rowMouseLeave', 'name', 3, 2]])
            //深拷貝(同 w-aggrid-vue): 4 個 enter/leave 回呼收到之 row 皆不是 opt.rows 內之物件, 內容與該列相同
            await page.evaluate(() => {
                window.__copy = {}
                let mk = (type) => function(key, row) {
                    let rows = window.__vm.opt.rows
                    window.__copy[type] = { idx: rows.indexOf(row), same: JSON.stringify(row) === JSON.stringify(rows[row.id]) }
                }
                for (let type of ['cellMouseEnter', 'cellMouseLeave', 'rowMouseEnter', 'rowMouseLeave']) {
                    window.__vm.opt[type] = mk(type)
                }
            })
            await moveTo(page, 4, 'cnt')
            await moveTo(page, 5, 'cnt')
            let copy = await page.evaluate(() => window.__copy)
            let want = { idx: -1, same: true }
            assert.deepStrictEqual(copy, { cellMouseEnter: want, cellMouseLeave: want, rowMouseEnter: want, rowMouseLeave: want })
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('EE4 無 click 類回呼時列游標不是 pointer', async function() {
        let ctx = await openPage(pageUrl('table.html', '?n=20'))
        try {
            let cursor = await ctx.page.evaluate(() => getComputedStyle(document.querySelector('#t .wst-scroller tbody tr.wst-row')).cursor)
            assert.strictEqual(cursor, 'auto')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

})

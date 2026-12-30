//e2e: 使用端回呼拋錯、回呼內更換 opt、回呼內銷毀元件, 及停留中更換 opt 時之離開事件(真滑鼠、真鍵盤)
//spec: 規則帳本 R7: 回呼拋錯只提示一次(每種、每份 opt), 不影響本元件之流程, 也不使同一動作之其他回呼不執行;
//      套用 opt、過濾、排序時內部狀態先換齊才送出離開事件; 離開事件由進入當時之回呼收, 傳入進入當時之列
import assert from 'assert/strict'
import { LAUNCH_HOOK_TIMEOUT_MS } from './tools/e2eLib.mjs'
import { pageUrl, openPage, ensureBrowser, assertNoErrors, visibleRows, parkMouse } from './tools/e2e-setup.mjs'


let COLS = ['id', 'ip', 'cnt', 'name', 'note']
let PREFIX = '[w-smptable-vue]'
let threw = (name) => `${PREFIX} opt.${name} function threw, the error is ignored`


//頁內輔助: __rec(tag, name) 為記錄用回呼; __mk(tag, base, extra) 為帶 8 個記錄用回呼與 n 列之 opt, 其 id 自 base 起
function init() {
    window.__ev2 = []
    window.__rec = function(tag, name) {
        return function(key, row) {
            window.__ev2.push([tag, name, key, row.id])
        }
    }
    window.__mk = function(tag, base, extra) {
        let rows = window.hostData.genRows(50)
        rows.forEach(function(r) {
            r.id += base
        })
        let opt = { keys: window.hostData.KEYS.slice(), rows }
        for (let name of ['cellClick', 'rowClick', 'cellDbClick', 'rowDbClick', 'cellMouseEnter', 'cellMouseLeave', 'rowMouseEnter', 'rowMouseLeave']) {
            opt[name] = window.__rec(tag, name)
        }
        return Object.assign(opt, extra)
    }
    window.__boom = function(name) {
        return function() {
            window.__ev2.push(['boom', name, arguments.length])
            throw new Error('CANARY_' + name)
        }
    }
}


async function open() {
    let ctx = await openPage(pageUrl('table.html', '?n=50'), { initScript: init })
    ctx.take = () => ctx.page.evaluate(() => window.__ev2.splice(0))
    //setOpt, 宿主更換 opt(給函數之原始碼, 於頁內求得新 opt)後等畫面更新
    ctx.setOpt = (fn, arg) => ctx.page.evaluate(async ([s, a]) => {
        // eslint-disable-next-line no-new-func
        window.__vm.opt = (new Function('return ' + s)())(a)
        await window.__vm.$nextTick()
        await window.__vm.$nextTick()
    }, [fn.toString(), arg])
    //labels, 本元件之提示之標籤(依序)
    ctx.labels = async () => (await ctx.cap.items()).map((m) => m.args[0]).filter((s) => typeof s === 'string' && s.startsWith(PREFIX))
    await parkMouse(ctx.page)
    return ctx
}


async function moveTo(page, ri, key) {
    let ci = COLS.indexOf(key)
    let b = await page.locator(`#t .wst-scroller tbody tr.wst-row[data-ri="${ri}"] td[data-ci="${ci}"]`).boundingBox()
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 1 })
}


//assertConsistent, 畫面各列之 id 與元件之資料相同, 且真滑鼠點第 3 列時 cellClick 收到者即畫面之列
async function assertConsistent(ctx, firstId) {
    let vis = await visibleRows(ctx.page)
    let disp = await ctx.page.evaluate(() => window.__vm.$refs.t.getDisplayData().map((r) => r.id))
    let ids = vis.map((v) => Number(v.cells[0]))
    assert.equal(ids[0], firstId, '畫面為新資料')
    assert.deepEqual(ids, disp.slice(0, ids.length))
    await moveTo(ctx.page, 2, 'name')
    await ctx.take()
    await ctx.page.mouse.down()
    await ctx.page.mouse.up()
    let ev = (await ctx.take()).filter((e) => e[1] === 'cellClick')
    assert.deepEqual(ev.map((e) => e[3]), [ids[2]], '點到畫面之列')
}


describe('e2e-callbacks', function() {

    before(async function() {
        this.timeout(LAUNCH_HOOK_TIMEOUT_MS)
        await ensureBrowser()
    })

    it('CB1 離開事件之回呼拋錯: 更換資料與點表頭排序照常完成, 畫面與點到之列一致; 每種回呼提示一次, 不含錯誤文字', async function() {
        let ctx = await open()
        try {
            let page = ctx.page
            await ctx.setOpt(() => window.__mk('a', 0, { cellMouseLeave: window.__boom('cellMouseLeave'), rowMouseLeave: window.__boom('rowMouseLeave') }))
            await moveTo(page, 1, 'ip')
            assert.deepEqual(await ctx.take(), [['a', 'cellMouseEnter', 'ip', 1], ['a', 'rowMouseEnter', 'ip', 1]])
            //停留中更換 opt: 舊回呼拋錯, 新資料照常顯示
            await ctx.setOpt(() => window.__mk('b', 1000, { cellMouseLeave: window.__boom('cellMouseLeave') }))
            assert.deepEqual(await ctx.take(), [['boom', 'cellMouseLeave', 2], ['boom', 'rowMouseLeave', 2]], '兩個離開回呼皆執行')
            await assertConsistent(ctx, 1000)
            //停留於儲存格而以鍵盤點表頭排序: 離開回呼拋錯, 排序照常
            await page.locator('#t .wst-scroller thead th:nth-child(1) button').focus()
            await ctx.take()
            await page.keyboard.press('Enter')
            await page.keyboard.press('Enter')
            let ev = await ctx.take()
            assert.deepEqual(ev.slice(0, 2).map((e) => e[1]), ['cellMouseLeave', 'rowMouseLeave'])
            await assertConsistent(ctx, 1049)
            //每種回呼、每份 opt 至多一次: 第 1 份之兩種於換成第 2 份後送出(記於第 2 份), 第 2 份之 cellMouseLeave 再拋不重複
            assert.deepEqual(await ctx.labels(), [threw('cellMouseLeave'), threw('rowMouseLeave')])
            assert.ok(!JSON.stringify(await ctx.cap.items()).includes('CANARY'), '不輸出錯誤文字')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('CB2 各回呼皆拋錯: 同一動作之另一個回呼照常執行且引數為 2 個; sortChange 拋錯時排序照常; 每份 opt 每種提示一次', async function() {
        let names = ['cellClick', 'rowClick', 'cellDbClick', 'rowDbClick', 'cellMouseEnter', 'cellMouseLeave', 'rowMouseEnter', 'rowMouseLeave', 'sortChange']
        let ctx = await open()
        try {
            let page = ctx.page
            let give = () => ctx.setOpt((ns) => {
                let extra = {}
                for (let n of ns) {
                    extra[n] = window.__boom(n)
                }
                return window.__mk('a', 0, extra)
            }, names)
            await give()
            let act = async () => {
                await moveTo(page, 1, 'ip')
                assert.deepEqual(await ctx.take(), [['boom', 'cellMouseEnter', 2], ['boom', 'rowMouseEnter', 2]])
                await page.mouse.down()
                await page.mouse.up()
                assert.deepEqual(await ctx.take(), [['boom', 'cellClick', 2], ['boom', 'rowClick', 2]])
                await page.mouse.down({ clickCount: 2 })
                await page.mouse.up({ clickCount: 2 })
                assert.deepEqual((await ctx.take()).filter((e) => e[1].includes('Db')), [['boom', 'cellDbClick', 2], ['boom', 'rowDbClick', 2]])
                await moveTo(page, 2, 'ip')
                assert.deepEqual(await ctx.take(), [['boom', 'cellMouseLeave', 2], ['boom', 'cellMouseEnter', 2], ['boom', 'rowMouseLeave', 2], ['boom', 'rowMouseEnter', 2]])
                await parkMouse(page)
                assert.deepEqual(await ctx.take(), [['boom', 'cellMouseLeave', 2], ['boom', 'rowMouseLeave', 2]], '進入回呼拋錯者仍送離開事件')
                await page.locator('#t .wst-scroller thead th:nth-child(3) button').click()
                assert.deepEqual(await ctx.take(), [['boom', 'sortChange', 1]])
            }
            await act()
            await act()
            assert.equal(await page.locator('#t .wst-scroller thead th:nth-child(3)').getAttribute('aria-sort'), 'descending')
            assert.deepEqual((await ctx.labels()).sort(), names.map(threw).sort(), '兩輪操作, 每種只提示一次')
            //重給 opt 後重新允許提示一次
            await give()
            await act()
            assert.deepEqual((await ctx.labels()).length, names.length * 2)
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('CB3 停留中更換 opt: 離開事件由進入當時之回呼收且帶進入當時之列, 新 opt 之回呼收不到; 滑鼠再移動時由新 opt 重新進入', async function() {
        let ctx = await open()
        try {
            let page = ctx.page
            await ctx.setOpt(() => window.__mk('a', 0))
            await moveTo(page, 1, 'ip')
            await moveTo(page, 1, 'name')
            await ctx.take()
            await ctx.setOpt(() => window.__mk('b', 1000))
            let ev = await ctx.take()
            assert.deepEqual(ev, [['a', 'cellMouseLeave', 'name', 1], ['a', 'rowMouseLeave', 'ip', 1]])
            await moveTo(page, 1, 'cnt')
            assert.deepEqual(await ctx.take(), [['b', 'cellMouseEnter', 'cnt', 1001], ['b', 'rowMouseEnter', 'cnt', 1001]])
            await parkMouse(page)
            assert.deepEqual(await ctx.take(), [['b', 'cellMouseLeave', 'cnt', 1001], ['b', 'rowMouseLeave', 'cnt', 1001]])
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('CB4 回呼內同步更換 opt(離開事件、點擊、sortChange): 最後畫面為最後給予者, 與元件之資料及點到之列一致, 不拋錯', async function() {
        let ctx = await open()
        try {
            let page = ctx.page
            let swap = (name) => ctx.setOpt((n) => window.__mk('a', 0, {
                [n]: function() {
                    window.__ev2.push(['swap', n])
                    window.__vm.opt = window.__mk('c', 2000)
                },
            }), name)
            //離開事件(更換資料時送出)
            await swap('cellMouseLeave')
            await moveTo(page, 1, 'ip')
            await ctx.take()
            await ctx.setOpt(() => window.__mk('b', 1000))
            await page.evaluate(() => window.__vm.$nextTick())
            assert.deepEqual((await ctx.take()).map((e) => e.slice(0, 2)), [['swap', 'cellMouseLeave'], ['a', 'rowMouseLeave']])
            await assertConsistent(ctx, 2000)
            //點擊: 同一動作之 rowClick 收到原本之列
            await parkMouse(page)
            await swap('cellClick')
            await moveTo(page, 1, 'ip')
            await ctx.take()
            await page.mouse.down()
            await page.mouse.up()
            assert.deepEqual((await ctx.take()).filter((e) => !e[1].includes('Mouse')), [['swap', 'cellClick'], ['a', 'rowClick', 'ip', 1]])
            await assertConsistent(ctx, 2000)
            //sortChange
            await parkMouse(page)
            await swap('sortChange')
            await ctx.take()
            await page.locator('#t .wst-scroller thead th:nth-child(1) button').click()
            assert.deepEqual(await ctx.take(), [['swap', 'sortChange']])
            await assertConsistent(ctx, 2000)
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('CB5 回呼內銷毀元件(進入、離開、點擊、sortChange、更換資料時之離開): 不拋錯; 離開事件內銷毀者, 停留中之列仍收到離開事件, 其後不再送進入事件', async function() {
        let run = async (name, act, want) => {
            let ctx = await open()
            try {
                await ctx.setOpt((n) => window.__mk('a', 0, {
                    [n]: function() {
                        window.__ev2.push(['destroy', n])
                        window.__vm.$destroy()
                    },
                }), name)
                await act(ctx)
                await ctx.page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
                assert.deepEqual((await ctx.take()).map((e) => e.slice(0, 2)), want, name)
                assert.equal(await ctx.page.evaluate(() => window.__vm._isDestroyed), true)
                assert.deepEqual(await ctx.labels(), [], name)
                assertNoErrors(ctx)
            }
            finally {
                await ctx.close()
            }
        }
        await run('cellMouseEnter', (ctx) => moveTo(ctx.page, 1, 'ip'), [['destroy', 'cellMouseEnter']])
        await run('cellMouseLeave', async (ctx) => {
            await moveTo(ctx.page, 1, 'ip')
            await moveTo(ctx.page, 2, 'ip')
        }, [['a', 'cellMouseEnter'], ['a', 'rowMouseEnter'], ['destroy', 'cellMouseLeave'], ['a', 'rowMouseLeave']])
        await run('cellClick', async (ctx) => {
            await moveTo(ctx.page, 1, 'ip')
            await ctx.take()
            await ctx.page.mouse.down()
            await ctx.page.mouse.up()
        }, [['destroy', 'cellClick'], ['a', 'rowClick']])
        await run('sortChange', (ctx) => ctx.page.locator('#t .wst-scroller thead th:nth-child(1) button').click(), [['destroy', 'sortChange']])
        await run('rowMouseLeave', async (ctx) => {
            await moveTo(ctx.page, 1, 'ip')
            await ctx.take()
            await ctx.setOpt(() => window.__mk('b', 1000))
        }, [['a', 'cellMouseLeave'], ['destroy', 'rowMouseLeave']])
    })

    it('CB6 更換資料時之離開事件內讀取元件之方法: 得到已換齊之新資料, 引數則為進入當時之列', async function() {
        let ctx = await open()
        try {
            let page = ctx.page
            await ctx.setOpt(() => window.__mk('a', 0, {
                cellMouseLeave: function(key, row) {
                    let t = window.__vm.$refs.t
                    window.__seen = { id: row.id, now: t.getNowData()[0].id, disp: t.getDisplayData()[0].id, keys: t.getDisplayDataKeys(), n: t.n }
                },
            }))
            await moveTo(page, 1, 'ip')
            await ctx.setOpt(() => {
                let opt = window.__mk('b', 1000)
                opt.rows = opt.rows.slice(0, 7)
                opt.keys = ['id', 'name']
                return opt
            })
            assert.deepEqual(await page.evaluate(() => window.__seen), { id: 1, now: 1000, disp: 1000, keys: ['id', 'name'], n: 7 })
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

})

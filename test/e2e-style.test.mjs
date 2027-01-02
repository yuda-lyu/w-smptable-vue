//e2e: 對齊、列與欄之樣式、元件高度
//spec: 元件 JSDoc(README 之 API 一覽): defHeadAlignH、kpHeadAlignH、defCellAlignH、kpCellAlignH 預設 'center', 值為 'left'、'center'、'right';
//      kpRowStyle 之函數給予該列該 key 之值, 回傳之 style 合併於該列, 任一函數拋錯時該列不套用任何樣式; kpColStyle 之函數(無引數)回傳之 style 合併於該欄各儲存格; height 預設 300, 數字為 px, 另收 CSS 字串
import assert from 'assert'
import { PNG } from 'pngjs'
import { LAUNCH_HOOK_TIMEOUT_MS } from './tools/e2eLib.mjs'
import { pageUrl, openPage, ensureBrowser, assertNoErrors, wheelTo, parkMouse, tableInfo } from './tools/e2e-setup.mjs'


let ROW_BG = [255, 230, 200] //宿主頁 p=style 之 kpRowStyle(cnt >= 500 之列)
let COL_COLOR = 'rgb(0, 0, 255)' //宿主頁 p=style 之 kpColStyle(name 欄)
let KPROW_MSG = '[w-smptable-vue] opt.kpRowStyle function threw, no style is applied to the row'


//alignGeom, 各欄表頭內容(按鈕或靜態標籤)與第一個可視列之儲存格文字, 相對於其所在格之內容框(扣除邊框與內距)之位置
function alignGeom(page) {
    return page.evaluate(() => {
        let sc = document.querySelector('#t .wst-scroller')
        let box = (el) => {
            let b = el.getBoundingClientRect()
            let cs = getComputedStyle(el)
            let l = b.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft)
            let r = b.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight)
            return { l, r }
        }
        let rel = (cell, inner) => {
            let c = box(cell)
            let b = inner.getBoundingClientRect()
            return { dl: b.left - c.l, dr: c.r - b.right, dc: (b.left + b.right) / 2 - (c.l + c.r) / 2, slack: (c.r - c.l) - b.width }
        }
        let heads = Array.from(sc.querySelectorAll('thead th')).map((th) => rel(th, th.querySelector('.wst-hbtn')))
        let tr = sc.querySelector('tbody tr.wst-row')
        let cells = Array.from(tr.querySelectorAll('td')).map((td) => {
            let rg = document.createRange()
            rg.selectNodeContents(td.querySelector('.wst-cell'))
            return rel(td, rg)
        })
        return { heads, cells }
    })
}


function assertAlign(g, align, label) {
    //前提: 內容寬小於格寬至少 20px, 三種對齊可由位置分辨
    assert.ok(g.slack >= 20, `${label}: 格寬須大於內容(slack ${g.slack})`)
    if (align === 'left') {
        assert.ok(Math.abs(g.dl) <= 1, `${label}: 靠左(dl ${g.dl})`)
    }
    else if (align === 'right') {
        assert.ok(Math.abs(g.dr) <= 1, `${label}: 靠右(dr ${g.dr})`)
    }
    else {
        assert.ok(Math.abs(g.dc) <= 1, `${label}: 置中(dc ${g.dc})`)
        assert.ok(Math.abs(g.dl) > 5 && Math.abs(g.dr) > 5, `${label}: 置中而非貼邊(dl ${g.dl}, dr ${g.dr})`)
    }
}


//rowStyles, 可視之資料列: cnt 值、列之底色(computed)、列高、各欄 .wst-cell 之字色、id 格左上角內側之畫面座標
function rowStyles(page) {
    return page.evaluate(() => {
        let sc = document.querySelector('#t .wst-scroller')
        let rc = sc.getBoundingClientRect()
        let hb = sc.querySelector('thead th').getBoundingClientRect().bottom
        return Array.from(sc.querySelectorAll('tbody tr.wst-row'))
            .filter((tr) => {
                let b = tr.getBoundingClientRect()
                return b.top >= hb && b.bottom <= rc.top + sc.clientHeight
            })
            .map((tr) => {
                let tds = Array.from(tr.querySelectorAll('td'))
                let b = tr.getBoundingClientRect()
                let b0 = tds[0].getBoundingClientRect()
                return {
                    ri: Number(tr.getAttribute('data-ri')),
                    cnt: Number(tds[2].innerText),
                    bg: getComputedStyle(tr).backgroundColor,
                    h: b.height,
                    colors: tds.map((td) => getComputedStyle(td.querySelector('.wst-cell')).color),
                    probe: { x: b0.left + 3, y: b.top + 3 },
                }
            })
    })
}


async function pixelAt(page, x, y) {
    let buf = await page.screenshot({ clip: { x: Math.floor(x), y: Math.floor(y), width: 1, height: 1 } })
    let png = PNG.sync.read(buf)
    return [png.data[0], png.data[1], png.data[2]]
}


describe('e2e-style', function() {

    before(async function() {
        this.timeout(LAUNCH_HOOK_TIMEOUT_MS)
        await ensureBrowser()
    })

    it('ST1 對齊: 未給時表頭與儲存格皆置中; defHeadAlignH、kpHeadAlignH、defCellAlignH、kpCellAlignH 依欄套用', async function() {
        let keys = ['id', 'ip', 'cnt', 'name', 'note']
        //未給對齊(只加寬欄)
        let ctx = await openPage(pageUrl('table.html', '?n=200&p=widths&w=900'))
        try {
            await parkMouse(ctx.page)
            let g = await alignGeom(ctx.page)
            keys.forEach((k, i) => {
                assertAlign(g.heads[i], 'center', `預設 表頭 ${k}`)
                assertAlign(g.cells[i], 'center', `預設 儲存格 ${k}`)
            })
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
        //表頭預設 left、cnt 為 right; 儲存格預設 right、name 為 left
        ctx = await openPage(pageUrl('table.html', '?n=200&p=style&w=900'))
        try {
            await parkMouse(ctx.page)
            let g = await alignGeom(ctx.page)
            keys.forEach((k, i) => {
                assertAlign(g.heads[i], k === 'cnt' ? 'right' : 'left', `p=style 表頭 ${k}`)
                assertAlign(g.cells[i], k === 'name' ? 'left' : 'right', `p=style 儲存格 ${k}`)
            })
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('ST2 kpRowStyle 依該列 cnt 之值(>= 500)加底色(畫面像素可見), kpColStyle 改 name 欄字色; 列高不變; 捲動後重用之列亦正確', async function() {
        let ctx = await openPage(pageUrl('table.html', '?n=5000&p=style&w=900'))
        try {
            let page = ctx.page
            for (let target of [0, 85000]) {
                await wheelTo(page, target)
                await parkMouse(page)
                let rows = await rowStyles(page)
                assert.ok(rows.length >= 8, `scrollTop ${target}: 可視列數 ${rows.length}`)
                let nOn = 0
                let nOff = 0
                for (let r of rows) {
                    let on = r.cnt >= 500
                    assert.strictEqual(r.bg === `rgb(${ROW_BG.join(', ')})`, on, `列 ${r.ri}(cnt ${r.cnt})之底色 ${r.bg}`)
                    assert.strictEqual(r.h, 34, `列 ${r.ri} 之高`)
                    r.colors.forEach((c, ci) => {
                        assert.strictEqual(c === COL_COLOR, ci === 3, `列 ${r.ri} 第 ${ci} 欄字色 ${c}`)
                    })
                    let px = await pixelAt(page, r.probe.x, r.probe.y)
                    if (on) {
                        nOn++
                        assert.ok(px.every((v, i) => Math.abs(v - ROW_BG[i]) <= 3), `列 ${r.ri} 底色像素 ${px}`)
                    }
                    else {
                        nOff++
                        assert.ok(px.some((v, i) => Math.abs(v - ROW_BG[i]) > 20), `列 ${r.ri} 不加底色之像素 ${px}`)
                    }
                }
                assert.ok(nOn > 0 && nOff > 0, `scrollTop ${target}: 加底色 ${nOn} 列、未加 ${nOff} 列`)
            }
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('ST4 kpRowStyle 任一函數拋錯: 該列不套用任何 key 之樣式(不論拋錯者在前或在後), 其餘各列照常; 可點擊之游標與列高不受影響; 提示一次, console 不含錯誤文字', async function() {
        //spec: opt.kpRowStyle JSDoc: 任一函數拋錯時該列不套用任何 key 之樣式, 其餘各列照常套用, 並於 console 提示一次(不含錯誤文字)
        for (let log of [true, false]) {
            let ctx = await openPage(pageUrl('table.html', '?n=5'))
            try {
                let rows = await ctx.page.evaluate(async (log) => {
                    window.__diag = []
                    let opt = {
                        keys: ['a', 'b'],
                        rowClick: () => {},
                        kpRowStyle: {
                            a: (v) => {
                                if (v === 'bad-first') {
                                    throw new Error('CANARY first')
                                }
                                return { color: 'rgb(1, 2, 3)', height: '99px' }
                            },
                            b: (v) => {
                                if (v === 'bad-last') {
                                    throw new Error('CANARY last')
                                }
                                return { backgroundColor: 'rgb(4, 5, 6)' }
                            },
                        },
                        rows: [{ a: 'x', b: 'x' }, { a: 'bad-first', b: 'x' }, { a: 'x', b: 'bad-last' }, { a: 'y', b: 'y' }],
                    }
                    if (log) {
                        opt.funLog = (label, safe, detail) => window.__diag.push({ label, safe, msg: detail && detail.message })
                    }
                    window.__vm.opt = opt
                    await window.__vm.$nextTick()
                    await window.__vm.$nextTick()
                    return Array.from(document.querySelectorAll('#t .wst-row')).map((tr) => ({
                        color: tr.style.color,
                        bg: tr.style.backgroundColor,
                        cursor: tr.style.cursor,
                        h: tr.getBoundingClientRect().height,
                    }))
                }, log)
                let styled = { color: 'rgb(1, 2, 3)', bg: 'rgb(4, 5, 6)', cursor: 'pointer', h: 34 }
                let plain = { color: '', bg: '', cursor: 'pointer', h: 34 }
                assert.deepStrictEqual(rows, [styled, plain, plain, styled], `各列之樣式(funLog ${log})`)
                let diag = await ctx.page.evaluate(() => window.__diag)
                let all = await ctx.cap.items()
                let own = all.filter((m) => String(m.args[0]).startsWith('[w-smptable-vue]'))
                if (log) {
                    assert.deepStrictEqual(diag.map((d) => [d.label, d.safe.colKey, d.safe.errType]), [[KPROW_MSG, 'a', 'Error']], '經 funLog 提示一次')
                    assert.strictEqual(own.length, 0, '給 funLog 時不寫 console')
                }
                else {
                    assert.deepStrictEqual(own.map((m) => m.args[0]), [KPROW_MSG], '於 console 提示一次')
                    assert.ok(!JSON.stringify(all).includes('CANARY'), 'console 不含錯誤文字')
                }
                assertNoErrors(ctx)
            }
            finally {
                await ctx.close()
            }
        }
    })

    it('ST3 height: 數字為 px; 有效之 CSS 高度字串照用; 未給、負數、無效之 CSS 字串時為 300(仍為虛擬捲動)', async function() {
        //視窗高 800(e2e-setup 之 VIEWPORT): 37vh 為 296px
        //spec: height 先判非負數字, 其餘字串須為有效之 CSS 高度(CSS.supports), 否則用預設 300(README height)
        let cases = [['250', 250], ['37vh', 296], ['none', 300], ['-5', 300], ['abc', 300]]
        for (let [h, expH] of cases) {
            let ctx = await openPage(pageUrl('table.html', `?n=500&h=${h}`))
            try {
                let hh = await ctx.page.evaluate(() => document.querySelector('#t .wst-scroller').getBoundingClientRect().height)
                assert.strictEqual(hh, expH, `h=${h}`)
                //虛擬捲動: 只繪製可視範圍附近之列(500 列遠多於 300px 可容納者)
                let info = await tableInfo(ctx.page)
                assert.ok(info.nDom < 500, `h=${h} 繪製 ${info.nDom} 列`)
                assertNoErrors(ctx)
            }
            finally {
                await ctx.close()
            }
        }
    })

})

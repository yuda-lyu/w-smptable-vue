//e2e: 欄寬量測不受祖先元素 transform(縮放)影響(如縮放過場中之對話框內掛載表格)
//spec(元件 JSDoc 與 README〈欄寬與 DOM 結構〉):
//  S1 欄寬依版面寬度量測, 不受祖先元素之 transform 縮放影響: 祖先縮放(靜態、過場中、實際過場)下掛載之欄寬同無縮放
//     (容許 ±1px: 變形後之矩形有浮點與量化之雜訊, 逐字還原有 0.01px 內之誤差, 欄寬另有 2px 餘裕, 儲存格不截字); 祖先之 CSS zoom 同(Chromium);
//     縮放比於量測當下由參考元素之矩形寬對版面寬(offsetWidth)求得, 其版面寬不假設為固定值;
//  S2 祖先縮放與 kpColStyle 之字寬樣式各自生效、不互相抵銷: 量測用之儲存格自身之 zoom(改變文字寬度)與 transform(不改變版面寬度)於祖先縮放下之欄寬, 同無祖先縮放者;
//  S3 量測不可得(祖先為 display:none 或縮放為 0, 量得之寬皆為 0)時不寫入字寬快取: 其後祖先可見且重新套用 opt 即得正確欄寬;
//  S4 量測表(.wst-measure)內另有版面寬度固定之參考元素 .wst-measure-ref(寬 1000px、高 0), 量測表仍只有一個 table.wst-table
//  S5 祖先含旋轉者不校正(參考元素之矩形高不為 0; 縮放比 1, 量得之寬同未校正, 欄寬不爆量、不塌陷, 不為 null 而不寫快取): 旋轉不屬支援範圍(README), 此處釘住失效模式之上限; 旋轉 180 度(等同 scale(-1))與縮放加極小旋轉仍校正
//祖先元素由宿主頁之 xs 查詢字串包一層 div#xf(其 style 為 xs 之值)
import assert from 'assert'
import { LAUNCH_HOOK_TIMEOUT_MS } from './tools/e2eLib.mjs'
import { pageUrl, openPage, ensureBrowser, assertNoErrors, colFit } from './tools/e2e-setup.mjs'


let KEYS = ['id', 'ip', 'cnt', 'name', 'note']
let BASE_Q = 'n=12&w=900&h=500' //12 列全部繪製(rowBuffer 預設 10), 最末列(note 最長)亦在其中
let PAD = 22 //左右內距 20 + 餘裕 2(viewCore 之 CELL_PAD_X、CELL_SLACK)
let TOL = 1


//open, 開宿主頁(12 列); xs 為祖先元素 div#xf 之 style
function open(extra = '', xs = null, opt = {}) {
    let q = `?${BASE_Q}` + (extra ? `&${extra}` : '') + (xs !== null ? `&xs=${encodeURIComponent(xs)}` : '')
    return openPage(pageUrl('table.html', q), opt)
}


//layoutColWs, 各顯示欄之欄寬(computed width, 版面寬度, 不含祖先之變形)
function layoutColWs(page) {
    return page.evaluate(() => Array.from(document.querySelectorAll('#t .wst-scroller thead th')).map((th) => parseFloat(getComputedStyle(th).width)))
}


//ancestorScale, 祖先元素 div#xf 目前之水平縮放比(computed transform 之 a)
function ancestorScale(page) {
    return page.evaluate(() => new DOMMatrix(getComputedStyle(document.getElementById('xf')).transform).a)
}


//fitAt, 各欄之欄寬(版面寬度)與其內容之實際寬度(由顯示中之 DOM 量得之矩形含祖先縮放 s, 除以 s 還原為版面寬度; 不經元件之量測表)
async function fitAt(page, s) {
    let fit = await colFit(page)
    let ws = await layoutColWs(page)
    return fit.map((f, i) => ({ colW: ws[i], headW: f.headW / s, textMax: f.textMax / s, clipped: f.clipped, nRows: f.nRows }))
}


//expected, 由顯示中之 DOM 獨立算出之欄寬: ceil(max(表頭內容寬, 儲存格最大文字寬)) + 內距與餘裕
function expected(f) {
    return Math.ceil(Math.max(f.headW, f.textMax)) + PAD
}


//assertFits, 各欄之欄寬為預期值(容許 ±TOL), 儲存格不被截斷
function assertFits(fit, label) {
    assert.strictEqual(fit.length, KEYS.length, `${label}: 欄數`)
    for (let i = 0; i < fit.length; i++) {
        let f = fit[i]
        assert.strictEqual(f.nRows, 12, `${label} ${KEYS[i]}: 12 列全部繪製`)
        assert.strictEqual(f.clipped, 0, `${label} ${KEYS[i]}: 儲存格被截斷 ${f.clipped} 列(欄寬 ${f.colW}, 文字寬 ${f.textMax})`)
        assert.ok(Math.abs(f.colW - expected(f)) <= TOL, `${label} ${KEYS[i]}: 欄寬 ${f.colW}, 預期 ${expected(f)}(表頭 ${f.headW}, 文字 ${f.textMax})`)
    }
}


//assertSameWs, 兩組欄寬逐欄相差不超過 tol
function assertSameWs(a, b, label, tol = TOL) {
    assert.strictEqual(a.length, b.length, `${label}: 欄數`)
    for (let i = 0; i < a.length; i++) {
        assert.ok(Math.abs(a[i] - b[i]) <= tol, `${label} ${KEYS[i]}: ${a[i]} 對 ${b[i]}(全部 ${JSON.stringify(a)} 對 ${JSON.stringify(b)})`)
    }
}


//plainWs, 無祖先縮放之欄寬(extra 為宿主頁之其他查詢字串), 同一組設定只量一次
let plainCache = new Map()
function plainWs(extra = '') {
    if (!plainCache.has(extra)) {
        plainCache.set(extra, (async () => {
            let ctx = await open(extra)
            try {
                return await layoutColWs(ctx.page)
            }
            finally {
                await ctx.close()
            }
        })())
    }
    return plainCache.get(extra)
}


//patchHeads, 宿主改變表頭文字為尚未量測過之字元(重新量測), 一次 $nextTick 內讀各欄寬(元件於 watcher 內同步量測)
function patchHeads(page) {
    return page.evaluate(async () => {
        let vm = window.__vm
        vm.opt = Object.assign({}, vm.opt, { kpHead: Object.assign({}, vm.opt.kpHead, { name: 'Ŵ測試欄寬ＷＷ', note: 'ŶŸ備註欄位名稱' }) })
        await vm.$nextTick()
        return Array.from(document.querySelectorAll('#t .wst-scroller thead th')).map((th) => parseFloat(getComputedStyle(th).width))
    })
}


describe('e2e-xform', function() {

    before(async function() {
        this.timeout(LAUNCH_HOOK_TIMEOUT_MS)
        await ensureBrowser()
    })

    it('XF1 祖先元素 transform: scale(s) 下掛載(縮小與放大各數值): 欄寬 = 版面寬度之文字寬 + 內距(由顯示之 DOM 獨立算出), 同無縮放者, 不截字(S1)', async function() {
        let base = await plainWs()
        for (let s of [0.2, 0.37, 0.5, 0.8, 1.5, 2.5]) {
            let ctx = await open('', `transform: scale(${s})`)
            try {
                let page = ctx.page
                //前提: 祖先確實縮放(量測值含縮放, 預期與量測才有鑑別力)
                assert.ok(Math.abs(await ancestorScale(page) - s) < 1e-9, `祖先縮放 ${s}`)
                assertFits(await fitAt(page, s), `scale(${s})`)
                assertSameWs(await layoutColWs(page), base, `scale(${s}) 對無縮放`)
                assertNoErrors(ctx)
            }
            finally {
                await ctx.close()
            }
        }
        //極小之縮放(參考元素之矩形寬小於或等於 1px, 縮放比仍為有效之正數): 欄寬同無縮放(只比對無縮放者, 顯示中之 DOM 矩形過小而不足以獨立算出預期)
        for (let s of [0.0005, 0.001, 0.01]) {
            let ctx = await open('', `transform: scale(${s})`)
            try {
                let page = ctx.page
                assert.ok(Math.abs(await ancestorScale(page) - s) < 1e-9, `祖先縮放 ${s}`)
                assertSameWs(await layoutColWs(page), base, `scale(${s}) 對無縮放`)
                assertNoErrors(ctx)
            }
            finally {
                await ctx.close()
            }
        }
    })

    it('XF2祖先縮放(非等比、鏡射)與 autoFitColumn: 欄寬(依容器版面寬放寬後)同無縮放(S1)', async function() {
        let base = await plainWs('af=1')
        for (let xs of ['transform: scale(0.3)', 'transform: scale(0.5, 0.25)', 'transform: scaleX(-1)']) {
            let ctx = await open('af=1', xs)
            try {
                let ws = await layoutColWs(ctx.page)
                //autoFit 後各欄依比例放寬, 末欄補餘數: 量測差異(±1)可使各欄差數 px, 合計恆等於容器寬
                assertSameWs(ws, base, `${xs} af=1`, 3)
                assert.strictEqual(ws.reduce((a, b) => a + b, 0), base.reduce((a, b) => a + b, 0), `${xs}: 合計等於容器寬`)
                assertNoErrors(ctx)
            }
            finally {
                await ctx.close()
            }
        }
    })

    it('XF3 祖先縮放 + kpColStyle 之字寬樣式(字級、字距、字重、字型、大小寫): 欄寬同無祖先縮放者; 量測用儲存格自身之 transform(不改變版面寬度)於祖先縮放下仍被取消(S2)', async function() {
        let plainFont = await plainWs('cs=font')
        let plainXform = await plainWs('cs=xform')
        let ctx = await open('cs=font', 'transform: scale(0.4)')
        try {
            assert.ok(Math.abs(await ancestorScale(ctx.page) - 0.4) < 1e-9)
            assertFits(await fitAt(ctx.page, 0.4), 'cs=font + scale(0.4)')
            assertSameWs(await layoutColWs(ctx.page), plainFont, 'cs=font + scale(0.4) 對 cs=font 無縮放')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
        //cs=xform: font 之各欄樣式再加 transform、scale、rotate; 祖先另縮放 0.4(兩層變形並存; 顯示之儲存格自身帶變形, 其矩形含之, 不由顯示之 DOM 另算預期)
        ctx = await open('cs=xform', 'transform: scale(0.4)')
        try {
            assertSameWs(await layoutColWs(ctx.page), plainXform, 'cs=xform + scale(0.4) 對 cs=xform 無縮放')
            assertSameWs(await layoutColWs(ctx.page), plainFont, 'cs=xform + scale(0.4) 對 cs=font 無縮放(transform 類不改變欄寬)')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('XF4 祖先縮放與儲存格自身之 zoom(改變文字寬度, 非繼承之屬性)分別生效、不互相抵銷: 祖先 scale(0.5) 且 ip 欄 zoom: 2 者, 欄寬同只有 zoom 者(ip 加寬), 不同於只有祖先縮放者(S2)', async function() {
        let base = await plainWs()
        let plainZoom = await plainWs('cs=zoom')
        //前提: zoom 確實使 ip 欄加寬(ip: zoom 2), 否則下列比較無鑑別力
        assert.ok(plainZoom[1] > base[1] + 30, `zoom 之 ip 欄寬 ${plainZoom[1]} 對基準 ${base[1]}`)
        for (let s of [0.5, 0.25, 2]) {
            let ctx = await open('cs=zoom', `transform: scale(${s})`)
            try {
                assert.ok(Math.abs(await ancestorScale(ctx.page) - s) < 1e-9)
                let ws = await layoutColWs(ctx.page)
                assertSameWs(ws, plainZoom, `cs=zoom + scale(${s}) 對 cs=zoom 無縮放`)
                //s = 0.5 時 zoom 2 與祖先縮放之積為 1(顯示之矩形寬同未縮放未 zoom): 欄寬須為 zoom 後之值, 不得同基準
                assert.ok(ws[1] > base[1] + 30, `scale(${s}) ip 欄寬 ${ws[1]} 不得同基準 ${base[1]}(zoom 被抵銷)`)
                assert.ok(ws[3] > base[3] + 10, `scale(${s}) name 欄寬 ${ws[3]} 不得同基準 ${base[3]}(zoom 被抵銷)`)
                assert.ok(Math.abs(ws[0] - base[0]) <= TOL && Math.abs(ws[2] - base[2]) <= TOL, '無 zoom 之 id、cnt 欄同基準')
                assertNoErrors(ctx)
            }
            finally {
                await ctx.close()
            }
        }
    })

    it('XF5 過場中掛載(縮放過場固定於 scale(0.4)): 欄寬同無縮放; 其後過場結束(scale(1))再量測尚未量測過之字元, 與無縮放者相同(快取內各字元之寬度不含縮放)(S1)', async function() {
        let base = await plainWs()
        let ctx = await open('', 'animation: xfk 1000s linear -250s paused both')
        try {
            let page = ctx.page
            assert.ok(Math.abs(await ancestorScale(page) - 0.4) < 1e-9, '過場中: 縮放 0.4')
            assertFits(await fitAt(page, 0.4), '過場中')
            assertSameWs(await layoutColWs(page), base, '過場中對無縮放')
            //過場結束: 祖先回到 scale(1), 改表頭文字(含新字元)重新量測; 對照: 無祖先之新頁面做同樣之改動
            await page.evaluate(() => {
                let xf = document.getElementById('xf')
                xf.style.animation = 'none'
                xf.style.transform = 'none'
            })
            assert.ok(Math.abs(await ancestorScale(page) - 1) < 1e-9, '過場結束: 縮放 1')
            let after = await patchHeads(page)
            let ctx2 = await open()
            try {
                let ref = await patchHeads(ctx2.page)
                assertSameWs(after, ref, '過場結束後改表頭: 同無縮放之新頁面')
            }
            finally {
                await ctx2.close()
            }
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('XF6 實際之縮放過場(CSS 動畫 scale(0.2) 至 scale(1), 200ms; fill-mode both): 表格掛載(第一次量測)時祖先已套用縮放(< 0.9)且該動畫存在, 動畫跑完後欄寬同無縮放(S1)', async function() {
        let base = await plainWs()
        //記錄元件第一次量測(讀量測表內元素之矩形)當下祖先之縮放比與動畫之數量; fill-mode both 使動畫開始前之縮放亦為 from(0.2), 本案驗證之前提是
        //「掛載當下祖先為縮放狀態(缺陷之觸發條件)」與「該動畫確實存在並於其後跑完」, 不主張第一次量測時動畫之時鐘已大於 0
        let initScript = () => {
            let orig = Element.prototype.getBoundingClientRect
            window.__scaleAtFirstMeasure = null
            window.__animsAtFirstMeasure = null
            Element.prototype.getBoundingClientRect = function() {
                if (window.__scaleAtFirstMeasure === null && this.closest && this.closest('.wst-measure')) {
                    let xf = document.getElementById('xf')
                    window.__scaleAtFirstMeasure = xf ? new DOMMatrix(getComputedStyle(xf).transform).a : null
                    window.__animsAtFirstMeasure = document.getAnimations().length
                }
                return orig.apply(this, arguments)
            }
        }
        let ctx = await open('', 'animation: xfk 200ms linear both', { initScript })
        try {
            let page = ctx.page
            //前提: 第一次量測時祖先尚在縮放中(< 0.9)且動畫存在, 否則本案無鑑別力
            let s0 = await page.evaluate(() => window.__scaleAtFirstMeasure)
            assert.ok(s0 !== null && s0 < 0.9, `第一次量測時之祖先縮放 ${s0}`)
            assert.strictEqual(await page.evaluate(() => window.__animsAtFirstMeasure), 1, '第一次量測時祖先之縮放動畫存在')
            let states = await page.evaluate(async () => {
                let as = document.getAnimations()
                await Promise.all(as.map((a) => a.finished))
                return as.map((a) => a.playState)
            })
            assert.deepStrictEqual(states, ['finished'], '縮放動畫跑完')
            assert.ok(Math.abs(await ancestorScale(page) - 1) < 1e-9, '過場結束: 縮放 1')
            assertFits(await fitAt(page, 1), '過場結束後')
            assertSameWs(await layoutColWs(page), base, '過場結束後對無縮放')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('XF7 量測不可得(祖先 scale(0) 或 display:none): 不寫入字寬快取; 其後祖先可見並重新套用 opt 即得正確欄寬, 同無縮放(S3)', async function() {
        let base = await plainWs()
        let cases = [
            {
                name: 'scale(0)',
                xs: 'transform: scale(0)',
                show: () => {
                    document.getElementById('xf').style.transform = 'none'
                },
            },
            {
                name: 'display:none',
                xs: 'display: none',
                show: () => {
                    document.getElementById('xf').style.display = 'block'
                },
            },
        ]
        for (let c of cases) {
            let ctx = await open('', c.xs)
            try {
                let page = ctx.page
                let sizes = await page.evaluate(() => {
                    let st = window.__vm.$refs.t.$_st
                    return { th: st.cw.th.size, td: st.cw.td.size, sig: st.cw.sig.size }
                })
                assert.deepStrictEqual(sizes, { th: 0, td: 0, sig: 0 }, `${c.name}: 量測不可得, 字寬快取為空(不得寫入 0 寬度)`)
                //祖先可見後重新套用 opt(同內容之新物件): 重新量測
                await page.evaluate(c.show)
                let ws = await page.evaluate(async () => {
                    window.__vm.opt = Object.assign({}, window.__vm.opt)
                    await window.__vm.$nextTick()
                    return Array.from(document.querySelectorAll('#t .wst-scroller thead th')).map((th) => parseFloat(getComputedStyle(th).width))
                })
                assertSameWs(ws, base, `${c.name} 可見後重新套用 opt`)
                assertFits(await fitAt(page, 1), `${c.name} 可見後`)
                assertNoErrors(ctx)
            }
            finally {
                await ctx.close()
            }
        }
    })

    it('XF8 祖先元素之 CSS zoom(同為使矩形寬含縮放之祖先樣式)亦同一機制還原: 欄寬同無縮放, 不截字; zoom 與 transform 並存時依其積(S1)', async function() {
        let plainFont = await plainWs('cs=font')
        let cases = [
            { xs: 'zoom: 0.5', z: 0.5 },
            { xs: 'zoom: 2', z: 2 },
            { xs: 'zoom: 1.3', z: 1.3 },
            { xs: 'zoom: 0.5; transform: scale(2)', z: 1 },
        ]
        for (let c of cases) {
            let ctx = await open('cs=font', c.xs)
            try {
                let page = ctx.page
                let ws = await layoutColWs(page)
                assertSameWs(ws, plainFont, `cs=font + ${c.xs}`)
                //儲存格不被截斷(scrollWidth 與 clientWidth 皆為該元素之版面寬度)
                let fit = await colFit(page)
                assert.deepStrictEqual(fit.map((f) => f.clipped), [0, 0, 0, 0, 0], `${c.xs}: 儲存格被截斷`)
                //前提: 祖先確實使矩形寬含縮放(元件量得之縮放比 = z)
                let k = await page.evaluate(() => window.__vm.$refs.t.getScaleX())
                assert.ok(Math.abs(k - c.z) < 1e-6, `${c.xs}: 縮放比 ${k}`)
                assertNoErrors(ctx)
            }
            finally {
                await ctx.close()
            }
        }
    })

    it('XF9 量測表(.wst-measure)內有參考元素 .wst-measure-ref(版面寬 1000px、高 0、絕對定位), 量測表仍只有一個 table.wst-table; 元件根之外無此元素(S4)', async function() {
        let ctx = await open()
        try {
            let r = await ctx.page.evaluate(() => {
                let root = document.querySelector('#t')
                let ms = root.querySelector('.wst-measure')
                let ref = ms.querySelector('.wst-measure-ref')
                return {
                    nRefAll: document.querySelectorAll('.wst-measure-ref').length,
                    nRefInMeasure: ms.querySelectorAll('.wst-measure-ref').length,
                    w: ref ? ref.offsetWidth : null,
                    h: ref ? ref.offsetHeight : null,
                    pos: ref ? getComputedStyle(ref).position : null,
                    nTables: ms.querySelectorAll('table.wst-table').length,
                    inScroller: ref ? root.querySelector('.wst-scroller').contains(ref) : null,
                }
            })
            assert.deepStrictEqual(r, { nRefAll: 1, nRefInMeasure: 1, w: 1000, h: 0, pos: 'absolute', nTables: 1, inScroller: false })
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('XF10 縮放比由參考元素之矩形寬對其版面寬(offsetWidth)之比求得, 兩者皆於量測當下讀取: 宿主改變參考元素之寬度(400px)後, 祖先 scale(0.5) 下量測新字元之結果同無縮放(S1、S4)', async function() {
        let ctx = await open('', 'transform: scale(0.5)')
        try {
            let page = ctx.page
            assert.ok(Math.abs(await ancestorScale(page) - 0.5) < 1e-9, '祖先縮放 0.5')
            //宿主覆寫參考元素之寬度(元件之版面寬不假設為 1000)
            let w = await page.evaluate(() => {
                let ref = document.querySelector('#t .wst-measure-ref')
                ref.style.width = '400px'
                return { off: ref.offsetWidth, rect: ref.getBoundingClientRect().width, k: window.__vm.$refs.t.getScaleX() }
            })
            assert.strictEqual(w.off, 400, '參考元素版面寬 400')
            assert.ok(Math.abs(w.rect - 200) < 1e-6, `參考元素矩形寬 ${w.rect}`)
            assert.ok(Math.abs(w.k - 0.5) < 1e-9, `縮放比 ${w.k}`)
            //改表頭為尚未量測過之字元, 於縮放下重新量測; 對照: 無祖先之新頁面做同樣之改動
            let after = await patchHeads(page)
            let ctx2 = await open()
            try {
                let ref = await patchHeads(ctx2.page)
                assertSameWs(after, ref, '參考元素寬 400px 且祖先 scale(0.5): 改表頭後同無縮放之新頁面')
            }
            finally {
                await ctx2.close()
            }
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('XF11 祖先元素含旋轉(含接近或等於 90 度): 不校正(縮放比為 1, 不為 |cos|, 不為 null), 欄寬為有限值且在無旋轉者之 0.9 至 3 倍內(不爆量、不塌陷), 重新量測亦同; 旋轉 180 度(等同 scale(-1))與縮放加 0.01 度旋轉(未達 0.057 度)仍校正, 欄寬同無祖先變形(S5)', async function() {
        let base = await plainWs()
        let getK = (page) => page.evaluate(() => window.__vm.$refs.t.getScaleX())
        let assertBounded = (ws, ref, label) => {
            assert.strictEqual(ws.length, ref.length, `${label}: 欄數`)
            for (let i = 0; i < ws.length; i++) {
                assert.ok(Number.isFinite(ws[i]) && ws[i] >= ref[i] * 0.9 && ws[i] <= ref[i] * 3, `${label} ${KEYS[i]}: 欄寬 ${ws[i]}, 無旋轉者 ${ref[i]}(應在其 0.9 至 3 倍內)`)
            }
        }
        //無旋轉者重新量測之對照(同一組改動之表頭)
        let ctxP = await open()
        let basePatched
        try {
            basePatched = await patchHeads(ctxP.page)
        }
        finally {
            await ctxP.close()
        }
        for (let deg of [10, 45, 80, 89, 90, 91, 135]) {
            let ctx = await open('', `transform: rotate(${deg}deg)`)
            try {
                let page = ctx.page
                //前提: 祖先確實旋轉(量測值含旋轉, 預期才有鑑別力): computed transform 之 b 為 sin
                let b = await page.evaluate(() => new DOMMatrix(getComputedStyle(document.getElementById('xf')).transform).b)
                assert.ok(Math.abs(b - Math.sin(deg * Math.PI / 180)) < 1e-5, `祖先旋轉 ${deg} 度(computed transform 之 b = ${b})`)
                assert.strictEqual(await getK(page), 1, `旋轉 ${deg} 度: 縮放比為 1(不校正)`)
                assertBounded(await layoutColWs(page), base, `rotate(${deg}deg)`)
                assertBounded(await patchHeads(page), basePatched, `rotate(${deg}deg) 改表頭後重新量測`)
                assert.strictEqual(await getK(page), 1, `旋轉 ${deg} 度重新量測後: 縮放比為 1`)
                assertNoErrors(ctx)
            }
            finally {
                await ctx.close()
            }
        }
        //旋轉並縮放: 同不校正(縮放部分亦不還原, 縮放比為 1)
        let ctxS = await open('', 'transform: rotate(30deg) scale(0.5)')
        try {
            assert.strictEqual(await getK(ctxS.page), 1, '旋轉 30 度並縮放 0.5: 縮放比為 1')
            assertNoErrors(ctxS)
        }
        finally {
            await ctxS.close()
        }
        //旋轉 180 度為 scale(-1)(矩形高為 0), 仍校正: 欄寬同無祖先變形
        let ctx180 = await open('', 'transform: rotate(180deg)')
        try {
            assert.strictEqual(await getK(ctx180.page), 1, '旋轉 180 度: 縮放比 1(|a| = 1)')
            assertSameWs(await layoutColWs(ctx180.page), base, 'rotate(180deg) 對無祖先變形')
            assertNoErrors(ctx180)
        }
        finally {
            await ctx180.close()
        }
        //縮放加 0.01 度旋轉(矩形高對矩形寬之比 1.7e-4 未達 1e-3): 視為無旋轉, 仍依縮放校正
        let ctxT = await open('', 'transform: scale(0.5) rotate(0.01deg)')
        try {
            let k = await getK(ctxT.page)
            assert.ok(Math.abs(k - 0.5) < 1e-3, `縮放 0.5 加 0.01 度旋轉: 縮放比 ${k}`)
            assertSameWs(await layoutColWs(ctxT.page), base, 'scale(0.5) rotate(0.01deg) 對無祖先變形')
            assertNoErrors(ctxT)
        }
        finally {
            await ctxT.close()
        }
    })

})

//e2e: 欄寬量測(依顯示之文字寬度): kpColStyle 套用於量測、kpCellExtraWidth、量測用之表之 DOM 結構
//spec(元件 JSDoc 與 README〈欄寬與 DOM 結構〉):
//  S1 欄寬依該欄儲存格實際顯示之文字寬度量測(含該欄 kpColStyle 回傳之樣式: 字級、字距、字重、字型、大小寫轉換等影響文字寬度者, 其寫法與顯示之 style 相同, 為 Vue 之 style 處理), 寬 = ceil(max(表頭文字寬 + 排序圖示, 儲存格最大文字寬)) + 左右內距 20 + 餘裕 2, 儲存格不截字;
//  S2 kpColStyle 不影響文字寬度者(如只改文字色與底色)與無樣式之欄寬相同; 函數拋錯或回傳非物件(字串、null、陣列)時視為未給(欄寬同未設), 拋錯提示一次且不含錯誤文字;
//  S3 transform 類(transform、scale、rotate)不改變版面寬度: 與影響字寬之樣式併用時, 欄寬同只有字寬樣式者(量測用之儲存格取消其變形);
//  S4 opt.kpCellExtraWidth: 各欄之儲存格額外寬度(px, 非負有限數或十進位數字字串, 預設 0, 無效值取 0), 加於該欄儲存格最大文字寬之後再計欄寬; 不加於表頭寬、有 kpHeadWidth 之欄與無資料列時不加; 無效值於 opt.debug 時提示(不含值);
//  S5 量測用之表同為 table.wst-table, 宿主對 .wst-table 之字型樣式同時作用於量測; 顯示中之表頭以 .wst-scroller thead th 取得
import assert from 'assert'
import { LAUNCH_HOOK_TIMEOUT_MS } from './tools/e2eLib.mjs'
import { pageUrl, openPage, ensureBrowser, assertNoErrors, colFit } from './tools/e2e-setup.mjs'
import { own, hasText, PREFIX } from './tools/consoleCapture.mjs'
import * as viewCore from '../src/components/viewCore.mjs'


let KEYS = ['id', 'ip', 'cnt', 'name', 'note']
let BASE_Q = 'n=12&w=900&h=500' //12 列全部繪製(rowBuffer 預設 10), 最末列(note 最長)亦在其中
let PAD = 22 //左右內距 20 + 餘裕 2(viewCore 之 CELL_PAD_X、CELL_SLACK)
let XW_MSG = `${PREFIX} invalid opt.kpCellExtraWidth[<key>]: must be a non-negative number, using default 0`
let KPCOL_MSG = `${PREFIX} opt.kpColStyle function threw, the style is ignored`
let NOT_APPLIED_MSG = `${PREFIX} opt.kpColStyle is not applied when measuring column width`


//open, 開宿主頁(12 列)
function open(extra = '', opt = {}) {
    return openPage(pageUrl('table.html', `?${BASE_Q}&${extra}`), opt)
}


//expected, 由顯示中之 DOM 獨立算出之欄寬(不經元件之量測表): ceil(max(表頭內容寬, 儲存格最大文字寬 + 額外寬)) + 內距與餘裕
function expected(f, extra = 0) {
    return Math.ceil(Math.max(f.headW, f.textMax + extra)) + PAD
}


//assertFits, 各欄之欄寬為預期值(容許 ±1: 元件以逐字寬度之和量測, 瀏覽器對整段文字之量法可有小於 1px 之差), 儲存格不被截斷
function assertFits(fit, label, keys = KEYS) {
    assert.strictEqual(fit.length, KEYS.length, `${label}: 欄數`)
    for (let i = 0; i < fit.length; i++) {
        let f = fit[i]
        if (keys.indexOf(KEYS[i]) < 0) {
            continue
        }
        assert.strictEqual(f.nRows, 12, `${label} ${KEYS[i]}: 12 列全部繪製`)
        assert.strictEqual(f.clipped, 0, `${label} ${KEYS[i]}: 儲存格被截斷 ${f.clipped} 列(欄寬 ${f.colW}, 文字寬 ${f.textMax})`)
        assert.ok(Math.abs(f.colW - expected(f)) <= 1, `${label} ${KEYS[i]}: 欄寬 ${f.colW}, 預期 ${expected(f)}(表頭 ${f.headW}, 文字 ${f.textMax})`)
    }
}


//colWs, 各欄寬
function colWs(fit) {
    return fit.map((f) => f.colW)
}


//baseFit, 無樣式(p=basic)之各欄量測, 各測試共用之基準; 並確認基準自身符合預期(量測無偏差)
let basePromise = null
function baseFit() {
    if (!basePromise) {
        basePromise = (async () => {
            let ctx = await open()
            try {
                let fit = await colFit(ctx.page)
                assertFits(fit, '基準')
                return fit
            }
            finally {
                await ctx.close()
            }
        })()
    }
    return basePromise
}


//xwQ, opt.kpCellExtraWidth 之查詢字串
function xwQ(v) {
    return `xw=${encodeURIComponent(JSON.stringify(v))}`
}


//measureRowCells, 量測列之儲存格數(量測用之儲存格量測後須移除, 只留無樣式之一格)
function measureRowCells(page) {
    return page.evaluate(() => document.querySelector('.wst-measure tbody tr').children.length)
}


//applyOptAndRead, 宿主改變 opt(name 為頁內之預設改動)後, 一次 $nextTick 內讀各欄寬(元件於 watcher 內同步量測, 不得再延後), 之後等版面穩定再讀一次
function applyOptAndRead(page, name) {
    return page.evaluate(async (nm) => {
        let patches = {
            font24: () => ({ kpColStyle: { cnt: () => ({ fontSize: '24px', letterSpacing: '4px', fontWeight: 700 }) } }),
            none: () => ({ kpColStyle: {} }),
        }
        window.__vm.opt = Object.assign({}, window.__vm.opt, patches[nm]())
        await window.__vm.$nextTick()
        let w = () => Array.from(document.querySelectorAll('#t .wst-scroller thead th')).map((th) => th.getBoundingClientRect().width)
        let atTick = w()
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        return { atTick, later: w() }
    }, name)
}


describe('e2e-colwidth', function() {

    before(async function() {
        this.timeout(LAUNCH_HOOK_TIMEOUT_MS)
        await ensureBrowser()
    })

    it('CW1 kpColStyle 之字級、字距、字重、字型、font 簡寫、大小寫轉換套用於欄寬量測: 欄寬 = 顯示之文字寬 + 內距, 不截字(S1); 未給樣式之欄寬同無樣式', async function() {
        let base = await baseFit()
        let ctx = await open('cs=font')
        try {
            let fit = await colFit(ctx.page)
            assertFits(fit, 'cs=font')
            assert.strictEqual(await measureRowCells(ctx.page), 1, '量測用之儲存格量測後已移除, 量測列只留無樣式之一格')
            //前提: 樣式確實使文字寬度改變(以免預期與基準相同而無鑑別力)
            assert.ok(fit[2].textMax > base[2].textMax + 20, `cnt 字寬 ${fit[2].textMax} 對基準 ${base[2].textMax}`)
            assert.ok(fit[1].textMax > base[1].textMax + 20, `ip 字寬 ${fit[1].textMax} 對基準 ${base[1].textMax}`)
            assert.ok(fit[4].textMax < base[4].textMax - 100, `note 字寬 ${fit[4].textMax} 對基準 ${base[4].textMax}(縮小字級與轉小寫)`)
            //有樣式之欄寬與基準不同(cnt、name、ip 變寬, note 變窄), 無樣式之 id 同基準
            assert.ok(fit[1].colW > base[1].colW + 15, 'ip 變寬')
            assert.ok(fit[2].colW > base[2].colW + 5, 'cnt 變寬')
            assert.ok(fit[3].colW > base[3].colW + 10, 'name 變寬')
            assert.ok(fit[4].colW < base[4].colW - 100, 'note 變窄')
            assert.strictEqual(fit[0].colW, base[0].colW, '無樣式之 id 同基準')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('CW2 kpColStyle 之寫法經 Vue 之 style 處理(與顯示同): kebab-case 之鍵、值帶 !important、自訂屬性 --x、供應商前綴(textSecurity、text-security)皆套用於量測(S1)', async function() {
        let ctx = await open('cs=vue')
        try {
            let page = ctx.page
            //前提: 顯示之儲存格確實套用了各寫法(欄寬之預期由顯示之 DOM 算出, 樣式未生效則預期與量測皆同基準而無鑑別力)
            let cs = await page.evaluate(() => {
                let tds = Array.from(document.querySelector('#t .wst-scroller tbody tr.wst-row').children)
                return tds.map((td) => ({ fs: getComputedStyle(td).fontSize, ts: getComputedStyle(td).webkitTextSecurity }))
            })
            assert.strictEqual(cs[0].fs, '40px', 'id: 自訂屬性 --cw 與 var()')
            assert.strictEqual(cs[1].ts, 'disc', 'ip: kebab-case 之 text-security 經供應商前綴')
            assert.strictEqual(cs[3].fs, '22px', 'name: 值帶 !important')
            assert.strictEqual(cs[4].ts, 'disc', 'note: camelCase 之 textSecurity 經供應商前綴')
            let fit = await colFit(page)
            assertFits(fit, 'cs=vue')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('CW3 只改文字色、底色、底線(不影響文字寬度)之 kpColStyle: 欄寬同無樣式(S2); 與無樣式者共用字寬快取(量測用之字元寬度讀取次數相同), 影響字寬者另有快取(次數較多)', async function() {
        let base = await baseFit()
        //計數: 量測表內之行內元素之 getBoundingClientRect 呼叫次數(每個未快取之字元一次)
        let counter = () => {
            let orig = Element.prototype.getBoundingClientRect
            window.__nSpanRect = 0
            Element.prototype.getBoundingClientRect = function() {
                if (this.tagName === 'SPAN' && this.closest && this.closest('.wst-measure')) {
                    window.__nSpanRect++
                }
                return orig.apply(this, arguments)
            }
        }
        let counts = {}
        for (let cs of ['', 'cs=paint', 'cs=font']) {
            let ctx = await open(cs, { initScript: counter })
            try {
                counts[cs] = await ctx.page.evaluate(() => window.__nSpanRect)
                if (cs === 'cs=paint') {
                    assert.deepStrictEqual(colWs(await colFit(ctx.page)), colWs(base), 'cs=paint 之欄寬同無樣式')
                    //前提: 樣式確實套用於顯示(底色與字色)
                    let st = await ctx.page.evaluate(() => {
                        let td = document.querySelector('#t .wst-scroller tbody tr.wst-row').children[0]
                        return { color: getComputedStyle(td).color, bg: getComputedStyle(td).backgroundColor }
                    })
                    assert.deepStrictEqual(st, { color: 'rgb(200, 0, 0)', bg: 'rgb(240, 240, 255)' })
                }
                assertNoErrors(ctx)
            }
            finally {
                await ctx.close()
            }
        }
        assert.ok(counts[''] > 20, `基準之量測次數 ${counts['']}`)
        assert.strictEqual(counts['cs=paint'], counts[''], `paint 與無樣式之量測次數 ${JSON.stringify(counts)}`)
        assert.ok(counts['cs=font'] > counts[''] + 10, `font 之量測次數 ${JSON.stringify(counts)}`)
    })

    it('CW4 kpColStyle 之函數拋錯、回傳非物件(字串、null、陣列): 視為未給, 欄寬同無樣式; 拋錯經診斷出口提示一次, 不含錯誤文字(S2)', async function() {
        let base = await baseFit()
        //拋錯: 經 funLog 之診斷(label, safe, detail), 顯示與量測各呼叫該函數但提示只一次
        let ctx = await open('cs=throw&log=fun')
        try {
            assert.deepStrictEqual(colWs(await colFit(ctx.page)), colWs(base), '欄寬同無樣式')
            let logs = await ctx.page.evaluate(() => window.__logs)
            assert.deepStrictEqual(logs.map((l) => l.label), [KPCOL_MSG], '提示一次')
            assert.strictEqual(JSON.parse(logs[0].safe).colKey, 'cnt')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
        //拋錯: 未給 funLog 時經 console, 不含錯誤文字
        ctx = await open('cs=throw')
        try {
            assert.deepStrictEqual(colWs(await colFit(ctx.page)), colWs(base), '欄寬同無樣式')
            let all = await ctx.cap.items()
            assert.deepStrictEqual(own(all).map((m) => m.args[0]), [KPCOL_MSG])
            assert.strictEqual(hasText(all, 'CANARY'), false, '診斷不含錯誤文字')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
        //非物件: 視為未給, 無提示
        ctx = await open('cs=nonobj&log=fun')
        try {
            assert.deepStrictEqual(colWs(await colFit(ctx.page)), colWs(base), '欄寬同無樣式')
            assert.deepStrictEqual(await ctx.page.evaluate(() => window.__logs), [], '無提示')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('CW5 transform、scale、rotate 不改變版面寬度: 於影響字寬之樣式上再加變形, 量測不受其變形影響(量測元素取消之), 欄寬同只有字寬樣式者(cs=font)(S3)', async function() {
        //參照: 只有影響字寬之樣式(同 cs=xform 去掉變形); 變形須與影響字寬之樣式併用, 量測才會改用帶樣式之量測元素(簽章不同於無樣式者)
        let ctxRef = await open('cs=font')
        let ref = null
        try {
            ref = colWs(await colFit(ctxRef.page))
        }
        finally {
            await ctxRef.close()
        }
        let ctx = await open('cs=xform')
        try {
            //前提: 變形確實套用於顯示之儲存格(computed 之 transform 不為 none)
            let tf = await ctx.page.evaluate(() => {
                let tds = Array.from(document.querySelector('#t .wst-scroller tbody tr.wst-row').children)
                return [tds[1], tds[3], tds[2], tds[4]].map((td) => {
                    let c = getComputedStyle(td)
                    return `${c.transform}|${c.scale}|${c.rotate}`
                })
            })
            assert.ok(tf[0].startsWith('matrix(2, 0, 0, 2'), `ip transform ${tf[0]}`)
            assert.ok(tf[1].includes('|2|') || tf[1].includes('| 2'), `name scale ${tf[1]}`)
            assert.ok(tf[2].endsWith('|90deg'), `cnt rotate ${tf[2]}`)
            assert.ok(tf[3].startsWith('matrix(2, 0, 0, 2'), `note transform(帶 !important) ${tf[3]}`)
            assert.deepStrictEqual(colWs(await colFit(ctx.page)), ref, '欄寬同只有字寬樣式者(變形不影響量測)')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('CW6 opt 改變後於一次 $nextTick 內已依新 kpColStyle 重新量測(同步, 不延後); 無 kpColStyle 再改為有時亦然', async function() {
        let ctx = await open()
        try {
            let page = ctx.page
            let r = await applyOptAndRead(page, 'font24')
            assert.deepStrictEqual(r.atTick, r.later, '一次 nextTick 內即為終態')
            assert.ok(r.atTick[2] >= 70, `cnt 變寬 ${r.atTick[2]}`)
            assertFits(await colFit(page), '改為有樣式')
            assert.strictEqual(await measureRowCells(page), 1, '重新量測後量測用之儲存格已移除')
            //再改回無 kpColStyle: 回到基準
            let base = await baseFit()
            let r2 = await applyOptAndRead(page, 'none')
            assert.deepStrictEqual(r2.atTick, colWs(base), '回到基準')
            assert.deepStrictEqual(r2.later, colWs(base))
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('CW7 量測用儲存格無法依 Vue 建立時(__patch__ 不可用): 該欄以無樣式量測並提示一次(固定詞彙, 不含值), 其餘行為不變, 不拋錯', async function() {
        let ctx = await open('cs=font&log=fun')
        try {
            let page = ctx.page
            let base = await baseFit()
            //實例上之自有 __patch__ 蓋過原型者: 只令量測用之呼叫(oldVnode 為 undefined)失敗, 元件自身之渲染(oldVnode 為元素或 vnode)照常
            for (let mode of ['throw', 'nonelement']) {
                await page.evaluate(async (m) => {
                    window.__logs.length = 0
                    let t = window.__vm.$refs.t
                    let orig = Object.getPrototypeOf(t).__patch__ || t.__patch__
                    t.__patch__ = function(oldV, newV, ...args) {
                        if (oldV === undefined) {
                            if (m === 'throw') {
                                throw new Error('CANARY_patch')
                            }
                            return undefined
                        }
                        return orig.call(this, oldV, newV, ...args)
                    }
                    window.__vm.opt = Object.assign({}, window.__vm.opt) //重新套用 opt(重新量測)
                    await window.__vm.$nextTick()
                    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
                }, mode)
                let fit = await colFit(ctx.page)
                //各欄以無樣式量測: 欄寬同基準之量測(顯示仍帶樣式, 文字被截, 故不比對預期)
                assert.deepStrictEqual(colWs(fit), colWs(base), `${mode}: 以無樣式量測`)
                let logs = await page.evaluate(() => window.__logs)
                assert.deepStrictEqual(logs.map((l) => l.label), [NOT_APPLIED_MSG], `${mode}: 提示一次(有樣式之 4 欄共一則)`)
                assert.ok(!JSON.stringify(logs).includes('font'), `${mode}: 不含樣式之值`)
                assert.ok(!JSON.stringify(logs).includes('CANARY_patch'), `${mode}: 不含錯誤文字`)
            }
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('CW8 量測之字寬簽章涵蓋本機 Chromium 中會改變文字寬度之 computed 屬性(FONT_SIG_PROPS 之依據): 逐一對全部 computed 屬性設候選值, 單獨改變文字寬度者皆在簽章表內(或為已知之例外)', async function() {
        this.timeout(120000)
        let ctx = await open()
        try {
            let page = ctx.page
            let found = await page.evaluate(() => {
                //於宿主頁另建一個獨立之探測表(與元件無關), 量測一段文字(white-space:pre 之行內元素)之寬度
                let holder = document.createElement('div')
                holder.style.cssText = 'position:absolute;left:0;top:600px;font-family:Arial,sans-serif;font-size:13px;'
                holder.innerHTML = '<table><tbody><tr><td id="pTd"><div><span id="pSp" style="white-space:pre">Hello World 123 iiWW ffi 中文字 ÀÉÎ</span></div></td></tr></tbody></table>'
                document.body.appendChild(holder)
                let td = document.getElementById('pTd')
                let sp = document.getElementById('pSp')
                let names = Array.from(getComputedStyle(td))
                let cands = ['2', '10px', '30px', '3px', '200%', '2em', 'bold', '900', 'italic', 'oblique', 'uppercase', 'lowercase', 'capitalize', 'full-width', 'small-caps', 'all-small-caps', 'monospace', 'serif', 'Georgia', 'vertical-rl', 'sideways', 'disc', 'circle', 'condensed', 'expanded', 'ultra-expanded', '150%', 'none', 'normal', 'large', 'xx-large', 'smaller', 'tabular-nums', 'proportional-nums', 'no-common-ligatures', 'all', 'ideograph-alpha', 'space-first', 'trim-start', 'geometricPrecision', 'optimizeLegibility', 'optimizeSpeed', '"liga" 0', '"wght" 900', '"wdth" 50', 'sub', 'super', 'ordinal', 'slashed-zero', 'jis78', '0', '1', '0.5', 'auto', 'emoji']
                let base = sp.getBoundingClientRect().width
                let out = []
                for (let n of names) {
                    for (let v of cands) {
                        td.style.removeProperty(n)
                        td.style.setProperty(n, v)
                        if (td.style.getPropertyValue(n) === '') {
                            continue
                        }
                        if (Math.abs(sp.getBoundingClientRect().width - base) > 0.01) {
                            out.push(n)
                            break
                        }
                    }
                    td.style.removeProperty(n)
                }
                holder.remove()
                return { out, n: names.length }
            })
            let FONT_SIG_PROPS = viewCore.FONT_SIG_PROPS
            assert.ok(Array.isArray(FONT_SIG_PROPS) && FONT_SIG_PROPS.length > 20, 'viewCore 匯出簽章表 FONT_SIG_PROPS')
            assert.ok(found.n > 300, `computed 屬性數 ${found.n}`)
            assert.ok(found.out.length >= 10, `改變文字寬度之屬性 ${found.out.join(',')}(探測本身須有效)`)
            //例外: display(隱藏之儲存格無欄寬可言)、transform 類(量測時取消, CW5)、簡寫與別名(longhand 已在表內)
            let EXEMPT = ['display', 'scale', 'transform', 'rotate', 'translate', 'font', 'font-variant', '-webkit-writing-mode', '-webkit-text-size-adjust']
            let miss = found.out.filter((n) => FONT_SIG_PROPS.indexOf(n) < 0 && EXEMPT.indexOf(n) < 0)
            assert.deepStrictEqual(miss, [], `改變文字寬度而不在簽章表內之屬性: ${miss.join(',')}`)
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('CW9 opt.kpCellExtraWidth: 加於該欄儲存格最大文字寬之後再計欄寬(整數、小數、數字字串); 未給或 0 者同無額外寬(S4)', async function() {
        let base = await baseFit()
        let K = { name: 30, ip: '12', note: 0.999 }
        let ctx = await open(xwQ(K))
        try {
            let fit = await colFit(ctx.page)
            //整數與數字字串: 欄寬 = 基準 + 額外寬(元件之文字寬為逐字寬度之和, 與基準同一量法, 差恰為額外寬); 預期值另由顯示之文字寬獨立算出(±1)
            assert.strictEqual(fit[3].colW - base[3].colW, 30, 'name(整數)增加 30')
            assert.strictEqual(fit[1].colW - base[1].colW, 12, 'ip(數字字串)增加 12')
            assert.ok(Math.abs(fit[3].colW - expected(base[3], 30)) <= 1, `name 欄寬 ${fit[3].colW}, 預期 ${expected(base[3], 30)}`)
            assert.ok(Math.abs(fit[1].colW - expected(base[1], 12)) <= 1, `ip 欄寬 ${fit[1].colW}, 預期 ${expected(base[1], 12)}`)
            //小數: 進位後計入, 0.999 使欄寬多 1(取整數或四捨五入者為 0)
            assert.strictEqual(fit[4].colW - base[4].colW, 1, 'note(小數 0.999)增加 1')
            assert.strictEqual(fit[0].colW, base[0].colW, '未給之 id 同基準')
            assert.strictEqual(fit[2].colW, base[2].colW, '未給之 cnt 同基準')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
        //小數 0.001: 不使欄寬增加(無條件進位額外寬者為 +1)
        ctx = await open(xwQ({ note: 0.001 }))
        try {
            let fit = await colFit(ctx.page)
            assert.strictEqual(fit[4].colW - base[4].colW, 0, 'note(小數 0.001)不增加')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('CW10 kpCellExtraWidth 只加於儲存格文字寬, 不加於表頭寬: 表頭寬主導之欄, 額外寬使文字加額外寬仍小於表頭寬時欄寬不變, 超過時依文字加額外寬', async function() {
        let base = await baseFit()
        //cnt 之表頭寬(42)大於文字寬(約 21.7): 額外 5 之和(26.7)仍小於表頭寬 → 欄寬不變(若誤加於表頭寬則為 42 + 5)
        let ctx = await open(xwQ({ cnt: 5 }))
        try {
            let fit = await colFit(ctx.page)
            assert.strictEqual(fit[2].colW, base[2].colW, '額外 5 不改變表頭主導之 cnt')
            assert.ok(base[2].headW > base[2].textMax + 5, '前提: 表頭寬大於文字寬加額外寬')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
        //額外 50: 文字 + 50 超過表頭寬 → 依文字
        ctx = await open(xwQ({ cnt: 50 }))
        try {
            let fit = await colFit(ctx.page)
            assert.ok(Math.abs(fit[2].colW - expected(base[2], 50)) <= 1, `cnt 欄寬 ${fit[2].colW}, 預期 ${expected(base[2], 50)}`)
            assert.ok(fit[2].colW > base[2].colW + 20)
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('CW11 cell-render 有文字以外之內容(40px 長條)時, 以 kpCellExtraWidth 補足欄寬, 儲存格不截斷; 未給時被截斷(S4)', async function() {
        //未給: 長條使內容寬於欄(被截斷)
        let ctx = await open('slot=bar')
        let noXw
        try {
            noXw = await colFit(ctx.page)
            assert.ok(noXw[2].clipped > 0, `未給時 cnt 被截斷 ${noXw[2].clipped} 列(內容 ${noXw[2].contentMax}, 欄 ${noXw[2].colW})`)
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
        //給 48(長條 40 + 左距 4 之上限內): 不截斷
        ctx = await open(`slot=bar&${xwQ({ cnt: 48 })}`)
        try {
            let fit = await colFit(ctx.page)
            assert.strictEqual(fit[2].clipped, 0, `cnt 仍被截斷 ${fit[2].clipped} 列(內容 ${fit[2].contentMax}, 欄 ${fit[2].colW})`)
            assert.ok(Math.abs(fit[2].colW - expected(fit[2], 48)) <= 1, `cnt 欄寬 ${fit[2].colW}, 預期 ceil(max(表頭, 文字 + 48)) + 22 = ${expected(fit[2], 48)}`)
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('CW12 kpCellExtraWidth 之無效值取 0(欄寬同無樣式), 不拋錯: 負數、非數字字串、\'0x10\'、\'1e400\'、Infinity、NaN、null、true、陣列、物件; opt 整體非一般物件亦同(S4)', async function() {
        let base = await baseFit()
        let bad = ['abc', '0x10', '1e400', '__neg__', '__Infinity__', '__NaN__', null, true, [], {}, '', '__undef__', '__obj__']
        for (let b of bad) {
            let ctx = await open(xwQ({ ip: b, name: b, note: b, cnt: b, id: b }))
            try {
                assert.deepStrictEqual(colWs(await colFit(ctx.page)), colWs(base), `值 ${JSON.stringify(b)}`)
                assertNoErrors(ctx)
            }
            finally {
                await ctx.close()
            }
        }
        //opt.kpCellExtraWidth 本身非一般物件(數字、字串、陣列、null): 整個取預設
        for (let v of [5, 'abc', [{ name: 30 }], null, true]) {
            let ctx = await open(xwQ(v))
            try {
                assert.deepStrictEqual(colWs(await colFit(ctx.page)), colWs(base), `整體 ${JSON.stringify(v)}`)
                assertNoErrors(ctx)
            }
            finally {
                await ctx.close()
            }
        }
    })

    it('CW13 kpCellExtraWidth 對有 kpHeadWidth 之欄與無資料列時不加(S4)', async function() {
        //p=widths 全部欄皆有 kpHeadWidth: 欄寬照 kpHeadWidth
        let ctx = await open(`p=widths&${xwQ({ id: 50, ip: 50, cnt: 50, name: 50, note: 50 })}`)
        try {
            assert.deepStrictEqual(colWs(await colFit(ctx.page)), [120, 150, 140, 160, 260])
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
        //無資料列: 同未給額外寬(只依表頭)
        let ctx0 = await open('p=empty')
        let w0
        try {
            w0 = await ctx0.page.evaluate(() => Array.from(document.querySelectorAll('#t .wst-scroller thead th')).map((th) => th.getBoundingClientRect().width))
            assertNoErrors(ctx0)
        }
        finally {
            await ctx0.close()
        }
        ctx = await open(`p=empty&${xwQ({ id: 50, ip: 50, cnt: 50, name: 50, note: 50 })}`)
        try {
            let w = await ctx.page.evaluate(() => Array.from(document.querySelectorAll('#t .wst-scroller thead th')).map((th) => th.getBoundingClientRect().width))
            assert.strictEqual(w.length, 5)
            assert.deepStrictEqual(w, w0, '無資料列不加額外寬')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('CW14 kpCellExtraWidth 之無效值於 opt.debug 時經診斷出口提示一次(固定詞彙, 不含值), 未給 debug 不提示; 有效值(含 0)不提示(S4)', async function() {
        let bad = { name: 'CANARY_xw', ip: -5, cnt: '0x10', note: '__Infinity__' }
        //debug + funLog
        let ctx = await open(`dbg=1&log=fun&${xwQ(bad)}`)
        try {
            let logs = await ctx.page.evaluate(() => window.__logs)
            let warns = logs.filter((l) => l.argc === 2 && l.label.indexOf('kpCellExtraWidth') >= 0)
            assert.deepStrictEqual(warns.map((l) => l.label), [XW_MSG], '同一種恰一則')
            assert.deepStrictEqual(JSON.parse(warns[0].safe), { fn: 'w-smptable-vue', reason: 'invalid', key: 'kpCellExtraWidth[<key>]' })
            assert.ok(!JSON.stringify(logs).includes('CANARY'), '不含值')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
        //debug, 未給 funLog: console.warn
        ctx = await open(`dbg=1&${xwQ(bad)}`)
        try {
            let all = await ctx.cap.items()
            assert.deepStrictEqual(own(all).filter((m) => m.args[0].indexOf('kpCellExtraWidth') >= 0).map((m) => [m.type, m.args]), [['warning', [XW_MSG]]])
            assert.strictEqual(hasText(all, 'CANARY'), false)
        }
        finally {
            await ctx.close()
        }
        //未給 debug
        ctx = await open(`log=fun&${xwQ(bad)}`)
        try {
            assert.deepStrictEqual(await ctx.page.evaluate(() => window.__logs), [], '未給 debug 不提示')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
        //有效值(含 0、數字字串)不提示
        ctx = await open(`dbg=1&log=fun&${xwQ({ name: 0, ip: '12', cnt: 5, note: 0.5 })}`)
        try {
            assert.deepStrictEqual(await ctx.page.evaluate(() => window.__logs), [], '有效值不提示')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('CW15 量測用之表同為 table.wst-table(量測表在捲動容器之外、aria-hidden、置於畫面外); 顯示中之表頭以 .wst-scroller thead th 取得, 不以 thead th 或 .wst-table th(README〈欄寬與 DOM 結構〉)(S5)', async function() {
        let ctx = await open()
        try {
            let r = await ctx.page.evaluate(() => {
                let root = document.querySelector('#t')
                let tables = Array.from(root.querySelectorAll('table.wst-table'))
                let sc = root.querySelector('.wst-scroller')
                let ms = root.querySelector('.wst-measure')
                let mt = ms.querySelector('table.wst-table')
                let mr = ms.getBoundingClientRect()
                return {
                    nTables: tables.length,
                    inScroller: tables.map((t) => sc.contains(t)),
                    measureHidden: ms.getAttribute('aria-hidden'),
                    measureInScroller: sc.contains(ms),
                    measureOffscreen: mr.right < 0,
                    measureTableIsWstTable: !!mt,
                    nHeadAll: root.querySelectorAll('thead th').length,
                    nHeadWst: root.querySelectorAll('.wst-table th').length,
                    nHeadShown: root.querySelectorAll('.wst-scroller thead th').length,
                }
            })
            assert.strictEqual(r.nTables, 2, '顯示之表與量測之表皆為 table.wst-table')
            assert.deepStrictEqual(r.inScroller, [true, false], '量測表在捲動容器之外')
            assert.strictEqual(r.measureHidden, 'true')
            assert.strictEqual(r.measureInScroller, false)
            assert.strictEqual(r.measureOffscreen, true, '量測表置於畫面左外側')
            assert.strictEqual(r.measureTableIsWstTable, true)
            assert.strictEqual(r.nHeadShown, 5, '.wst-scroller thead th 為顯示中之 5 欄')
            assert.strictEqual(r.nHeadAll, 6, 'thead th 含量測表之 1 個')
            assert.strictEqual(r.nHeadWst, 6, '.wst-table th 含量測表之 1 個')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
        //kpHeadHide 之欄不顯示: .wst-scroller thead th 為顯示欄數
        ctx = await open('p=hide')
        try {
            let n = await ctx.page.evaluate(() => document.querySelectorAll('#t .wst-scroller thead th').length)
            assert.strictEqual(n, 4)
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('CW16 宿主對 .wst-table td 之字型樣式同時作用於顯示與量測(量測表同為 table.wst-table): 欄寬 = 顯示之文字寬 + 內距, 不截字, 且較無宿主樣式者寬(S5)', async function() {
        let base = await baseFit()
        let ctx = await open('css=big')
        try {
            let fit = await colFit(ctx.page)
            assertFits(fit, 'css=big')
            assert.ok(fit[3].colW > base[3].colW + 5, `name ${fit[3].colW} 對基準 ${base[3].colW}`)
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('CW17 字寬簽章相同之各欄共用一份字寬快取(含各欄之字元); kpColStyle 回傳空物件視為未給(不建量測用之儲存格), 欄寬同無樣式; 每個有樣式之欄只建一次量測用之儲存格(S1、S2)', async function() {
        let base = await baseFit()
        //installPatchCounter, 計量測用之呼叫(__patch__ 之 oldVnode 為 undefined), 再重新套用 opt(重新量測)
        let remeasure = (page) => page.evaluate(async () => {
            let t = window.__vm.$refs.t
            let orig = Object.getPrototypeOf(t).__patch__ || t.__patch__
            window.__nPatch = 0
            t.__patch__ = function(oldV, newV, ...args) {
                if (oldV === undefined) {
                    window.__nPatch++
                }
                return orig.call(this, oldV, newV, ...args)
            }
            window.__vm.opt = Object.assign({}, window.__vm.opt)
            await window.__vm.$nextTick()
            await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
            return window.__nPatch
        })
        //同簽章: ip 與 name 同為 20px(name 另有文字色, 不影響簽章)
        let ctx = await open('cs=same')
        try {
            let page = ctx.page
            assertFits(await colFit(page), 'cs=same', ['ip', 'name'])
            let r = await page.evaluate(() => {
                let st = window.__vm.$refs.t.$_st
                let sigs = Array.from(st.cw.sig.values())
                let rows = window.hostData.genRows(12)
                let miss = (key) => {
                    let out = []
                    for (let row of rows) {
                        for (let ch of String(row[key])) {
                            if (!sigs[0].has(ch)) {
                                out.push(ch)
                            }
                        }
                    }
                    return out
                }
                return { nSig: sigs.length, missIp: miss('ip'), missName: miss('name') }
            })
            assert.strictEqual(r.nSig, 1, '兩欄同簽章: 只有一份快取')
            assert.deepStrictEqual(r.missIp, [], '共用之快取含 ip 欄之全部字元')
            assert.deepStrictEqual(r.missName, [], '共用之快取含 name 欄之全部字元')
            assert.strictEqual(await remeasure(page), 2, '兩個有樣式之欄各建一次量測用之儲存格')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
        //空物件: 視為未給
        ctx = await open('cs=empty')
        try {
            let page = ctx.page
            assert.deepStrictEqual(colWs(await colFit(page)), colWs(base), '欄寬同無樣式')
            assert.strictEqual(await page.evaluate(() => window.__vm.$refs.t.$_st.cw.sig.size), 0, '無字寬簽章之快取')
            assert.strictEqual(await remeasure(page), 0, '空物件不建量測用之儲存格')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('CW18 zoom(非繼承之屬性, 其內層元素之 computed 值為 1)改變文字寬度: 字寬簽章取自量測用之儲存格本身, 帶 zoom 之欄依放大後之文字寬量測, 欄寬 = 顯示之文字寬 + 內距(S1)', async function() {
        let base = await baseFit()
        let ctx = await open('cs=zoom')
        try {
            let fit = await colFit(ctx.page)
            //前提: zoom 確實使顯示之文字加寬(ip: 2 倍, name: 1.5 倍; 欄寬之預期由顯示之 DOM 獨立算出)
            assert.ok(fit[1].textMax > base[1].textMax * 1.8, `ip 字寬 ${fit[1].textMax} 對基準 ${base[1].textMax}`)
            assert.ok(fit[3].textMax > base[3].textMax * 1.3, `name 字寬 ${fit[3].textMax} 對基準 ${base[3].textMax}`)
            for (let i of [1, 3]) {
                assert.ok(Math.abs(fit[i].colW - expected(fit[i])) <= 1, `${KEYS[i]} 欄寬 ${fit[i].colW}, 預期 ${expected(fit[i])}(表頭 ${fit[i].headW}, 文字 ${fit[i].textMax})`)
            }
            assert.ok(fit[1].colW > base[1].colW + 30, `ip 欄寬 ${fit[1].colW} 對基準 ${base[1].colW}`)
            assert.strictEqual(fit[0].colW, base[0].colW, '無樣式之 id 同基準')
            assert.strictEqual(fit[2].colW, base[2].colW, '無樣式之 cnt 同基準')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

})

//e2e: head-tooltip slot(接口名稱同 w-aggrid-vue)轉為表頭按鈕之原生 title
//spec(元件 JSDoc〈head-tooltip〉與 README〈與 w-aggrid-vue 之差異〉):
//  T1 給了 head-tooltip slot 時, 取 slot 內容之文字(各非空文字節點一行, 以換行相接; 元素結構與樣式不保留), 設為表頭按鈕(不可排序之欄為表頭文字之 span)之 title; slot props 為 { value(表頭文字), key, order };
//  T2 order 為該欄目前之排序方向 'asc'、'desc', 未排序(含循環至不排序、他欄)為 null; 排序改變時 title 隨之更新;
//  T3 文字為空(無內容、只有空白、v-if 為假)時不設 title(無 title 屬性); 未給 slot 時各欄皆無 title;
//  T4 slot 拋錯時該欄不設 title, 經診斷出口提示一次(固定詞彙、鍵名, 不含錯誤文字), 表格其餘功能不受影響;
//  T5 與 head-render slot 並用時互不影響(表頭內容仍為 head-render 之結果)
//原生 title 之提示框為作業系統繪製, 無頭瀏覽器不顯示, 故斷言 title 屬性(使用者以滑鼠停留所見之提示文字即此屬性)
import assert from 'assert'
import { LAUNCH_HOOK_TIMEOUT_MS } from './tools/e2eLib.mjs'
import { pageUrl, openPage, ensureBrowser, assertNoErrors, parkMouse } from './tools/e2e-setup.mjs'

let KEYS = ['id', 'ip', 'cnt', 'name', 'note']
let HEADS = { id: '序號', ip: 'IP', cnt: '次數', name: '名稱', note: '備註' }
let TIP_MSG = '[w-smptable-vue] head-tooltip slot threw, no title is shown'


//open, 開宿主頁(12 列)
function open(extra = '') {
    return openPage(pageUrl('table.html', `?n=12&w=900&h=500&${extra}`))
}


//titles, 各欄表頭按鈕(可排序)或表頭文字(不可排序)之標籤、class 與 title(無 title 屬性為 null)
function titles(page) {
    return page.evaluate(() => Array.from(document.querySelectorAll('#t .wst-scroller thead th')).map((th) => {
        let el = th.querySelector('.wst-hbtn')
        return { tag: el.tagName.toLowerCase(), isStatic: el.classList.contains('wst-hbtn-static'), title: el.getAttribute('title') }
    }))
}


//clickHead, 以真滑鼠點擊第 i 欄(1 起)之表頭按鈕
async function clickHead(page, i) {
    await page.locator(`#t .wst-scroller thead th:nth-child(${i}) button`).click()
    await parkMouse(page)
    await page.evaluate(() => window.__vm.$nextTick())
}


describe('e2e-headtitle', function() {

    before(async function() {
        this.timeout(LAUNCH_HOOK_TIMEOUT_MS)
        await ensureBrowser()
    })

    it('HT1 head-tooltip slot 之文字設為各欄表頭按鈕之 title, slot props 為 { value, key, order }(T1、T2): 初始 order 皆 null; 點擊排序後僅該欄 order 為 asc, 再點為 desc, 三點回 null', async function() {
        let ctx = await open('ht=text')
        try {
            let page = ctx.page
            let t0 = await titles(page)
            assert.deepStrictEqual(t0.map((x) => x.title), KEYS.map((k) => `${k}|${HEADS[k]}|null`), '初始: key|value|order')
            assert.ok(t0.every((x) => x.tag === 'button' && !x.isStatic), '可排序之欄 title 設於 button')
            //第 2 欄(ip)
            await clickHead(page, 2)
            let t1 = await titles(page)
            assert.deepStrictEqual(t1.map((x) => x.title), KEYS.map((k) => `${k}|${HEADS[k]}|${k === 'ip' ? 'asc' : 'null'}`), 'ip asc, 他欄仍 null')
            await clickHead(page, 2)
            assert.strictEqual((await titles(page))[1].title, 'ip|IP|desc')
            await clickHead(page, 2)
            assert.strictEqual((await titles(page))[1].title, 'ip|IP|null', '循環至不排序')
            //改點第 3 欄: ip 不再為排序欄
            await clickHead(page, 3)
            let t4 = await titles(page)
            assert.deepStrictEqual(t4.map((x) => x.title), KEYS.map((k) => `${k}|${HEADS[k]}|${k === 'cnt' ? 'asc' : 'null'}`))
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('HT2 不可排序之欄: title 設於表頭文字之 span; 自訂排序循環(desc、asc, 不含 null)之 order 依序為 desc、asc、desc; sortInit 之初始 order 於首次繪製即為 desc(T1、T2)', async function() {
        let ctx = await open('p=sortcfg&ht=text')
        try {
            let page = ctx.page
            //自訂循環不含 null 時 order 不會為 null(null 之案見 HT1 之預設循環)
            let t0 = await titles(page)
            assert.strictEqual(t0[4].tag, 'span', 'note 不可排序')
            assert.ok(t0[4].isStatic)
            assert.strictEqual(t0[4].title, 'note|備註|null')
            assert.strictEqual(t0[2].tag, 'button')
            //cnt 之循環為 desc、asc(kpHeadSortingOrder 為 ['desc', 'asc'], 不含 null), 再回 desc
            let seq = []
            for (let i = 0; i < 3; i++) {
                await clickHead(page, 3)
                seq.push((await titles(page))[2].title)
            }
            assert.deepStrictEqual(seq, ['cnt|次數|desc', 'cnt|次數|asc', 'cnt|次數|desc'])
            //不可排序之欄之 title 不受影響
            assert.strictEqual((await titles(page))[4].title, 'note|備註|null')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
        ctx = await open('p=sortinit&ht=text')
        try {
            let t = await titles(ctx.page)
            assert.strictEqual(t[2].title, 'cnt|次數|desc', 'sortInit 之 cnt 初始即 desc')
            assert.strictEqual(t[0].title, 'id|序號|null')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('HT3 文字為空(無內容、只有空白、v-if 為假)之欄不設 title; 未給 slot 時各欄皆無 title(T3)', async function() {
        for (let q of ['', 'ht=empty', 'ht=blank']) {
            let ctx = await open(q)
            try {
                let t = await titles(ctx.page)
                assert.strictEqual(t.length, KEYS.length)
                assert.deepStrictEqual(t.map((x) => x.title), KEYS.map(() => null), `${q || '未給 slot'}: 無 title 屬性`)
                assertNoErrors(ctx)
            }
            finally {
                await ctx.close()
            }
        }
        //只有 cnt 欄有內容(其餘 v-if 為假)
        let ctx = await open('ht=cnt')
        try {
            let t = await titles(ctx.page)
            assert.deepStrictEqual(t.map((x) => x.title), [null, null, 'tip-次數', null, null])
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('HT4 slot 內含巢狀元素: 取各非空文字節點(以換行相接), 元素與註解不保留(T1)', async function() {
        let ctx = await open('ht=html')
        try {
            let t = await titles(ctx.page)
            assert.deepStrictEqual(t.map((x) => x.title), KEYS.map((k) => `粗\n-\n${HEADS[k]}\n尾`))
            //title 為文字而非 HTML: 不含標籤字元
            assert.ok(t.every((x) => !/[<>]/.test(x.title)))
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('HT5 slot 拋錯: 各欄不設 title, 經診斷出口提示一次(固定詞彙與鍵名, 不含錯誤文字), 表格之排序等功能不受影響(T4)', async function() {
        let ctx = await open('ht=throw&log=fun')
        try {
            let page = ctx.page
            let t0 = await titles(page)
            assert.deepStrictEqual(t0.map((x) => x.title), KEYS.map(() => null), '拋錯之欄無 title')
            let logs = await page.evaluate(() => window.__logs)
            assert.deepStrictEqual(logs.map((l) => l.label), [TIP_MSG], '同一份設定下提示一次(多欄拋錯共一則)')
            assert.strictEqual(JSON.parse(logs[0].safe).colKey, 'id', '鍵名為首個拋錯之欄')
            assert.ok(!logs[0].label.includes('CANARY_tip') && !logs[0].safe.includes('CANARY_tip'), '訊息與安全欄位不含錯誤文字(第 3 引數 detail 為 funLog 之專屬通道, 同 kpColStyle 等之診斷輸出)')
            //排序後重繪仍不重複提示, 且排序照常
            await clickHead(page, 1)
            let order = await page.evaluate(() => document.querySelector('#t .wst-scroller thead th').getAttribute('aria-sort'))
            assert.strictEqual(order, 'ascending')
            assert.deepStrictEqual((await page.evaluate(() => window.__logs)).map((l) => l.label), [TIP_MSG], '重繪不重複提示')
            //未給 funLog 時經 console, 預設不含錯誤文字(診斷出口之共通規則)
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
        ctx = await open('ht=throw')
        try {
            assert.ok(!JSON.stringify(ctx.logs).includes('CANARY_tip'), 'console 輸出不含錯誤文字')
            assert.ok(ctx.logs.some((m) => m.text.includes(TIP_MSG)), '預設經 console 提示')
            //console 之提示非 error/warning 以外之 pageerror
            assert.deepStrictEqual(ctx.pageErrors, [])
        }
        finally {
            await ctx.close()
        }
    })

    it('HT6 與 head-render slot 並用: 表頭內容為 head-render 之結果, title 仍為 head-tooltip 之文字(T5)', async function() {
        let ctx = await open('slot=head&ht=text')
        try {
            let page = ctx.page
            let heads = await page.evaluate(() => Array.from(document.querySelectorAll('#t .wst-scroller thead th .sh')).map((e) => e.textContent))
            assert.deepStrictEqual(heads, KEYS.map((k) => `[${HEADS[k]}]`), '表頭內容為 head-render')
            assert.deepStrictEqual((await titles(page)).map((x) => x.title), KEYS.map((k) => `${k}|${HEADS[k]}|null`))
            await clickHead(page, 4)
            assert.strictEqual((await titles(page))[3].title, 'name|名稱|asc')
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

    it('HT7 head-tooltip 不影響欄寬量測與表頭結構: 欄寬同未給 slot; 量測用之表頭無 title', async function() {
        let ctx0 = await open()
        let ctx1 = await open('ht=text')
        try {
            let w = (ctx) => ctx.page.evaluate(() => Array.from(document.querySelectorAll('#t .wst-scroller thead th')).map((th) => th.getBoundingClientRect().width))
            assert.deepStrictEqual(await w(ctx1), await w(ctx0))
            let mt = await ctx1.page.evaluate(() => document.querySelectorAll('#t .wst-measure [title]').length)
            assert.strictEqual(mt, 0, '量測用之表無 title')
        }
        finally {
            await ctx0.close()
            await ctx1.close()
        }
    })

})

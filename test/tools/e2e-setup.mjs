//e2e 共用層: 只放專案組態與專案專屬原語(宿主頁網址、開頁與等待、中介檔目錄、表格之量測)
//共用實作一律經 e2eLib.mjs 引用 w-package-tools-e2e, 本檔與測試檔皆不得自行啟動瀏覽器
import fs from 'fs'
import path from 'path'
import assert from 'assert'
import { fileURLToPath, pathToFileURL } from 'url'
import { launchBrowser, openCasePage, waitUntilExist } from './e2eLib.mjs'
import { captureConsole } from './consoleCapture.mjs'
import { getUmd } from './srcDist.mjs'


//projRoot, 本模組位於 test/tools/, 上兩層為專案根; 相對路徑一律由此解析
export const projRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
export const testDir = path.join(projRoot, 'test')

//VIEWPORT, 各案例之確定性視窗
const VIEWPORT = { width: 1000, height: 800 }


//pageUrl, 宿主頁(test/pages/)之網址; 宿主頁以相對路徑載入 node_modules 之 vue 與 dist/w-smptable-vue.umd.js, 後者由 openPage 改以現行 src 之打包結果供應(見 srcDist.mjs)
export function pageUrl(name, query = '') {
    return pathToFileURL(path.join(testDir, 'pages', name)).href + query
}


//routeUmd, 宿主頁對 dist/w-smptable-vue.umd.js 之請求改以受測之 umd(getUmd)回應; 回傳 { n }, n 為回應之次數
async function routeUmd(page) {
    let body = await getUmd()
    let hit = { n: 0 }
    await page.route(/^file:\/\/.*\/dist\/w-smptable-vue\.umd\.js$/, async (route) => {
        hit.n++
        await route.fulfill({ status: 200, contentType: 'application/javascript; charset=utf-8', body })
    })
    return hit
}


//useTmpDir, 各測試檔專用之中介檔目錄 test/_tmp/<name>/(已 gitignore), 由該檔 after 刪除; 不得使用 ./tmp(AI 代理暫存區, 隨時會被清除)
export function useTmpDir(name) {
    let root = path.join(testDir, '_tmp')
    let dir = path.join(root, name)
    return {
        dir,
        file: (fn) => path.join(dir, fn),
        make: () => {
            fs.mkdirSync(dir, { recursive: true })
        },
        clean: () => {
            fs.rmSync(dir, { recursive: true, force: true })
            //test/_tmp 已無其他測試檔之目錄時一併移除; 並行之另一檔可能正要建立, 失敗即略過
            try {
                if (fs.readdirSync(root).length === 0) {
                    fs.rmdirSync(root)
                }
            }
            catch (err) {}
        },
    }
}


//openPage, 每案例一個新瀏覽器與新頁面, 收集 console 與 pageerror, 開頁後等全部元件之 state 為 shown(sel 指定時只等該元件)
//autoInstall: false, 受管瀏覽器之取得於各測試檔之 before 以 ensureBrowser 處理; 案例內不下載
export async function openPage(url, opt = {}) {
    let { viewport = VIEWPORT, sel = '.CompCssWSmptableVue', count = 1, deviceScaleFactor = 1, initScript = null, route = null } = opt
    let browser = await launchBrowser({ autoInstall: false })
    let ctx = {
        browser,
        page: null,
        logs: [],
        pageErrors: [],
        close: async () => {
            await browser.close()
        },
    }
    try {
        let page = await openCasePage(browser, { contextOptions: { viewport, deviceScaleFactor } })
        ctx.page = page
        page.on('console', (m) => ctx.logs.push({ type: m.type(), text: m.text() }))
        page.on('pageerror', (e) => ctx.pageErrors.push(String(e)))
        ctx.cap = captureConsole(page) //各引數之 JSON 值(診斷輸出之斷言用)
        if (initScript) {
            await page.addInitScript(initScript)
        }
        let hit = await routeUmd(page)
        if (route) {
            await route(page) //各案例自訂之本機檔攔截(例如延後送達之字型)
        }
        await page.goto(url, { waitUntil: route ? 'domcontentloaded' : 'load' })
        assert.strictEqual(hit.n, 1, '宿主頁載入之 umd 須為受測者')
        await waitUntilExist(page, `${sel} 之 state 為 shown(${count} 個)`, ({ s, c }) => {
            let els = document.querySelectorAll(s)
            if (els.length < c) {
                return false
            }
            return Array.from(els).every((e) => e.getAttribute('state') === 'shown')
        }, { timeout: 60000, arg: { s: sel, c: count } })
    }
    catch (err) {
        await browser.close()
        throw err
    }
    return ctx
}


//ensureBrowser, 測試檔之 before 內取得受管瀏覽器(本機已有即直接返回; 缺檔才安裝一次), 時限由呼叫端以 LAUNCH_HOOK_TIMEOUT_MS 掛於 before
//受測之 umd 亦於此自現行 src 打包(同一行程一次), 打包失敗時於此明示, 不讓各案例等到逾時
export async function ensureBrowser() {
    await getUmd()
    let b = await launchBrowser()
    await b.close()
}


//assertNoErrors, 頁面不得有 pageerror 或 console error(含 Vue 開發版之 [Vue warn])
export function assertNoErrors(ctx) {
    let errs = ctx.pageErrors.concat(ctx.logs.filter((m) => m.type === 'error' || m.type === 'warning').map((m) => m.text))
    assert.deepStrictEqual(errs, [], 'pageerror 或 console error/warning')
}


//tableInfo, 量測表格之結構: 捲動容器尺寸、表頭高、tbody 總高、實際繪製之資料列數與其列索引範圍、各欄寬
export function tableInfo(page, sel = '#t') {
    return page.evaluate((s) => {
        let root = document.querySelector(s)
        let sc = root.querySelector('.wst-scroller')
        let thead = sc.querySelector('thead')
        let tbody = sc.querySelector('tbody')
        let rows = Array.from(tbody.querySelectorAll('tr.wst-row'))
        let ris = rows.map((r) => Number(r.getAttribute('data-ri')))
        let ths = Array.from(thead.querySelectorAll('th'))
        return {
            clientHeight: sc.clientHeight,
            clientWidth: sc.clientWidth,
            scrollHeight: sc.scrollHeight,
            scrollTop: sc.scrollTop,
            headH: thead.getBoundingClientRect().height,
            tbodyH: tbody.getBoundingClientRect().height,
            nDom: rows.length,
            riMin: ris.length ? Math.min.apply(null, ris) : null,
            riMax: ris.length ? Math.max.apply(null, ris) : null,
            colW: ths.map((th) => th.getBoundingClientRect().width),
            heads: ths.map((th) => th.innerText.trim()),
        }
    }, sel)
}


//colFit, 各顯示欄之欄寬與其內容之實際寬度(由顯示中之 DOM 量得, 不經元件之量測表): 供預期欄寬之獨立算式
//  colW: th 之寬; headW: 表頭內容(排序鈕或靜態標籤)之寬; textMax: 已繪製各列該欄儲存格文字之最大寬(有 cell-render 之 .sc 者取其文字之寬, 否則為儲存格內容之寬; Range 之矩形, 不受 text-overflow 截斷影響);
//  contentMax: 已繪製各列該欄儲存格全部內容(含文字以外者)之最大寬; clipped: 已繪製之儲存格中內容被截斷(scrollWidth 大於 clientWidth)之數量; nRows: 已繪製之列數; cellPad: 儲存格 td 左右內距之合計
export function colFit(page, sel = '#t') {
    return page.evaluate((s) => {
        let sc = document.querySelector(`${s} .wst-scroller`)
        let ths = Array.from(sc.querySelectorAll('thead th'))
        let trs = Array.from(sc.querySelectorAll('tbody tr.wst-row'))
        let rangeW = (el) => {
            let rg = document.createRange()
            rg.selectNodeContents(el)
            return rg.getBoundingClientRect().width
        }
        return ths.map((th, i) => {
            let max = 0
            let maxAll = 0
            let clipped = 0
            let pad = 0
            for (let tr of trs) {
                let td = tr.children[i]
                let cell = td.querySelector('.wst-cell')
                max = Math.max(max, rangeW(cell.querySelector('.sc') || cell))
                maxAll = Math.max(maxAll, rangeW(cell))
                if (cell.scrollWidth > cell.clientWidth + 0.5) {
                    clipped++
                }
                let cs = getComputedStyle(td)
                pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight)
            }
            return {
                colW: th.getBoundingClientRect().width,
                headW: th.querySelector('.wst-hbtn').getBoundingClientRect().width,
                textMax: max,
                contentMax: maxAll,
                clipped,
                nRows: trs.length,
                cellPad: pad,
            }
        })
    }, sel)
}


//visibleRows, 捲動容器可視範圍內(表頭之下)之資料列: 各列之列索引與各格文字
export function visibleRows(page, sel = '#t') {
    return page.evaluate((s) => {
        let root = document.querySelector(s)
        let sc = root.querySelector('.wst-scroller')
        let rc = sc.getBoundingClientRect()
        //表頭之下緣: th 為 sticky, 以其畫面位置為準(thead 之盒隨內容捲走)
        let th = sc.querySelector('thead th')
        let hb = th ? th.getBoundingClientRect().bottom : rc.top
        let top = Math.max(rc.top, hb)
        let bottom = rc.top + sc.clientHeight
        return Array.from(sc.querySelectorAll('tbody tr.wst-row'))
            .filter((tr) => {
                let b = tr.getBoundingClientRect()
                return b.bottom > top + 0.5 && b.top < bottom - 0.5
            })
            .map((tr) => ({
                ri: Number(tr.getAttribute('data-ri')),
                top: tr.getBoundingClientRect().top - rc.top,
                cells: Array.from(tr.querySelectorAll('td')).map((td) => td.innerText),
            }))
    }, sel)
}


//wheelTo, 以真滑鼠滾輪捲動至指定 scrollTop(超過可捲動上限者至底)後, 等元件依捲動更新繪製範圍(waitRangeSynced)
//單次滾輪距離至多 100000px, 分多次; 每次之後等 scrollTop 改變
export async function wheelTo(page, target, sel = '#t') {
    let box = await page.locator(`${sel} .wst-scroller`).boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    for (let k = 0; k < 2000; k++) {
        let cur = await page.evaluate((s) => document.querySelector(`${s} .wst-scroller`).scrollTop, sel)
        let maxTop = await page.evaluate((s) => {
            let sc = document.querySelector(`${s} .wst-scroller`)
            return sc.scrollHeight - sc.clientHeight
        }, sel)
        let goal = Math.min(target, maxTop)
        let d = goal - cur
        if (Math.abs(d) < 1) {
            break
        }
        let step = Math.sign(d) * Math.min(Math.abs(d), 100000)
        await page.mouse.wheel(0, step)
        await waitUntilExist(page, `scrollTop 改變(自 ${cur})`, ({ s, c }) => document.querySelector(`${s} .wst-scroller`).scrollTop !== c, { timeout: 5000, arg: { s: sel, c: cur } }).catch(() => null)
    }
    await waitRangeSynced(page, sel)
}


//waitRangeSynced, 等繪製範圍涵蓋目前之可視範圍(rAF 節流後之終態): 可視範圍之上下緣皆有已繪製之資料列, 或已到首末列
export function waitRangeSynced(page, sel = '#t') {
    return waitUntilExist(page, `${sel} 繪製範圍涵蓋可視範圍`, (s) => {
        let root = document.querySelector(s)
        let sc = root.querySelector('.wst-scroller')
        let rows = sc.querySelectorAll('tbody tr.wst-row')
        let vm = root.__vue__
        if (!vm) {
            return false
        }
        let n = vm.n
        if (n === 0) {
            return rows.length === 0
        }
        if (rows.length === 0) {
            return false
        }
        let rc = sc.getBoundingClientRect()
        let th = sc.querySelector('thead th')
        let hb = th ? th.getBoundingClientRect().bottom : rc.top
        let top = Math.max(rc.top, hb)
        let bottom = rc.top + sc.clientHeight
        let first = rows[0].getBoundingClientRect()
        let last = rows[rows.length - 1].getBoundingClientRect()
        let riFirst = Number(rows[0].getAttribute('data-ri'))
        let riLast = Number(rows[rows.length - 1].getAttribute('data-ri'))
        let okTop = first.top <= top + 0.5 || riFirst === 0
        let okBottom = last.bottom >= bottom - 0.5 || riLast === n - 1
        return okTop && okBottom
    }, { timeout: 10000, arg: sel })
}


//expectedRange, 由幾何獨立算出可視範圍(表頭之下)內之首末列索引: 列 i 於內容座標佔 [headH + i*rh, headH + (i+1)*rh), 可視為 [scrollTop + headH, scrollTop + clientHeight)
//不沿用元件之 calcVisibleRange(預期另由幾何算出)
export function expectedRange({ scrollTop, clientHeight, headH, rh, n }) {
    if (n === 0) {
        return { first: null, last: null }
    }
    let first = Math.floor(scrollTop / rh)
    let last = Math.min(n - 1, Math.ceil((scrollTop + clientHeight - headH) / rh) - 1)
    return { first, last }
}


//spacerInfo, 上下撐高列之高度
export function spacerInfo(page, sel = '#t') {
    return page.evaluate((s) => {
        let tb = document.querySelector(`${s} .wst-scroller tbody`)
        let trs = Array.from(tb.children)
        let first = trs[0]
        let last = trs[trs.length - 1]
        let h = (tr) => tr && tr.classList.contains('wst-sp') ? tr.getBoundingClientRect().height : 0
        return { top: h(first), bottom: h(last), nSp: tb.querySelectorAll('tr.wst-sp').length }
    }, sel)
}


//parkMouse, 滑鼠移至頁面左上角空白處(截圖或量測前, 避免 hover 樣式)
export async function parkMouse(page) {
    await page.mouse.move(1, 1)
}

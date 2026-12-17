import get from 'lodash-es/get.js'
import isnull from 'wsemi/src/isnull.mjs'
import isundefined from 'wsemi/src/isundefined.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import isfun from 'wsemi/src/isfun.mjs'
import isearr from 'wsemi/src/isearr.mjs'
import cdbl from 'wsemi/src/cdbl.mjs'
import cvCellText from 'w-component-vue/src/js/cvCellText.mjs'


/**
 * 表頭排序圖示寬度(px)與文字間距(px)，對應元件內之SVG尺寸與樣式之gap
 */
let HEAD_ICON_W = 16
let HEAD_ICON_GAP = 2

/**
 * 儲存格左右內距合計(px)與量測誤差之餘裕(px)，對應元件樣式之padding: 0 10px
 */
let CELL_PAD_X = 20
let CELL_SLACK = 2

/**
 * 欄寬下限(px)，避免給予0或負值之kpHeadWidth或defHeadMaxWidth使欄位消失
 */
let COL_W_FLOOR = 10


/**
 * 取得儲存格之原值與顯示字串，有kpCellFormat函數者以其回傳值(null與undefined代表維持原值)顯示，同w-aggrid-vue 2.1.84之cvCellTextByParams
 *
 * 顯示字串由w-component-vue之cvCellText轉換(與w-aggrid-vue重複之函數，統一由w-component-vue提供)
 *
 * @param {Object} row 輸入列物件
 * @param {String} key 輸入欄位key
 * @param {Function|null} funFormat 輸入格式化函數，簽名(value, key, row, params)，params傳null
 * @param {Function} [onError=null] 輸入格式化函數拋錯時之回呼，以錯誤物件呼叫，拋錯時改顯示原值
 * @returns {Object} 回傳{ value, valueFormatted, text }，valueFormatted僅於有格式化函數時才有(可能為null/undefined)
 */
function getCellInfo(row, key, funFormat, onError = null) {
    let value = get(row, key)
    if (!isfun(funFormat)) {
        return { value, valueFormatted: undefined, text: cvCellText(value) }
    }
    let valueFormatted
    try {
        valueFormatted = funFormat(value, key, row, null)
    }
    catch (err) {
        valueFormatted = undefined
        if (isfun(onError)) {
            try {
                onError(err)
            }
            catch (e) {}
        }
    }
    let v = (isnull(valueFormatted) || isundefined(valueFormatted)) ? value : valueFormatted
    return { value, valueFormatted, text: cvCellText(v) }
}


/**
 * 計算虛擬捲動之繪製範圍[s, e)
 *
 * 表頭為sticky，故可視之列區域於內容座標為[scrollTop, scrollTop + viewHeight - headHeight)，列i佔[i * rowHeight, (i + 1) * rowHeight)
 *
 * @param {Object} p 輸入參數
 * @param {Number} p.scrollTop 輸入捲動容器之scrollTop
 * @param {Number} p.viewHeight 輸入捲動容器之clientHeight
 * @param {Number} p.headHeight 輸入表頭高度
 * @param {Number} p.rowHeight 輸入列高，須大於0
 * @param {Number} p.rowBuffer 輸入可視範圍上下各多繪製之列數
 * @param {Number} p.n 輸入總列數
 * @returns {Object} 回傳{ s, e }，s為首列索引(含)，e為末列索引(不含)
 */
function calcVisibleRange({ scrollTop, viewHeight, headHeight, rowHeight, rowBuffer, n }) {
    n = Math.max(0, Math.floor(cdbl(n)))
    if (n === 0 || !(rowHeight > 0)) {
        return { s: 0, e: 0 }
    }
    let top = Math.max(0, cdbl(scrollTop))
    let h = Math.max(0, cdbl(viewHeight) - Math.max(0, cdbl(headHeight)))
    let buf = Math.max(0, Math.floor(cdbl(rowBuffer)))
    let s = Math.floor(top / rowHeight) - buf
    let e = Math.ceil((top + h) / rowHeight) + buf
    s = Math.min(Math.max(0, s), n)
    e = Math.min(Math.max(s, e), n)
    if (e === s && s < n) {
        e = s + 1
    }
    return { s, e }
}


/**
 * 計算單欄寬度(px)
 *
 * 有kpHeadWidth(有限數或數字字串，isenum)者用之，否則取max(表頭文字寬 + 排序圖示, 儲存格文字最大寬)無條件進位後加左右內距與餘裕；最後以defHeadMinWidth、defHeadMaxWidth(同為isenum判定)夾值(同ag-grid之寬度被min/max限制)，且不小於COL_W_FLOOR
 *
 * @param {Object} p 輸入參數
 * @param {Number} p.headTextW 輸入表頭文字寬
 * @param {Number} p.cellTextW 輸入儲存格文字最大寬
 * @param {Boolean} p.sortable 輸入是否可排序(可排序者表頭含排序圖示)
 * @param {*} [p.fixed] 輸入kpHeadWidth之值
 * @param {*} [p.min] 輸入defHeadMinWidth
 * @param {*} [p.max] 輸入defHeadMaxWidth
 * @returns {Number} 回傳欄寬
 */
function calcColWidth({ headTextW, cellTextW, sortable, fixed, min, max }) {
    let w
    if (isenum(fixed)) {
        w = cdbl(fixed)
    }
    else {
        let hw = cdbl(headTextW) + (sortable ? HEAD_ICON_GAP + HEAD_ICON_W : 0)
        w = Math.ceil(Math.max(hw, cdbl(cellTextW))) + CELL_PAD_X + CELL_SLACK
    }
    if (isenum(min)) {
        w = Math.max(w, cdbl(min))
    }
    if (isenum(max)) {
        w = Math.min(w, cdbl(max))
    }
    if (!(w >= COL_W_FLOOR)) {
        w = COL_W_FLOOR
    }
    return w
}


/**
 * 依容器寬度調整欄寬: autoFit為true且欄寬合計小於容器寬時依比例放寬至恰等於容器寬(各欄取整數，餘數給最末欄)，否則原樣回傳
 *
 * @param {Array} ws 輸入各欄寬陣列
 * @param {Number} containerW 輸入容器可用寬度
 * @param {Boolean} autoFit 輸入是否自動放寬
 * @returns {Array} 回傳新欄寬陣列
 */
function fitColWidths(ws, containerW, autoFit) {
    if (!isearr(ws)) {
        return []
    }
    let sum = 0
    for (let i = 0; i < ws.length; i++) {
        sum += ws[i]
    }
    let cw = Math.floor(cdbl(containerW))
    if (autoFit !== true || !(sum > 0) || !(cw > sum)) {
        return ws.slice()
    }
    let r = cw / sum
    let rs = []
    let acc = 0
    for (let i = 0; i < ws.length; i++) {
        let w = Math.floor(ws[i] * r)
        rs.push(w)
        acc += w
    }
    rs[rs.length - 1] += cw - acc
    return rs
}


export {
    HEAD_ICON_W,
    HEAD_ICON_GAP,
    CELL_PAD_X,
    CELL_SLACK,
    COL_W_FLOOR,
    getCellInfo,
    calcVisibleRange,
    calcColWidth,
    fitColWidths
}

import isnull from 'wsemi/src/isnull.mjs'
import isundefined from 'wsemi/src/isundefined.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import isfun from 'wsemi/src/isfun.mjs'
import isearr from 'wsemi/src/isearr.mjs'
import cdbl from 'wsemi/src/cdbl.mjs'
import cvCellText from 'w-component-vue/src/js/cvCellText.mjs'
import getRowValue from 'w-component-vue/src/js/getRowValue.mjs'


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
 * 影響一段文字之寬度(字型、字距、大小寫轉換、書寫方向、縮放)之CSS屬性(kebab-case)，量測欄寬時以其computed值為字寬快取之鍵:
 * 此表為字寬快取之簽章，只有這些屬性之computed值皆相同之儲存格樣式才共用同一份快取(如只改文字色或底色者與無樣式者共用)
 *
 * 依據:
 * 1. CSS Fonts Module Level 4(W3C)之font簡寫及其全部longhand: font-family、font-size、font-size-adjust、font-style、font-weight、font-stretch、font-optical-sizing、font-variation-settings、font-feature-settings、font-kerning、font-language-override、font-palette、font-synthesis-*、font-variant-*
 * 2. CSS Text Module Level 3與Level 4(W3C)之間距與轉換: letter-spacing、word-spacing、text-transform、text-rendering、tab-size、text-autospace、text-spacing-trim
 * 3. CSS Writing Modes(W3C): writing-mode、text-orientation
 * 4. Chromium之非標準屬性: zoom、-webkit-text-security、text-size-adjust
 * 5. 以本機Chromium實測(e2e-colwidth CW8): 逐一對全部computed屬性設定候選值(數字、長度、關鍵字等)，單獨改變一段文字寬度者為font-family、font-kerning、font-size、font-size-adjust、font-stretch、font-style、font-variant-caps、font-variant-emoji、font-variant-numeric、font-weight、letter-spacing、text-transform、word-spacing、writing-mode、zoom、-webkit-text-security(及其簡寫與別名)，皆在此表內(不在此表者另有處置: transform、scale、rotate不改變版面寬度，量測時以none取代)
 *
 * 此表之外而影響欄寬者見README〈欄寬與DOM結構〉之限制: 儲存格之盒模型(padding、border、width)等不屬文字寬度者不計
 */
let FONT_SIG_PROPS = [
    'font-family', 'font-size', 'font-size-adjust', 'font-style', 'font-weight', 'font-stretch',
    'font-optical-sizing', 'font-variation-settings', 'font-feature-settings', 'font-kerning', 'font-language-override', 'font-palette',
    'font-synthesis-weight', 'font-synthesis-style', 'font-synthesis-small-caps', 'font-synthesis-position',
    'font-variant-ligatures', 'font-variant-caps', 'font-variant-numeric', 'font-variant-east-asian', 'font-variant-alternates', 'font-variant-position', 'font-variant-emoji',
    'letter-spacing', 'word-spacing', 'text-transform', 'text-rendering', 'tab-size', 'text-autospace', 'text-spacing-trim',
    'writing-mode', 'text-orientation',
    'zoom', '-webkit-text-security', 'text-size-adjust',
]


/**
 * 取得字寬快取之簽章: 依FONT_SIG_PROPS逐項讀取computed值串接，瀏覽器不支援之屬性讀得空字串(固定值，不影響比較)
 *
 * @param {Object} cs 輸入computed style物件(具getPropertyValue(name)方法，如getComputedStyle(el))
 * @returns {String} 回傳簽章字串
 */
function getFontSig(cs) {
    let vs = []
    for (let p of FONT_SIG_PROPS) {
        vs.push(String(cs.getPropertyValue(p)))
    }
    return vs.join('\u0000')
}


/**
 * 由量測用參考元素求祖先元素transform(如縮放中之對話框)之水平縮放比
 *
 * getBoundingClientRect之值含祖先元素之縮放，而欄寬為版面寬度(不含變形); 參考元素之版面寬度固定(offsetWidth，不含變形)，其矩形寬對版面寬之比即水平縮放比。僅處理縮放(含鏡射，取絕對值)與CSS zoom; 參考元素之版面高為0，純縮放下其矩形高恆為0，矩形高不為0代表祖先含旋轉(此時矩形寬為|cosθ|倍，依其還原會使欄寬爆量或塌陷)，一律不校正(回傳1，量得之寬同未校正); 斜切(skewX)不使矩形高不為0，僅依矩形寬還原其縮放部分，斜切造成之外接框誤差不校正
 *
 * @param {Number} rectW 輸入參考元素之getBoundingClientRect().width(含變形)
 * @param {Number} layoutW 輸入參考元素之版面寬度(offsetWidth，不含變形)
 * @param {Number} [rectH=0] 輸入參考元素之getBoundingClientRect().height(含變形)，用以偵測旋轉
 * @returns {Number|null} 回傳縮放比; 與1之差小於1e-6者視為1(未縮放時量得之寬不再改動), 祖先含旋轉(矩形高對矩形寬之比大於1e-3)者為1(不校正), 無法求得時為null(兩者之一非正有限數: 祖先為display:none或縮放為0, 此時量得之寬皆為0, 不可寫入字寬快取)
 */
function calcScaleX(rectW, layoutW, rectH = 0) {
    if (!(layoutW > 0) || !isFinite(layoutW)) {
        return null
    }
    let w = (rectW > 0 && isFinite(rectW)) ? rectW : 0
    if (rectH > 1e-3 * w && isFinite(rectH)) {
        return 1
    }
    if (w === 0) {
        return null
    }
    let k = w / layoutW
    if (Math.abs(k - 1) < 1e-6) {
        return 1
    }
    return k
}


/**
 * 將getBoundingClientRect量得之寬(含祖先元素之縮放)還原為版面寬度
 *
 * 縮放比為1時原值回傳(未縮放者之量測值與還原前完全相同)
 *
 * @param {Number} w 輸入量得之寬
 * @param {Number} k 輸入縮放比(calcScaleX之回傳值，不可為null)
 * @returns {Number} 回傳版面寬度
 */
function unscaleWidth(w, k) {
    if (k === 1) {
        return w
    }
    return w / k
}


/**
 * 將文字依CSS之white-space為nowrap或normal時之空白規則摺疊: 連續之空格、定位字元(tab)與換行視為一個空格，首尾者不佔寬，供欄寬量測時取得實際顯示之文字
 *
 * 只處理半形空格、tab、\r、\n；全形空格、不換行空格(U+00A0)等不摺疊，照原樣計寬
 *
 * @param {String} t 輸入文字
 * @returns {String} 回傳摺疊後之文字，無須摺疊者回傳原字串
 */
function collapseSpace(t) {
    return t.replace(/[ \t\r\n]+/g, ' ').replace(/^ | $/g, '')
}


/**
 * 取得儲存格之原值與顯示字串，有kpCellFormat函數者以其回傳值(null與undefined代表維持原值)顯示，同w-aggrid-vue之cvCellTextByParams；畫面、欄寬量測與filterall之比對共用
 *
 * 原值由w-component-vue之getRowValue取得(取值同getNowData、getDisplayData)，顯示字串由其cvCellText轉換
 *
 * @param {Object} row 輸入列物件
 * @param {String} key 輸入欄位key
 * @param {Function|null} funFormat 輸入格式化函數，簽名(value, key, row, params)，params傳null
 * @param {Function} [onError=null] 輸入格式化函數拋錯時之回呼，以錯誤物件呼叫，拋錯時改顯示原值
 * @returns {Object} 回傳{ value, valueFormatted, text }，valueFormatted僅於有格式化函數時才有(可能為null/undefined)
 */
function getCellInfo(row, key, funFormat, onError = null) {
    let value = getRowValue(row, key)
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
 * 依容器寬度調整欄寬: autoFit為true且欄寬合計小於容器寬時依比例放寬至恰等於容器寬，否則原樣回傳
 *
 * 各欄取整數且不小於放寬前之寬(無條件捨去後小於原寬者取原寬之無條件進位)，差額由最末欄吸收；最末欄因此小於原寬時不放寬，原樣回傳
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
        let w = Math.max(Math.floor(ws[i] * r), Math.ceil(ws[i]))
        rs.push(w)
        acc += w
    }
    let last = rs.length - 1
    rs[last] += cw - acc
    return rs[last] >= ws[last] ? rs : ws.slice()
}


/**
 * 取得vnode(Vue 2之scoped slot回傳值，vnode陣列或單一vnode)內之文字: 依文件順序取各文字節點(trim後非空者)，以換行串接；略過註解節點(v-if為假者)與元件節點，元素節點取其children
 *
 * 供head-tooltip slot轉為原生title(title只能為文字)，結構(元素、樣式)不保留
 *
 * @param {Array|Object|String|null|undefined} vnodes 輸入vnode或vnode陣列(可巢狀)
 * @returns {String} 回傳文字，無文字時為空字串
 */
function vnodesText(vnodes) {
    let lines = []
    let walk = (v, depth) => {
        if (depth > 200 || v === null || v === undefined) {
            return
        }
        if (Array.isArray(v)) {
            for (let x of v) {
                walk(x, depth + 1)
            }
            return
        }
        if (typeof v === 'string') {
            let t = v.trim()
            if (t !== '') {
                lines.push(t)
            }
            return
        }
        if (typeof v !== 'object' || v.isComment || v.componentOptions) {
            return
        }
        if (v.tag === undefined && typeof v.text === 'string') {
            let t = v.text.trim()
            if (t !== '') {
                lines.push(t)
            }
            return
        }
        if (Array.isArray(v.children)) {
            walk(v.children, depth + 1)
        }
    }
    walk(vnodes, 0)
    return lines.join('\n')
}


export {
    HEAD_ICON_W,
    HEAD_ICON_GAP,
    CELL_PAD_X,
    CELL_SLACK,
    COL_W_FLOOR,
    FONT_SIG_PROPS,
    getFontSig,
    calcScaleX,
    unscaleWidth,
    vnodesText,
    collapseSpace,
    getCellInfo,
    calcVisibleRange,
    calcColWidth,
    fitColWidths
}

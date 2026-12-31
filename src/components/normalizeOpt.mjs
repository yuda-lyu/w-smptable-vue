import isPlainObj from 'wsemi/src/isPlainObj.mjs'
import isarr from 'wsemi/src/isarr.mjs'
import isstr from 'wsemi/src/isstr.mjs'
import isestr from 'wsemi/src/isestr.mjs'
import isnum from 'wsemi/src/isnum.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import isfun from 'wsemi/src/isfun.mjs'
import isbol from 'wsemi/src/isbol.mjs'
import cstr from 'wsemi/src/cstr.mjs'
import setOwnKey from 'wsemi/src/setOwnKey.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import { DEFAULT_SORTING_ORDER, isSortingOrder } from './sortCore.mjs'


/**
 * 提示之前綴(getOptReader之tag, 訊息為'[w-smptable-vue] invalid opt.<鍵>: ...')
 */
let TAG = 'w-smptable-vue'

/**
 * 預設列高(px)與可視範圍上下各多繪製之列數
 */
let DEF_ROW_HEIGHT = 34
let DEF_ROW_BUFFER = 10

/**
 * 讀取之opt鍵(於入口依序預讀, 每鍵只讀一次, 只讀自有屬性; logDetail與funLog供診斷出口之快照)
 */
let OPT_KEYS = [
    'keys', 'rows',
    'kpHead', 'defHeadMinWidth', 'defHeadMaxWidth', 'kpHeadWidth', 'kpCellExtraWidth',
    'defHeadAlignH', 'kpHeadAlignH', 'defHeadSort', 'kpHeadSort', 'defHeadSortMethod', 'kpHeadSortMethod',
    'kpHeadHide', 'kpRowStyle', 'kpColStyle',
    'defCellAlignH', 'kpCellAlignH', 'kpCellFormat',
    'cellClick', 'rowClick', 'cellDbClick', 'rowDbClick', 'cellMouseEnter', 'cellMouseLeave', 'rowMouseEnter', 'rowMouseLeave',
    'autoFitColumn', 'language', 'localeText', 'showOverlayWhenFilteredEmpty',
    'rowHeight', 'rowBuffer', 'defHeadSortingOrder', 'kpHeadSortingOrder', 'sortInit', 'sortChange',
    'logDetail', 'funLog',
]

/**
 * 沿用本次讀取之提示出口而不在opt內之元件prop, 於訊息中之名稱(getOptReader之names, 未列者為'opt.<鍵>')
 */
let PROP_NAMES = { height: 'height', filterall: 'filterall' }

let CALLBACK_KEYS = ['cellClick', 'rowClick', 'cellDbClick', 'rowDbClick', 'cellMouseEnter', 'cellMouseLeave', 'rowMouseEnter', 'rowMouseLeave']
let CLICK_KEYS = ['cellClick', 'rowClick', 'cellDbClick', 'rowDbClick']
let ALIGNS = ['left', 'center', 'right']
let DESC_ALIGN = 'one of \'left\', \'center\', \'right\''
let DESC_SORT_METHOD = 'a function or a non-empty string'
let DESC_SORTING_ORDER = 'a non-empty array of \'asc\', \'desc\' or null'


//isArray, 真正之陣列且wsemi亦認定為陣列者(以Symbol.toStringTag偽裝者兩判準之結果不同, 一律不收)
function isArray(v) {
    return Array.isArray(v) && isarr(v)
}


//toKeys, keys須為非空陣列且各項為字串(可為空字串)或數字, 回傳其淺拷貝, 不符或讀取拋錯時回傳null
function toKeys(v) {
    try {
        if (!isArray(v) || v.length === 0) {
            return null
        }
        let ks = Array.from(v)
        return ks.every((k) => typeof k === 'string' || typeof k === 'number') ? ks : null
    }
    catch (err) {
        return null
    }
}


//ownKeys, 一般物件之自有可列舉字串鍵(列舉拋錯回[])
function ownKeys(o) {
    try {
        return Object.keys(o)
    }
    catch (err) {
        return []
    }
}


function noop() {}


/**
 * 正規化元件之opt，不改動opt；opt.debug恰為true時，無效之值經wsemi getOptReader之出口提示(opt.funLog或console.warn，同一鍵每個行程一次)，否則不輸出
 *
 * 依w-aggrid-vue之changeOpt: opt未給(null、undefined)時status為'none'；opt非一般物件(原型為Object.prototype或null)、keys非非空陣列、rows非陣列時status為'invalid'(表格不更新)；opt與各per-key物件只讀自有屬性(繼承之鍵視為未給，getOptReader)；其餘鍵未給取預設，給了而不符時改用預設(跨套件規格〈輸入參數之檢測機制〉K3)
 *
 * @param {*} opt 輸入元件之opt
 * @returns {Object} 回傳{ status, cfg, diagOpt, warn }，status為'none'、'invalid'、'ok'；cfg為正規化之設定(status為'ok'時，否則null)；diagOpt為診斷出口之設定快照{ logDetail, funLog }(取自同一次讀取)；warn為本次讀取之getOptReader之rd.warn(key, desc, defDesc)，供元件之其他輸入(height、filterall)沿用同一出口與去重
 */
function normalizeOpt(opt) {

    //rd, 每鍵只讀一次, 只讀自有屬性(V4、V11), 讀取拋錯與非預期之輸入視為未給
    let rd = getOptReader(TAG, opt, { keys: OPT_KEYS, names: PROP_NAMES })
    let diagOpt = { logDetail: rd.read('logDetail'), funLog: rd.read('funLog') }
    let out = (status, cfg) => {
        return { status, cfg, diagOpt, warn: rd.warn }
    }

    //opt, 未給為none; 非一般物件或不可讀為invalid(getOptReader讀不到opt.debug, 不提示)
    if (rd.opt === 'absent') {
        return out('none', null)
    }
    if (rd.opt !== 'object') {
        return out('invalid', null)
    }

    //keys, 各項為字串(可為空字串)或數字; 重複者照收
    let keys = toKeys(rd.read('keys'))
    if (keys === null) {
        rd.warn('keys', 'a non-empty array of strings or numbers')
        return out('invalid', null)
    }
    let keyStrs = keys.map((k) => String(k)) //per-key物件之讀寫一律以字串鍵

    //rows
    let vRows = rd.read('rows')
    if (rd.status('rows') !== 'given' || !isArray(vRows)) {
        rd.warn('rows', 'an array')
        return out('invalid', null)
    }
    let rows = vRows

    //readMap, per-key物件: 非一般物件時提示並視為未給; 回傳以getOptReader讀之讀取器(只用read、status; 各鍵之值為undefined、null者視為未給, status為'absent')
    //per-key物件之鍵為欄位key等資料, 非診斷選項, 故各讀取器皆給nested: 欄位key為'debug'、'funLog'者同其他欄位
    let readMap = (mapKey) => {
        let map = rd(mapKey, null, isPlainObj, 'an object', '{}')
        return getOptReader(TAG, map, { keys: keyStrs, nested: true })
    }

    let cfg = { keys, rows }

    //autoFitColumn
    cfg.autoFitColumn = rd('autoFitColumn', false, isbol, 'a boolean', 'false')

    //kpHead, 字串或數字者轉字串, 其餘用key
    let mHead = readMap('kpHead')
    cfg.kpHead = {}
    for (let k of keyStrs) {
        let v = mHead.read(k)
        let ok = isstr(v) || isnum(v)
        if (!ok && mHead.status(k) !== 'absent') {
            rd.warn('kpHead[<key>]', 'a string or a number')
        }
        setOwnKey(cfg.kpHead, k, ok ? cstr(v) : cstr(k))
    }

    //defHeadMinWidth, defHeadMaxWidth, 有限數(可為數字字串, 輸入參數之檢測機制§7.1)
    cfg.defHeadMinWidth = rd.num('defHeadMinWidth', null, undefined, 'a valid number')
    cfg.defHeadMaxWidth = rd.num('defHeadMaxWidth', null, undefined, 'a valid number')

    //kpHeadWidth, 有限數(可為數字字串), 其餘不給(依內容量測)
    let mWidth = readMap('kpHeadWidth')
    cfg.kpHeadWidth = {}
    for (let k of keyStrs) {
        let v = mWidth.read(k)
        let ok = isenum(v)
        if (!ok && mWidth.status(k) !== 'absent') {
            rd.warn('kpHeadWidth[<key>]', 'a valid number')
        }
        setOwnKey(cfg.kpHeadWidth, k, ok ? Number(v) : undefined)
    }

    //kpCellExtraWidth, 非負有限數(可為十進位數字字串), 無效取0(儲存格最大文字寬之額外寬度, 見viewCore)
    let mExtraWidth = readMap('kpCellExtraWidth')
    cfg.kpCellExtraWidth = {}
    for (let k of keyStrs) {
        let v = mExtraWidth.read(k)
        let ok = isenum(v, { min: 0 })
        if (!ok && mExtraWidth.status(k) !== 'absent') {
            rd.warn('kpCellExtraWidth[<key>]', 'a non-negative number', '0')
        }
        setOwnKey(cfg.kpCellExtraWidth, k, ok ? Number(v) : 0)
    }

    //defHeadAlignH, kpHeadAlignH
    cfg.defHeadAlignH = rd.enum('defHeadAlignH', 'center', ALIGNS)
    let mHeadAlign = readMap('kpHeadAlignH')
    cfg.kpHeadAlignH = {}
    for (let k of keyStrs) {
        let v = mHeadAlign.read(k)
        let ok = ALIGNS.indexOf(v) >= 0
        if (!ok && mHeadAlign.status(k) !== 'absent') {
            rd.warn('kpHeadAlignH[<key>]', DESC_ALIGN, 'opt.defHeadAlignH')
        }
        setOwnKey(cfg.kpHeadAlignH, k, ok ? v : cfg.defHeadAlignH)
    }

    //defHeadSort, kpHeadSort, 各key之值同ag-grid以真值判斷(故只有讀取拋錯者為無效), 未給(含null、undefined)或無效者用defHeadSort
    cfg.defHeadSort = rd('defHeadSort', true, isbol, 'a boolean', 'true')
    let mSort = readMap('kpHeadSort')
    cfg.kpHeadSort = {}
    for (let k of keyStrs) {
        let ok = mSort.status(k) === 'given'
        if (!ok && mSort.status(k) !== 'absent') {
            rd.warn('kpHeadSort[<key>]', 'a boolean', 'opt.defHeadSort')
        }
        setOwnKey(cfg.kpHeadSort, k, ok ? !!mSort.read(k) : cfg.defHeadSort)
    }

    //defHeadSortMethod, kpHeadSortMethod, 函數或非空字串('auto'為自動轉型, 其他字串為預設比較), 未給或無效者用defHeadSortMethod
    let isSortMethod = (v) => isfun(v) || isestr(v)
    cfg.defHeadSortMethod = rd('defHeadSortMethod', null, isSortMethod, DESC_SORT_METHOD, 'null')
    let mSortMethod = readMap('kpHeadSortMethod')
    cfg.kpHeadSortMethod = {}
    for (let k of keyStrs) {
        let v = mSortMethod.read(k)
        let ok = isSortMethod(v)
        if (!ok && mSortMethod.status(k) !== 'absent') {
            rd.warn('kpHeadSortMethod[<key>]', DESC_SORT_METHOD, 'opt.defHeadSortMethod')
        }
        setOwnKey(cfg.kpHeadSortMethod, k, ok ? v : cfg.defHeadSortMethod)
    }

    //kpHeadHide
    let mHide = readMap('kpHeadHide')
    cfg.kpHeadHide = {}
    for (let k of keyStrs) {
        let v = mHide.read(k)
        let ok = isbol(v)
        if (!ok && mHide.status(k) !== 'absent') {
            rd.warn('kpHeadHide[<key>]', 'a boolean', 'false')
        }
        setOwnKey(cfg.kpHeadHide, k, ok ? v : false)
    }

    //kpRowStyle, 鍵為欄位key(不限於keys內), 值為函數者才採用
    cfg.kpRowStyle = []
    let mapRowStyle = rd('kpRowStyle', null, isPlainObj, 'an object', '{}')
    if (mapRowStyle !== null) {
        let ks = ownKeys(mapRowStyle)
        let mr = getOptReader(TAG, mapRowStyle, { keys: ks, nested: true })
        for (let k of ks) {
            let f = mr.read(k)
            if (isfun(f)) {
                cfg.kpRowStyle.push({ key: k, fun: f })
            }
            else if (mr.status(k) !== 'absent') {
                rd.warn('kpRowStyle[<key>]', 'a function')
            }
        }
    }

    //kpColStyle, kpCellFormat, 值為函數者才採用
    let mColStyle = readMap('kpColStyle')
    let mCellFormat = readMap('kpCellFormat')
    cfg.kpColStyle = {}
    cfg.kpCellFormat = {}
    for (let k of keyStrs) {
        let fc = mColStyle.read(k)
        let ff = mCellFormat.read(k)
        if (!isfun(fc) && mColStyle.status(k) !== 'absent') {
            rd.warn('kpColStyle[<key>]', 'a function')
        }
        if (!isfun(ff) && mCellFormat.status(k) !== 'absent') {
            rd.warn('kpCellFormat[<key>]', 'a function')
        }
        setOwnKey(cfg.kpColStyle, k, isfun(fc) ? fc : null)
        setOwnKey(cfg.kpCellFormat, k, isfun(ff) ? ff : null)
    }

    //defCellAlignH, kpCellAlignH
    cfg.defCellAlignH = rd.enum('defCellAlignH', 'center', ALIGNS)
    let mCellAlign = readMap('kpCellAlignH')
    cfg.kpCellAlignH = {}
    for (let k of keyStrs) {
        let v = mCellAlign.read(k)
        let ok = ALIGNS.indexOf(v) >= 0
        if (!ok && mCellAlign.status(k) !== 'absent') {
            rd.warn('kpCellAlignH[<key>]', DESC_ALIGN, 'opt.defCellAlignH')
        }
        setOwnKey(cfg.kpCellAlignH, k, ok ? v : cfg.defCellAlignH)
    }

    //callbacks, 函數才採用, 否則空函數; 有click類回呼時列游標為pointer
    cfg.tableClickEnable = false
    for (let k of CALLBACK_KEYS) {
        let f = rd(k, null, isfun, 'a function')
        cfg[k] = f !== null ? f : noop
        if (f !== null && CLICK_KEYS.indexOf(k) >= 0) {
            cfg.tableClickEnable = true
        }
    }

    //language
    cfg.language = rd('language', 'en', isestr, 'a non-empty string', '\'en\'')

    //localeText, 非一般物件時視為未給; 值非字串之鍵略過
    cfg.localeText = {}
    let mapLocale = rd('localeText', null, isPlainObj, 'an object of strings', '{}')
    if (mapLocale !== null) {
        let ks = ownKeys(mapLocale)
        let mr = getOptReader(TAG, mapLocale, { keys: ks, nested: true })
        for (let k of ks) {
            let v = mr.read(k)
            if (isstr(v)) {
                setOwnKey(cfg.localeText, k, v)
            }
            else if (mr.status(k) !== 'absent') {
                rd.warn('localeText[<key>]', 'a string', 'text')
            }
        }
    }

    //showOverlayWhenFilteredEmpty
    cfg.showOverlayWhenFilteredEmpty = rd('showOverlayWhenFilteredEmpty', true, isbol, 'a boolean', 'true')

    //rowHeight, 正數(可為數字字串)
    cfg.rowHeight = rd.num('rowHeight', DEF_ROW_HEIGHT, { gt: 0 }, 'a positive number')

    //rowBuffer, 非負整數(可為數字字串)
    cfg.rowBuffer = rd.int('rowBuffer', DEF_ROW_BUFFER, { min: 0 }, 'a non-negative integer')

    //defHeadSortingOrder, kpHeadSortingOrder
    let dso = rd('defHeadSortingOrder', null, isSortingOrder, DESC_SORTING_ORDER, '[\'asc\', \'desc\', null]')
    cfg.defHeadSortingOrder = dso !== null ? dso.slice() : DEFAULT_SORTING_ORDER.slice()
    let mSortingOrder = readMap('kpHeadSortingOrder')
    cfg.kpHeadSortingOrder = {}
    for (let k of keyStrs) {
        let v = mSortingOrder.read(k)
        let ok = isSortingOrder(v)
        if (!ok && mSortingOrder.status(k) !== 'absent') {
            rd.warn('kpHeadSortingOrder[<key>]', DESC_SORTING_ORDER, 'opt.defHeadSortingOrder')
        }
        setOwnKey(cfg.kpHeadSortingOrder, k, (ok ? v : cfg.defHeadSortingOrder).slice())
    }

    //sortInit, { key, order }, 只讀其自有屬性; key須在keys內(依文字比對, 同各per-key物件, 故數字與其文字視為同一欄; 結果取keys內之值, 型別與文字皆同者優先), order須為'asc'或'desc'
    cfg.sortInit = null
    rd('sortInit', null, (v) => {
        let r = getOptReader(TAG, v, { keys: ['key', 'order'], nested: true })
        if (r.opt !== 'object') {
            return false
        }
        let key = r.read('key')
        let order = r.read('order')
        let ind = keys.indexOf(key)
        if (ind < 0 && (typeof key === 'string' || typeof key === 'number')) {
            ind = keyStrs.indexOf(String(key))
        }
        if (ind >= 0 && (order === 'asc' || order === 'desc')) {
            cfg.sortInit = { key: keys[ind], order }
            return true
        }
        return false
    }, 'an object with key in opt.keys and order \'asc\' or \'desc\'', 'null')

    //sortChange
    let sc = rd('sortChange', null, isfun, 'a function')
    cfg.sortChange = sc !== null ? sc : noop

    return out('ok', cfg)
}


export {
    DEF_ROW_HEIGHT,
    DEF_ROW_BUFFER,
    normalizeOpt
}
export default normalizeOpt

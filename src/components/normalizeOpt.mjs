import isPlainObj from 'wsemi/src/isPlainObj.mjs'
import isarr from 'wsemi/src/isarr.mjs'
import isearr from 'wsemi/src/isearr.mjs'
import isstr from 'wsemi/src/isstr.mjs'
import isestr from 'wsemi/src/isestr.mjs'
import isnum from 'wsemi/src/isnum.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import isfun from 'wsemi/src/isfun.mjs'
import isbol from 'wsemi/src/isbol.mjs'
import cstr from 'wsemi/src/cstr.mjs'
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

let CALLBACK_KEYS = ['cellClick', 'rowClick', 'cellDbClick', 'rowDbClick', 'cellMouseEnter', 'cellMouseLeave', 'rowMouseEnter', 'rowMouseLeave']
let CLICK_KEYS = ['cellClick', 'rowClick', 'cellDbClick', 'rowDbClick']
let ALIGNS = ['left', 'center', 'right']
let DESC_ALIGN = 'one of \'left\', \'center\', \'right\''
let DESC_SORTING_ORDER = 'a non-empty array of \'asc\', \'desc\' or null'


//setOwn, 以自有屬性寫入(鍵名為'__proto__'時亦為自有屬性, 不改原型)
function setOwn(o, k, v) {
    Object.defineProperty(o, k, { value: v, enumerable: true, writable: true, configurable: true })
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


//ownNames, 一般物件之自有字串鍵(含不可列舉者)之集合, 供「有給該鍵(值可為null、undefined)」之判斷(列舉拋錯回空集合)
function ownNames(o) {
    try {
        return new Set(Object.getOwnPropertyNames(o))
    }
    catch (err) {
        return new Set()
    }
}


function noop() {}


/**
 * 正規化元件之opt，不改動opt；opt.debug恰為true時，無效之值經wsemi getOptReader之出口提示(opt.funLog或console.warn，同一鍵每個行程一次)，否則不輸出
 *
 * 同w-aggrid-vue 2.1.84之changeOpt: opt未給(null、undefined)時status為'none'；opt非一般物件(原型為Object.prototype或null)、keys非非空陣列、rows非陣列時status為'invalid'(表格不更新)；opt與各per-key物件只讀自有屬性(繼承之鍵視為未給，getOptReader)；其餘鍵未給取預設，給了而不符時改用預設(跨套件規格〈輸入參數之檢測機制〉K3)
 *
 * @param {*} opt 輸入元件之opt
 * @returns {Object} 回傳{ status, cfg, diagOpt, warn }，status為'none'、'invalid'、'ok'；cfg為正規化之設定(status為'ok'時，否則null)；diagOpt為診斷出口之設定快照{ logDetail, funLog }(取自同一次讀取)；warn為本次讀取之getOptReader之rd.warn(key, desc, defDesc)，供元件之其他輸入(height)沿用同一出口與去重
 */
function normalizeOpt(opt) {

    //rd, 每鍵只讀一次, 只讀自有屬性(V4、V11), 讀取拋錯與非預期之輸入視為未給
    let rd = getOptReader(TAG, opt, { keys: OPT_KEYS })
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

    //keys
    let vKeys = rd.read('keys')
    if (rd.status('keys') !== 'given' || !isearr(vKeys)) {
        rd.warn('keys', 'a non-empty array')
        return out('invalid', null)
    }
    let keys = vKeys.slice()
    let keyStrs = keys.map((k) => String(k))

    //rows
    let vRows = rd.read('rows')
    if (rd.status('rows') !== 'given' || !isarr(vRows)) {
        rd.warn('rows', 'an array')
        return out('invalid', null)
    }
    let rows = vRows

    //readMap, per-key物件: 非一般物件時提示並視為未給; 回傳以getOptReader讀之讀取器(只用read、status, 不經其出口警告)與原物件
    let readMap = (mapKey) => {
        let map = rd(mapKey, null, isPlainObj, 'an object', '{}')
        return { map, mr: getOptReader(TAG, map, { keys: keyStrs }) }
    }

    let cfg = { keys, rows }

    //autoFitColumn
    cfg.autoFitColumn = rd('autoFitColumn', false, isbol, 'a boolean', 'false')

    //kpHead, 字串或數字者轉字串, 其餘用key
    let mHead = readMap('kpHead').mr
    cfg.kpHead = {}
    keys.forEach((key, i) => {
        let k = keyStrs[i]
        let v = mHead.read(k)
        let ok = isstr(v) || isnum(v)
        if (!ok && mHead.status(k) !== 'absent') {
            rd.warn('kpHead[<key>]', 'a string or a number')
        }
        setOwn(cfg.kpHead, key, ok ? cstr(v) : cstr(key))
    })

    //defHeadMinWidth, defHeadMaxWidth, 有限數(可為數字字串, 輸入參數之檢測機制§7.1)
    cfg.defHeadMinWidth = rd.num('defHeadMinWidth', null, undefined, 'a valid number')
    cfg.defHeadMaxWidth = rd.num('defHeadMaxWidth', null, undefined, 'a valid number')

    //kpHeadWidth, 有限數(可為數字字串), 其餘不給(依內容量測)
    let mWidth = readMap('kpHeadWidth').mr
    cfg.kpHeadWidth = {}
    keys.forEach((key, i) => {
        let k = keyStrs[i]
        let v = mWidth.read(k)
        let ok = isenum(v)
        if (!ok && mWidth.status(k) !== 'absent') {
            rd.warn('kpHeadWidth[<key>]', 'a valid number')
        }
        setOwn(cfg.kpHeadWidth, key, ok ? Number(v) : undefined)
    })

    //kpCellExtraWidth, 非負有限數(可為十進位數字字串), 無效取0(儲存格最大文字寬之額外寬度, 見viewCore)
    let mExtraWidth = readMap('kpCellExtraWidth').mr
    cfg.kpCellExtraWidth = {}
    keys.forEach((key, i) => {
        let k = keyStrs[i]
        let v = mExtraWidth.read(k)
        let ok = isenum(v, { min: 0 })
        if (!ok && mExtraWidth.status(k) !== 'absent') {
            rd.warn('kpCellExtraWidth[<key>]', 'a non-negative number', '0')
        }
        setOwn(cfg.kpCellExtraWidth, key, ok ? Number(v) : 0)
    })

    //defHeadAlignH, kpHeadAlignH
    cfg.defHeadAlignH = rd.enum('defHeadAlignH', 'center', ALIGNS)
    let mHeadAlign = readMap('kpHeadAlignH').mr
    cfg.kpHeadAlignH = {}
    keys.forEach((key, i) => {
        let k = keyStrs[i]
        let v = mHeadAlign.read(k)
        let ok = ALIGNS.indexOf(v) >= 0
        if (!ok && mHeadAlign.status(k) !== 'absent') {
            rd.warn('kpHeadAlignH[<key>]', DESC_ALIGN, 'opt.defHeadAlignH')
        }
        setOwn(cfg.kpHeadAlignH, key, ok ? v : cfg.defHeadAlignH)
    })

    //defHeadSort, kpHeadSort, 各key之值同ag-grid以真值判斷; 有給該鍵(值可為null、undefined)即採用其值(同w-aggrid-vue之setobj)
    cfg.defHeadSort = rd('defHeadSort', true, isbol, 'a boolean', 'true')
    let rSort = readMap('kpHeadSort')
    let nSort = ownNames(rSort.map)
    cfg.kpHeadSort = {}
    keys.forEach((key, i) => {
        let k = keyStrs[i]
        let v = nSort.has(k) ? rSort.mr.read(k) : cfg.defHeadSort
        setOwn(cfg.kpHeadSort, key, !!v)
    })

    //defHeadSortMethod, kpHeadSortMethod, 函數或字串('auto'為自動轉型, 其他字串為預設比較); 有給該鍵即採用其值
    cfg.defHeadSortMethod = rd('defHeadSortMethod', null, (v) => isfun(v) || isestr(v), 'a function or a non-empty string', 'null')
    let rSortMethod = readMap('kpHeadSortMethod')
    let nSortMethod = ownNames(rSortMethod.map)
    cfg.kpHeadSortMethod = {}
    keys.forEach((key, i) => {
        let k = keyStrs[i]
        setOwn(cfg.kpHeadSortMethod, key, nSortMethod.has(k) ? rSortMethod.mr.read(k) : cfg.defHeadSortMethod)
    })

    //kpHeadHide
    let mHide = readMap('kpHeadHide').mr
    cfg.kpHeadHide = {}
    keys.forEach((key, i) => {
        let k = keyStrs[i]
        let v = mHide.read(k)
        let ok = isbol(v)
        if (!ok && mHide.status(k) !== 'absent') {
            rd.warn('kpHeadHide[<key>]', 'a boolean', 'false')
        }
        setOwn(cfg.kpHeadHide, key, ok ? v : false)
    })

    //kpRowStyle, 鍵為欄位key(不限於keys內), 值為函數者才採用
    cfg.kpRowStyle = []
    let mapRowStyle = rd('kpRowStyle', null, isPlainObj, 'an object', '{}')
    if (mapRowStyle !== null) {
        let ks = ownKeys(mapRowStyle)
        let mr = getOptReader(TAG, mapRowStyle, { keys: ks })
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
    let mColStyle = readMap('kpColStyle').mr
    let mCellFormat = readMap('kpCellFormat').mr
    cfg.kpColStyle = {}
    cfg.kpCellFormat = {}
    keys.forEach((key, i) => {
        let k = keyStrs[i]
        let fc = mColStyle.read(k)
        let ff = mCellFormat.read(k)
        if (!isfun(fc) && mColStyle.status(k) !== 'absent') {
            rd.warn('kpColStyle[<key>]', 'a function')
        }
        if (!isfun(ff) && mCellFormat.status(k) !== 'absent') {
            rd.warn('kpCellFormat[<key>]', 'a function')
        }
        setOwn(cfg.kpColStyle, key, isfun(fc) ? fc : null)
        setOwn(cfg.kpCellFormat, key, isfun(ff) ? ff : null)
    })

    //defCellAlignH, kpCellAlignH
    cfg.defCellAlignH = rd.enum('defCellAlignH', 'center', ALIGNS)
    let mCellAlign = readMap('kpCellAlignH').mr
    cfg.kpCellAlignH = {}
    keys.forEach((key, i) => {
        let k = keyStrs[i]
        let v = mCellAlign.read(k)
        let ok = ALIGNS.indexOf(v) >= 0
        if (!ok && mCellAlign.status(k) !== 'absent') {
            rd.warn('kpCellAlignH[<key>]', DESC_ALIGN, 'opt.defCellAlignH')
        }
        setOwn(cfg.kpCellAlignH, key, ok ? v : cfg.defCellAlignH)
    })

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
        let mr = getOptReader(TAG, mapLocale, { keys: ks })
        for (let k of ks) {
            let v = mr.read(k)
            if (isstr(v)) {
                setOwn(cfg.localeText, k, v)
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
    let mSortingOrder = readMap('kpHeadSortingOrder').mr
    cfg.kpHeadSortingOrder = {}
    keys.forEach((key, i) => {
        let k = keyStrs[i]
        let v = mSortingOrder.read(k)
        if (isSortingOrder(v)) {
            setOwn(cfg.kpHeadSortingOrder, key, v.slice())
        }
        else {
            if (mSortingOrder.status(k) !== 'absent') {
                rd.warn('kpHeadSortingOrder[<key>]', DESC_SORTING_ORDER, 'opt.defHeadSortingOrder')
            }
            setOwn(cfg.kpHeadSortingOrder, key, cfg.defHeadSortingOrder.slice())
        }
    })

    //sortInit, { key, order }, 只讀其自有屬性; key須在keys內, order須為'asc'或'desc'
    cfg.sortInit = null
    rd('sortInit', null, (v) => {
        let r = getOptReader(TAG, v, { keys: ['key', 'order'] })
        if (r.opt !== 'object') {
            return false
        }
        let key = r.read('key')
        let order = r.read('order')
        if (keys.indexOf(key) >= 0 && (order === 'asc' || order === 'desc')) {
            cfg.sortInit = { key, order }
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

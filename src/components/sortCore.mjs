import isfun from 'wsemi/src/isfun.mjs'
import autoComparator from 'w-component-vue/src/js/autoComparator.mjs'
import getRowValue from 'w-component-vue/src/js/getRowValue.mjs'


/**
 * 預設之排序循環，同ag-grid-community 31.3.4之SortController.DEFAULT_SORTING_ORDER
 */
let DEFAULT_SORTING_ORDER = ['asc', 'desc', null]


/**
 * 預設比較函數，同ag-grid-community 31.3.4之defaultComparator(accentedSort為預設之false)
 *
 * 規則: 兩者皆為null或undefined回0；僅A缺回-1；僅B缺回1；具toNumber函數者先轉數字(toNumber非函數者視為一般值)；其餘以>與<比較(字串依字元碼)
 *
 * 逐對比較時，同一組值若混有數字、不可轉為數字之字串與數字字串，其結果可互相矛盾(例如'10'<'9'、9<10、'9'與9相等)，故排序時先以getSortValues定出各列之類別(見sortRows)
 *
 * @param {*} valueA 輸入值A
 * @param {*} valueB 輸入值B
 * @returns {Number} 回傳比較結果，負數代表A在前
 */
function defaultComparator(valueA, valueB) {
    let valueAMissing = valueA == null
    let valueBMissing = valueB == null
    if (valueA && isfun(valueA.toNumber)) {
        valueA = valueA.toNumber()
    }
    if (valueB && isfun(valueB.toNumber)) {
        valueB = valueB.toNumber()
    }
    if (valueAMissing && valueBMissing) {
        return 0
    }
    if (valueAMissing) {
        return -1
    }
    if (valueBMissing) {
        return 1
    }
    return valueA > valueB ? 1 : valueA < valueB ? -1 : 0
}


/**
 * 預設比較之類別，升冪時依此次序
 */
let RANK_MISSING = 0 //null、undefined
let RANK_NUMBER = 1 //可比較大小之數字
let RANK_TEXT = 2 //字串
let RANK_NONE = 3 //無法比較者


//toPrimitive, 物件依>與<之規則(提示為number)轉為原始值, 無法轉換時拋錯
function toPrimitive(v) {
    let isObj = (x) => (typeof x === 'object' && x !== null) || typeof x === 'function'
    if (!isObj(v)) {
        return v
    }
    let f = v[Symbol.toPrimitive]
    if (f !== undefined && f !== null) {
        let r = f.call(v, 'number')
        if (!isObj(r)) {
            return r
        }
        throw new TypeError('can not convert to a primitive value')
    }
    for (let k of ['valueOf', 'toString']) {
        if (isfun(v[k])) {
            let r = v[k]()
            if (!isObj(r)) {
                return r
            }
        }
    }
    throw new TypeError('can not convert to a primitive value')
}


//getSortValue, 取單一值於預設比較之{ rank, v }; Symbol與無法轉為原始值者以onErr回報, NaN不回報(兩者皆屬無法比較)
function getSortValue(value, onErr) {
    if (value === null || value === undefined) {
        return { rank: RANK_MISSING, v: null }
    }
    try {
        let v = toPrimitive(isfun(value.toNumber) ? value.toNumber() : value)
        if (typeof v === 'string') {
            return { rank: RANK_TEXT, v }
        }
        if (typeof v !== 'bigint') {
            v = Number(v) //布林、null、undefined轉數字; Symbol拋錯
        }
        if (typeof v === 'bigint' || !isNaN(v)) {
            return { rank: RANK_NUMBER, v }
        }
    }
    catch (err) {
        onErr(err)
    }
    return { rank: RANK_NONE, v: 0 }
}


//getSortValues, 取各值於預設比較之{ rank, v }陣列; 同一欄內有數字者, 可轉為數字之字串改依數值比較, 使任意三值之次序不互相矛盾
function getSortValues(values, onErr) {
    let rs = values.map((v) => getSortValue(v, onErr))
    if (rs.some((r) => r.rank === RANK_NUMBER)) {
        for (let r of rs) {
            if (r.rank === RANK_TEXT && !isNaN(Number(r.v))) {
                r.rank = RANK_NUMBER
                r.v = Number(r.v)
            }
        }
    }
    return rs
}


/**
 * 依排序方式取得比較函數
 *
 * @param {Function|String|*} method 輸入排序方式，函數為自訂比較函數，'auto'為w-component-vue之autoComparator(與w-aggrid-vue之'auto'重複之函數，統一由w-component-vue提供)，其他值為null(代表使用defaultComparator)
 * @returns {Function|null} 回傳自訂或auto比較函數，或null
 */
function getComparator(method) {
    if (isfun(method)) {
        return method
    }
    if (method === 'auto') {
        return autoComparator
    }
    return null
}


/**
 * 判斷排序循環陣列是否有效: 非空陣列，且各元素皆為'asc'、'desc'或null
 *
 * @param {*} v 輸入任意值
 * @returns {Boolean} 回傳是否有效
 */
function isSortingOrder(v) {
    if (!Array.isArray(v) || v.length === 0) {
        return false
    }
    for (let i = 0; i < v.length; i++) {
        let o = v[i]
        if (o !== 'asc' && o !== 'desc' && o !== null) {
            return false
        }
    }
    return true
}


/**
 * 取得點擊表頭後之下一個排序方向，同ag-grid-community 31.3.4之SortController.getNextSortDirection
 *
 * 目前方向不在循環內(含未排序之undefined)或為最末項時取第一項，否則取下一項
 *
 * @param {String|null|undefined} cur 輸入目前方向，未排序過之欄給undefined，已循環至不排序者為null
 * @param {Array} sortingOrder 輸入排序循環陣列，須為有效(isSortingOrder)，無效時使用DEFAULT_SORTING_ORDER
 * @returns {String|null} 回傳下一個方向，'asc'、'desc'或null
 */
function getNextOrder(cur, sortingOrder) {
    if (!isSortingOrder(sortingOrder)) {
        sortingOrder = DEFAULT_SORTING_ORDER
    }
    let ind = sortingOrder.indexOf(cur)
    if (ind < 0 || ind === sortingOrder.length - 1) {
        return sortingOrder[0]
    }
    return sortingOrder[ind + 1]
}


/**
 * 依欄位排序列，回傳新陣列(不改動輸入)，同ag-grid-community 31.3.4之RowNodeSorter.compareRowNodes之單欄情形；各列之值由w-component-vue之getRowValue取得(取值同儲存格與getNowData)
 *
 * 比較結果轉為數字(可為BigInt)，非數字(NaN)、0或無法轉為數字時視為相同，相同者依原序(穩定)；降冪時將比較結果乘以-1(故相同者仍依原序)
 *
 * 預設比較(未給排序方式)之結果與輸入次序無關，升冪之次序為: null與undefined、數字(含布林、日期、BigInt等可轉為數字者)、字串(依字元碼)、無法比較者(NaN、Symbol、無法轉為原始值之物件)；同一欄內有數字時，可轉為數字之字串依數值與數字一起排序。全為數字或全為字串(與null、undefined)之欄，結果同ag-grid
 *
 * @param {Array} rows 輸入列陣列
 * @param {String} key 輸入排序欄位key
 * @param {String|null} order 輸入方向，'asc'或'desc'，其他值回傳原序之淺拷貝
 * @param {Function|String|*} method 輸入排序方式，見getComparator
 * @param {Function} [onError=null] 輸入無法比較(比較函數拋錯、其結果無法轉為數字、預設比較遇Symbol或無法轉為原始值之物件)時之回呼，以錯誤物件呼叫，每次排序至多呼叫1次，無法比較者視為相同
 * @returns {Array} 回傳排序後之新陣列
 */
function sortRows(rows, key, order, method, onError = null) {
    if (!Array.isArray(rows)) {
        return []
    }
    if (order !== 'asc' && order !== 'desc') {
        return rows.slice()
    }
    let isDescending = order === 'desc'
    let cmp = getComparator(method)
    let items = new Array(rows.length)
    for (let i = 0; i < rows.length; i++) {
        let row = rows[i]
        items[i] = {
            i,
            v: getRowValue(row, key),
            node: { data: row },
        }
    }
    let bErr = false
    let onErr = (err) => {
        if (bErr) {
            return
        }
        bErr = true
        if (isfun(onError)) {
            try {
                onError(err)
            }
            catch (e) {}
        }
    }
    if (!cmp) {
        let vs = getSortValues(items.map((item) => item.v), onErr)
        for (let i = 0; i < items.length; i++) {
            items[i].v = vs[i]
        }
    }
    items.sort((a, b) => {
        let r = 0
        if (cmp) {
            try {
                r = Number(cmp(a.v, b.v, a.node, b.node, isDescending))
            }
            catch (err) {
                onErr(err)
            }
        }
        else {
            r = a.v.rank !== b.v.rank ? a.v.rank - b.v.rank : defaultComparator(a.v.v, b.v.v)
        }
        if (!isNaN(r) && r !== 0) {
            return isDescending ? r * -1 : r
        }
        return a.i - b.i
    })
    let rs = new Array(items.length)
    for (let i = 0; i < items.length; i++) {
        rs[i] = items[i].node.data
    }
    return rs
}


export {
    DEFAULT_SORTING_ORDER,
    defaultComparator,
    getComparator,
    isSortingOrder,
    getNextOrder,
    sortRows
}

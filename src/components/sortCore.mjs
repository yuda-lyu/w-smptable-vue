import get from 'lodash-es/get.js'
import isfun from 'wsemi/src/isfun.mjs'
import isarr from 'wsemi/src/isarr.mjs'
import autoComparator from 'w-component-vue/src/js/autoComparator.mjs'


/**
 * 預設之排序循環，同ag-grid-community 31.3.4之SortController.DEFAULT_SORTING_ORDER
 */
let DEFAULT_SORTING_ORDER = ['asc', 'desc', null]


/**
 * 預設比較函數，同ag-grid-community 31.3.4之defaultComparator(accentedSort為預設之false)
 *
 * 規則: 兩者皆為null或undefined回0；僅A缺回-1；僅B缺回1；具toNumber方法者先轉數字；其餘以>與<比較(字串依字元碼)
 *
 * @param {*} valueA 輸入值A
 * @param {*} valueB 輸入值B
 * @returns {Number} 回傳比較結果，負數代表A在前
 */
function defaultComparator(valueA, valueB) {
    let valueAMissing = valueA == null
    let valueBMissing = valueB == null
    if (valueA && valueA.toNumber) {
        valueA = valueA.toNumber()
    }
    if (valueB && valueB.toNumber) {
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
    if (!isarr(v) || v.length === 0) {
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
 * 依欄位排序列，回傳新陣列(不改動輸入)，同ag-grid-community 31.3.4之RowNodeSorter.compareRowNodes之單欄情形
 *
 * 比較結果非數字(isNaN)或為0時視為相同，相同者依原序(穩定)；降冪時將比較結果乘以-1(故相同者仍依原序)
 *
 * @param {Array} rows 輸入列陣列
 * @param {String} key 輸入排序欄位key
 * @param {String|null} order 輸入方向，'asc'或'desc'，其他值回傳原序之淺拷貝
 * @param {Function|String|*} method 輸入排序方式，見getComparator
 * @param {Function} [onError=null] 輸入自訂比較函數拋錯時之回呼，以錯誤物件呼叫，每次排序至多呼叫1次，拋錯之比較視為相同
 * @returns {Array} 回傳排序後之新陣列
 */
function sortRows(rows, key, order, method, onError = null) {
    if (!isarr(rows)) {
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
            v: get(row, key),
            node: { data: row },
        }
    }
    let bErr = false
    items.sort((a, b) => {
        let r
        if (cmp) {
            try {
                r = cmp(a.v, b.v, a.node, b.node, isDescending)
            }
            catch (err) {
                r = 0
                if (!bErr) {
                    bErr = true
                    if (isfun(onError)) {
                        try {
                            onError(err)
                        }
                        catch (e) {}
                    }
                }
            }
        }
        else {
            r = defaultComparator(a.v, b.v)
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

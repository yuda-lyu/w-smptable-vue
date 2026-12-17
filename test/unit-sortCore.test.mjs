//sortCore 之單元測試: 排序須與 ag-grid-community 31.3.4(w-aggrid-vue 2.1.87 所用之版本)之行為相同
//oracle: ag-grid-community 之 _.defaultComparator、RowNodeSorter.prototype.doFullSort、SortController.prototype.getNextSortDirection(由 w-aggrid-vue 帶入, 版本 31.3.4)
//'auto' 之比較函數由 w-component-vue 提供(src/js/autoComparator.mjs, 與 w-aggrid-vue 重複之函數統一於此), 本檔只驗其接線(SC4、SC5)
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import assert from 'assert'
import get from 'lodash-es/get.js'
import { _ as agUtils, RowNodeSorter, SortController } from 'ag-grid-community'
import autoComparator from 'w-component-vue/src/js/autoComparator.mjs'
import { DEFAULT_SORTING_ORDER, defaultComparator, getComparator, isSortingOrder, getNextOrder, sortRows } from '../src/components/sortCore.mjs'


//agSort, 以 ag-grid 之 RowNodeSorter.doFullSort 排序(單欄、非群組、accentedSort 為預設 false)
function agSort(rows, key, order, comparator) {
    let sorter = Object.create(RowNodeSorter.prototype)
    sorter.isAccentedSort = false
    sorter.primaryColumnsSortGroups = false
    sorter.valueService = { getValue: (col, node) => get(node.data, col.field) }
    let column = { field: key, getColDef: () => ({ comparator }) }
    let nodes = rows.map((r) => ({ data: r }))
    return sorter.doFullSort(nodes, [{ sort: order, column }]).map((n) => n.data)
}


//agNext, 以 ag-grid 之 SortController.getNextSortDirection 取下一個方向(欄之 sortingOrder 給定, 全域未給)
function agNext(cur, sortingOrder) {
    let sc = Object.create(SortController.prototype)
    sc.gos = { get: () => undefined }
    let column = { getColDef: () => ({ sortingOrder }), getSort: () => cur }
    return sc.getNextSortDirection(column)
}


//VALUES, 比較用之值: 缺值、數字、數字字串、字串(大小寫)、空字串、NaN、布林、具 toNumber 之物件
let VALUES = [undefined, null, 0, -1, 1, 2, 10, '10', '2', 'a', 'B', 'b', 'aa', '', NaN, true, false, { toNumber: () => 3 }]


//genRows, 逐列相異之 id(看值即知來自哪一列), v 含缺值、重複值(驗穩定)、數字與字串
function genRows() {
    let vs = [3, null, 'b', 10, 3, undefined, 'a', 2, 'B', 3, null, '10', 0, -1, 'aa', '']
    return vs.map((v, i) => ({ id: `r${i}`, v }))
}


describe('unit-sortCore', function() {

    it('oracle 版本: ag-grid-community 為 31.3.4', function() {
        //spec: 排序之預設比較與循環同 ag-grid-community 31.3.4
        //package.json 不在其 exports 內, 由入口檔(dist/package/main.esm.mjs)上溯三層取得
        let main = fileURLToPath(import.meta.resolve('ag-grid-community'))
        let pkg = JSON.parse(fs.readFileSync(path.join(path.dirname(main), '..', '..', 'package.json'), 'utf8'))
        assert.strictEqual(pkg.name, 'ag-grid-community')
        assert.strictEqual(pkg.version, '31.3.4')
    })

    it('SC1 defaultComparator 與 ag-grid 之 defaultComparator(accentedSort=false) 逐對相同', function() {
        //spec: defHeadSortMethod 為 null 時同 ag-grid-community 31.3.4 之預設比較
        let diffs = []
        for (let a of VALUES) {
            for (let b of VALUES) {
                let r = defaultComparator(a, b)
                let e = agUtils.defaultComparator(a, b, false)
                if (!Object.is(r, e)) {
                    diffs.push([String(a), String(b), r, e])
                }
            }
        }
        assert.deepStrictEqual(diffs, [])
        assert.ok(VALUES.length * VALUES.length >= 300)
    })

    it('SC2 預設比較之升冪、降冪與 ag-grid doFullSort 相同(含缺值、重複值之穩定)', function() {
        //spec: 比較結果相同者維持原序; 降冪時比較結果乘以 -1
        let rows = genRows()
        for (let order of ['asc', 'desc']) {
            let r = sortRows(rows, 'v', order, null).map((x) => x.id)
            let e = agSort(rows, 'v', order, undefined).map((x) => x.id)
            assert.deepStrictEqual(r, e, order)
        }
        //正向證據: 確有改變順序(非原序)
        assert.notDeepStrictEqual(sortRows(rows, 'v', 'asc', null).map((x) => x.id), rows.map((x) => x.id))
    })

    it('SC3 自訂比較函數: 引數、NaN、非數字回傳、降冪皆與 ag-grid 相同', function() {
        //spec: 自訂比較之簽名同 ag-grid comparator (valueA, valueB, nodeA, nodeB, isInverted), 非數字(isNaN)或 0 視為相同
        let rows = genRows()
        let cmps = {
            numeric: (a, b) => (Number(a) || 0) - (Number(b) || 0),
            nanForStr: (a, b) => (typeof a === 'string' || typeof b === 'string' ? NaN : (a || 0) - (b || 0)),
            boolean: (a, b) => String(a) > String(b),
            strResult: (a, b) => (String(a) > String(b) ? 'x' : -1),
            byId: (a, b, na, nb) => (na.data.id < nb.data.id ? 1 : -1),
        }
        for (let k of Object.keys(cmps)) {
            for (let order of ['asc', 'desc']) {
                let r = sortRows(rows, 'v', order, cmps[k]).map((x) => x.id)
                let e = agSort(rows, 'v', order, cmps[k]).map((x) => x.id)
                assert.deepStrictEqual(r, e, `${k} ${order}`)
            }
        }
        //引數: nodeA、nodeB 具 data(該列物件), isInverted 為是否降冪
        let seen = []
        sortRows(rows.slice(0, 3), 'v', 'desc', function(a, b, na, nb, inv) {
            seen.push({ argc: arguments.length, a, dataA: na.data.v, b, dataB: nb.data.v, inv })
            return 0
        })
        assert.ok(seen.length > 0)
        for (let s of seen) {
            assert.strictEqual(s.argc, 5)
            assert.ok(Object.is(s.a, s.dataA) && Object.is(s.b, s.dataB))
            assert.strictEqual(s.inv, true)
        }
    })

    it('SC4 auto 之排序: 以 w-component-vue 之 autoComparator 比較, 與 ag-grid 以同一比較函數之排序相同', function() {
        //spec: defHeadSortMethod 為 'auto' 時以 w-component-vue 之 autoComparator(與 w-aggrid-vue 重複之函數, 統一由 w-component-vue 提供)比較; 其比較規則由 w-component-vue 之測試擁有
        //本案不用替身: 以真實之 autoComparator 經 sortRows 排序, 驗排序骨架與接線
        let rows = genRows()
        for (let order of ['asc', 'desc']) {
            assert.deepStrictEqual(sortRows(rows, 'v', order, 'auto').map((x) => x.id), agSort(rows, 'v', order, autoComparator).map((x) => x.id), order)
        }
    })

    it('SC5 getComparator: 函數原樣、auto 為 w-component-vue 之 autoComparator(同一參照)、其他值為 null(預設比較)', function() {
        let f = () => 0
        assert.strictEqual(getComparator(f), f)
        assert.strictEqual(getComparator('auto'), autoComparator)
        for (let v of [null, undefined, 'AUTO', 'xyz', '', 1, true, {}, []]) {
            assert.strictEqual(getComparator(v), null, String(v))
        }
    })

    it('SC6 getNextOrder 與 ag-grid 之 getNextSortDirection 相同(有效之 sortingOrder × 目前方向)', function() {
        //spec: 點擊表頭之排序循環同 ag-grid sortingOrder; 預設 ['asc','desc',null]
        assert.deepStrictEqual(DEFAULT_SORTING_ORDER, ['asc', 'desc', null])
        let orders = [['asc', 'desc', null], ['desc', 'asc'], ['asc'], [null, 'asc'], ['desc', 'asc', null], ['desc', null]]
        let curs = [undefined, null, 'asc', 'desc']
        let n = 0
        for (let so of orders) {
            for (let cur of curs) {
                assert.strictEqual(getNextOrder(cur, so), agNext(cur, so), `${JSON.stringify(so)} ${String(cur)}`)
                n++
            }
        }
        assert.strictEqual(n, 24)
        //無效之 sortingOrder 用預設(與 ag-grid 之 warn 並回 null 不同, 刻意)
        for (let so of [null, undefined, [], ['up'], 'asc', [1]]) {
            assert.strictEqual(getNextOrder(undefined, so), 'asc', JSON.stringify(so))
            assert.strictEqual(getNextOrder('asc', so), 'desc', JSON.stringify(so))
            assert.strictEqual(getNextOrder('desc', so), null, JSON.stringify(so))
        }
    })

    it('SC7 isSortingOrder: 非空陣列且元素限 asc、desc、null', function() {
        let ok = [['asc'], ['desc'], [null], ['asc', 'desc', null], ['desc', 'asc']]
        let ng = [[], null, undefined, 'asc', {}, ['ASC'], ['asc', undefined], ['asc', ''], [0], [['asc']]]
        for (let v of ok) {
            assert.strictEqual(isSortingOrder(v), true, JSON.stringify(v))
        }
        for (let v of ng) {
            assert.strictEqual(isSortingOrder(v), false, JSON.stringify(v))
        }
    })

    it('SC8 自訂比較拋錯: 不中斷, 拋錯之比較視為相同, onError 每次排序至多 1 次', function() {
        //spec: 比較函數拋錯時於 console 提示(每次排序至多一次), 拋錯之比較視為相同
        let rows = genRows()
        let calls = []
        let err = new Error('boom')
        let r = sortRows(rows, 'v', 'asc', () => {
            throw err
        }, (e) => calls.push(e))
        assert.deepStrictEqual(r.map((x) => x.id), rows.map((x) => x.id))
        assert.strictEqual(calls.length, 1)
        assert.strictEqual(calls[0], err)
        //onError 自身拋錯亦不中斷
        assert.doesNotThrow(() => sortRows(rows, 'v', 'asc', () => {
            throw err
        }, () => {
            throw new Error('x')
        }))
    })

    it('SC9 不改動輸入; order 非 asc、desc 時回傳原序之新陣列; rows 非陣列回 []', function() {
        let rows = genRows()
        let snap = JSON.stringify(rows)
        let r1 = sortRows(rows, 'v', 'asc', null)
        assert.notStrictEqual(r1, rows)
        assert.strictEqual(JSON.stringify(rows), snap)
        for (let o of [null, undefined, '', 'ASC', 'up']) {
            let r = sortRows(rows, 'v', o, null)
            assert.notStrictEqual(r, rows)
            assert.deepStrictEqual(r, rows)
        }
        for (let v of [null, undefined, {}, 'abc']) {
            assert.deepStrictEqual(sortRows(v, 'v', 'asc', null), [])
        }
        //列之物件為同一參照(不複製列)
        assert.strictEqual(r1.find((x) => x.id === 'r0'), rows[0])
    })

    it('SC10 巢狀 key(lodash get 路徑)與 ag-grid 之欄位取值同', function() {
        let rows = [{ id: 'a', p: { q: 3 } }, { id: 'b', p: { q: 1 } }, { id: 'c', p: { q: 2 } }]
        assert.deepStrictEqual(sortRows(rows, 'p.q', 'asc', null).map((x) => x.id), ['b', 'c', 'a'])
        assert.deepStrictEqual(sortRows(rows, 'p.q', 'asc', null).map((x) => x.id), agSort(rows, 'p.q', 'asc', undefined).map((x) => x.id))
    })

})

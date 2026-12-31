//sortCore 之單元測試: 排序須與 ag-grid-community 31.3.4(w-aggrid-vue 2.1.109 所用之版本)之行為相同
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

    it('SC2 單一型別(可含 null、undefined)之欄, 預設比較之升冪、降冪與 ag-grid doFullSort 相同(含重複值之穩定)', function() {
        //spec: 全為數字或全為字串之欄同 ag-grid 之預設比較; 比較結果相同者維持原序; 降冪時比較結果乘以 -1
        let cols = {
            number: [3, null, -1, 10, 3, undefined, 2.5, 2, -0, 3, null, Infinity, 0, -1],
            string: ['b', null, 'B', '10', 'a', undefined, 'aa', '9', '', 'b', null, '1', 'é', ' '],
            boolean: [true, null, false, true, undefined, false],
            bigint: [3n, null, 10n, 2n, 3n, undefined, 9007199254740993n, 9007199254740992n],
            date: [3, null, 1, 2, 3].map((v) => (v === null ? null : new Date(v))),
            toNumber: [3, null, 1, 2, 3].map((v) => (v === null ? null : { toNumber: () => v })),
            array: [[3], null, [10], [2], ['a'], [3]],
            object: [{}, null, { toString: () => 'z' }, { toString: () => 'a' }],
        }
        for (let k of Object.keys(cols)) {
            let rows = cols[k].map((v, i) => ({ id: `r${i}`, v }))
            for (let order of ['asc', 'desc']) {
                let r = sortRows(rows, 'v', order, null).map((x) => x.id)
                let e = agSort(rows, 'v', order, undefined).map((x) => x.id)
                assert.deepStrictEqual(r, e, `${k} ${order}`)
                //正向證據: 確有改變順序(非原序)
                assert.notDeepStrictEqual(r, rows.map((x) => x.id), `${k} ${order}`)
            }
        }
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

    it('SC10 鍵名含 \'.\' 者取列之同名欄位, 不取巢狀值: 同名欄位與巢狀值之次序相反時依同名欄位; 只有巢狀值之列視為缺值(排最前)', function() {
        //spec: README〈排序與過濾〉opt.keys 之各項為字面鍵名, 含 '.' 者不解析為巢狀路徑
        let rows = [
            { 'id': 'a', 'p.q': 1, 'p': { q: 9 } },
            { 'id': 'b', 'p.q': 3, 'p': { q: 7 } },
            { id: 'c', p: { q: 8 } },
            { 'id': 'd', 'p.q': 2, 'p': { q: 6 } },
        ]
        let ids = (order, method) => sortRows(rows, 'p.q', order, method).map((x) => x.id)
        assert.deepStrictEqual(ids('asc', null), ['c', 'a', 'd', 'b'])
        assert.deepStrictEqual(ids('desc', null), ['b', 'd', 'a', 'c'])
        //比較函數收到之值亦為同名欄位者
        let got = new Set()
        sortRows(rows, 'p.q', 'asc', (a, b) => {
            got.add(a)
            got.add(b)
            return 0
        })
        assert.deepStrictEqual(Array.from(got).map((v) => String(v)).sort(), ['1', '2', '3', 'undefined'])
    })

    it('SC11 toNumber 只在為函數時呼叫: 自有而非函數者視為一般值, 不拋錯', function() {
        //spec: 具 toNumber 函數者先轉數字, toNumber 非函數者視為一般值
        assert.strictEqual(defaultComparator({ toNumber: 5, toString: () => 'b' }, { toNumber: 'x', toString: () => 'a' }), 1)
        assert.strictEqual(defaultComparator({ toNumber: () => 2 }, { toNumber: () => 10 }), -1)
        let errs = []
        let rows = ['c', 'a', 'b'].map((s) => ({ id: s, v: { toNumber: 1, toString: () => s } }))
        assert.deepStrictEqual(sortRows(rows, 'v', 'asc', null, (e) => errs.push(e)).map((x) => x.id), ['a', 'b', 'c'])
        assert.deepStrictEqual(errs, [])
    })

    it('SC12 預設比較遇混合型別: 依類別(缺值、數字、字串、無法比較者)與值之次序, 結果與輸入次序無關, 同值依原序', function() {
        //spec: 升冪之次序為 null 與 undefined、數字(含可轉為數字者; 欄內有數字時含可轉為數字之字串)、字串(依字元碼)、無法比較者(NaN、Symbol、無法轉為原始值之物件)
        //classes, 各類由獨立給定之次序排列, 同一格內者視為同值
        let bare = Object.create(null)
        let classes = [
            [null, undefined],
            [-5, '-5'],
            ['', 0, false, null].slice(0, 3),
            [true, 1, 1n, '1', ' 1 '],
            [2, { toNumber: () => 2 }, [2]],
            ['9', 9, new Date(9)],
            [10, '10', 10n, '1e1'],
            [9007199254740992n, 9007199254740992],
            [9007199254740993n],
            [Infinity, 'Infinity'],
            ['10x'],
            ['9x'],
            ['A', { toString: () => 'A' }],
            ['a', ['a']],
            ['b'],
            [NaN, Symbol('s'), bare, new Date(NaN), { toNumber: () => NaN }, { [Symbol.toPrimitive]: () => ({}) }, { valueOf: () => ({}), toString: () => ({}) }],
        ]
        let items = []
        classes.forEach((vs, rank) => vs.forEach((v) => items.push({ rank, v })))
        let seed = 7
        let rand = () => {
            seed = (seed * 1103515245 + 12345) % 2147483648
            return seed / 2147483648
        }
        for (let t = 0; t < 200; t++) {
            //隨機次序(Fisher-Yates), 並附輸入之序號
            let rows = items.slice()
            for (let i = rows.length - 1; i > 0; i--) {
                let j = Math.floor(rand() * (i + 1))
                let s = rows[i]
                rows[i] = rows[j]
                rows[j] = s
            }
            rows = rows.map((r, i) => ({ ...r, i }))
            let asc = rows.slice().sort((a, b) => a.rank - b.rank || a.i - b.i).map((r) => r.i)
            let desc = rows.slice().sort((a, b) => b.rank - a.rank || a.i - b.i).map((r) => r.i)
            assert.deepStrictEqual(sortRows(rows, 'v', 'asc', null).map((r) => r.i), asc, `asc ${t}`)
            assert.deepStrictEqual(sortRows(rows, 'v', 'desc', null).map((r) => r.i), desc, `desc ${t}`)
        }
        //欄內無數字時, 數字字串依字元碼(同 ag-grid)
        let strs = ['10', 'x', '9', null].map((v, i) => ({ i, v }))
        assert.deepStrictEqual(sortRows(strs, 'v', 'asc', null).map((r) => r.i), [3, 0, 2, 1])
    })

    it('SC13 無法比較者以 onError 回報, 每次排序至多 1 次: 預設比較之 Symbol 與無原型物件、自訂比較回傳 Symbol; NaN 不回報; 自訂比較可回傳 BigInt', function() {
        //spec: 比較結果轉為數字(可為 BigInt), 無法轉為數字時視為相同; 預設比較遇無法比較之值視為相等依原序、提示一次
        let run = (vs, order, method) => {
            let errs = []
            let ids = sortRows(vs.map((v, i) => ({ i, v })), 'v', order, method, (e) => errs.push(e)).map((r) => r.i)
            return [ids, errs.length, errs.every((e) => e instanceof TypeError)]
        }
        let vs = [3, Symbol('a'), 1, Object.create(null), Symbol('b')]
        assert.deepStrictEqual(run(vs, 'asc', null), [[2, 0, 1, 3, 4], 1, true])
        assert.deepStrictEqual(run(vs, 'desc', null), [[1, 3, 4, 0, 2], 1, true])
        assert.deepStrictEqual(run([NaN, 2, NaN, 1], 'asc', null), [[3, 1, 0, 2], 0, true])
        assert.deepStrictEqual(run([3, 1, 2], 'asc', () => Symbol('r')), [[0, 1, 2], 1, true])
        assert.deepStrictEqual(run([3, 1, 2], 'desc', () => Symbol('r')), [[0, 1, 2], 1, true])
        assert.deepStrictEqual(run([3n, 10n, 2n, 3n], 'asc', (a, b) => a - b), [[2, 0, 3, 1], 0, true])
        assert.deepStrictEqual(run([3n, 10n, 2n, 3n], 'desc', (a, b) => a - b), [[1, 0, 3, 2], 0, true])
        //各種無法轉為原始值者單獨出現時皆回報, 排於數字之後
        let objs = {
            '無原型物件': Object.create(null),
            'Symbol.toPrimitive 回傳物件': { [Symbol.toPrimitive]: () => new Number(0) }, // eslint-disable-line no-new-wrappers
            'valueOf 與 toString 皆回傳物件': { valueOf: () => ({}), toString: () => ({}) },
        }
        for (let k of Object.keys(objs)) {
            let errs = []
            let rows = [objs[k], 1].map((v, i) => ({ i, v }))
            assert.deepStrictEqual(sortRows(rows, 'v', 'asc', null, (e) => errs.push(e.message)).map((r) => r.i), [1, 0], k)
            assert.deepStrictEqual(errs, ['can not convert to a primitive value'], k)
        }
        //未給 onError 時亦不拋錯
        assert.deepStrictEqual(sortRows(vs.map((v, i) => ({ i, v })), 'v', 'asc', null).map((r) => r.i), [2, 0, 1, 3, 4])
    })

    it('SC14 以 Symbol.toStringTag 偽裝為陣列之物件: isSortingOrder 為 false、sortRows 回 []、getNextOrder 用預設循環, 皆不拋錯', function() {
        let fake = { [Symbol.toStringTag]: 'Array', length: 1, 0: 'desc' }
        assert.strictEqual(isSortingOrder(fake), false)
        assert.deepStrictEqual(sortRows(fake, 'v', 'asc', null), [])
        assert.strictEqual(getNextOrder(undefined, fake), 'asc')
    })

    it('SC15 排序之取值: key 為 Object.prototype 之成員名而列無該自有欄位者視為缺值(排最前), 比較函數收到 undefined; 自有者依其值', function() {
        //spec: 排序之取值同儲存格與 getNowData(w-component-vue 之 getRowValue): 內建成員名只認列之自有欄位
        for (let k of ['constructor', 'toString', '__proto__']) {
            let rows = [JSON.parse(`{"id":0,"${k}":"b"}`), { id: 1 }, JSON.parse(`{"id":2,"${k}":"a"}`), { id: 3 }]
            let ids = (order, method) => sortRows(rows, k, order, method).map((r) => r.id)
            assert.deepStrictEqual(ids('asc', null), [1, 3, 2, 0], `${k} 預設比較 asc`)
            assert.deepStrictEqual(ids('desc', null), [0, 2, 1, 3], `${k} 預設比較 desc`)
            let got = new Set()
            sortRows(rows, k, 'asc', (a, b) => {
                got.add(a)
                got.add(b)
                return 0
            })
            assert.deepStrictEqual(Array.from(got).map((v) => String(v)).sort(), ['a', 'b', 'undefined'], `${k} 比較函數之引數`)
        }
    })

})

//normalizeOpt 之單元測試: opt 各鍵之預設、無效值之處置與提示(固定詞彙、不含值)
//規格: README 之 API 一覽(元件 JSDoc); 與 w-aggrid-vue 之 changeOpt 同義之鍵依其行為, 新增鍵與提示依跨套件規格〈輸入參數之檢測機制〉K3(opt.debug)、V4、V11、V19、V20、§7.1
//提示之出口為 wsemi getOptReader(opt.debug 恰為 true 才輸出; opt.funLog 以 (msg, { fn, reason, key }) 呼叫, 未給則 console.warn; 同一鍵每個行程一次); 各案以 getOptReader.resetWarned() 重設去重表
import assert from 'assert'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import normalizeOpt, { DEF_ROW_HEIGHT, DEF_ROW_BUFFER } from '../src/components/normalizeOpt.mjs'


//CANARY, 置入無效值中之字樣; 提示不得含它(V20: 不回顯值)
let CANARY = 'CANARY_9f3b'
let P = '[w-smptable-vue]'


function base(extra = {}) {
    return Object.assign({ keys: ['a', 'b'], rows: [{ a: 1, b: 2 }] }, extra)
}


//withWarnSpy, 暫時替換 console.warn 並記錄, fn 結束後還原; 回傳 fn 之結果與記錄
function withWarnSpy(fn) {
    let warns = []
    let orig = console.warn
    console.warn = (...args) => {
        warns.push(args)
    }
    let r
    try {
        r = fn()
    }
    finally {
        console.warn = orig
    }
    return { r, warns }
}


//runDebug, 以 opt.debug 為 true、opt.funLog 記錄之方式正規化(先重設去重表); 回傳結果與 funLog 收到之引數
function runDebug(opt, reset = true) {
    if (reset) {
        getOptReader.resetWarned()
    }
    let logs = []
    //複製描述子(不呼叫存取器, 讀取即拋錯之鍵保持原樣)後加上 debug 與 funLog
    let o = Object.defineProperties({}, Object.getOwnPropertyDescriptors(opt))
    o.debug = true
    o.funLog = (...args) => logs.push(args)
    let { r, warns } = withWarnSpy(() => normalizeOpt(o))
    assert.deepStrictEqual(warns, [], '有 funLog 時不寫 console.warn')
    return { r, logs, msgs: logs.map((a) => a[0]) }
}


//runSilent, 不給 debug 正規化(先重設去重表); 回傳結果與 console.warn 之記錄
function runSilent(opt) {
    getOptReader.resetWarned()
    return withWarnSpy(() => normalizeOpt(opt))
}


describe('unit-normalizeOpt', function() {

    it('NO1 opt 未給(null、undefined): status none, cfg 為 null, 無提示', function() {
        //spec: opt 未給時不提示且表格維持空白
        for (let v of [null, undefined]) {
            let { r, warns } = runSilent(v)
            assert.strictEqual(r.status, 'none')
            assert.strictEqual(r.cfg, null)
            assert.deepStrictEqual(warns, [])
        }
    })

    it('NO2 opt 有給但無效: 空物件與非一般物件為 invalid(表格不更新); 非一般物件讀不到 debug, 不提示', function() {
        //spec: 有給予但非一般物件或缺 keys 時表格不更新(同 w-aggrid-vue); K3: 提示只在 opt.debug 為 true 時, 非一般物件之 debug 讀不到(getOptReader 規則 1)
        for (let v of [{}, [], 'x', 1, true, () => {}, [CANARY]]) {
            let { r, warns } = runSilent(v)
            assert.strictEqual(r.status, 'invalid', String(v))
            assert.strictEqual(r.cfg, null)
            assert.deepStrictEqual(warns, [], String(v))
        }
        //類別實例即使自有 debug 為 true 亦不提示
        class C {
            constructor() {
                this.debug = true
                this.keys = []
            }
        }
        let { r, warns } = runSilent(new C())
        assert.strictEqual(r.status, 'invalid')
        assert.deepStrictEqual(warns, [])
    })

    it('NO3 opt.keys 無效(未給、非非空陣列、含字串與數字以外之項、讀取拋錯、偽裝為陣列之物件): invalid; debug 時提示 keys 之固定訊息', function() {
        let msg = `${P} invalid opt.keys: must be a non-empty array of strings or numbers, ignored`
        //getter, 讀取第 0 項即拋錯之陣列
        let bad = ['a']
        Object.defineProperty(bad, 0, {
            get() {
                throw new Error(CANARY)
            },
        })
        let fake = { [Symbol.toStringTag]: 'Array', length: 1, 0: 'a' }
        for (let v of [undefined, null, [], 'a', { a: 1 }, CANARY, fake, bad, ['a', Symbol(CANARY)], ['a', null], ['a', undefined], [true], [['a']], [{}], [1n], new Array(2)]) {
            let { r, msgs } = runDebug({ keys: v, rows: [] })
            assert.strictEqual(r.status, 'invalid')
            assert.deepStrictEqual(msgs, [msg])
        }
        let o = { rows: [] }
        Object.defineProperty(o, 'keys', {
            enumerable: true,
            get() {
                throw new Error(CANARY)
            },
        })
        let { r, msgs } = runDebug(o)
        assert.strictEqual(r.status, 'invalid')
        assert.deepStrictEqual(msgs, [msg])
    })

    it('NO4 opt.rows 非陣列: invalid; debug 時提示 rows 之固定訊息; 空陣列為有效', function() {
        let msg = `${P} invalid opt.rows: must be an array, ignored`
        for (let v of [undefined, null, {}, 'x', 1, { [Symbol.toStringTag]: 'Array', length: 0 }]) {
            let { r, msgs } = runDebug({ keys: ['a'], rows: v })
            assert.strictEqual(r.status, 'invalid')
            assert.deepStrictEqual(msgs, [msg])
        }
        assert.strictEqual(runDebug({ keys: ['a'], rows: [] }).r.status, 'ok')
    })

    it('NO5 只給 keys 與 rows: 各鍵為預設值, debug 時亦無提示', function() {
        //spec: 各鍵之預設(README API 一覽)
        let rows = [{ a: 1, b: 2 }]
        let { r, msgs } = runDebug({ keys: ['a', 'b'], rows })
        assert.strictEqual(r.status, 'ok')
        assert.deepStrictEqual(msgs, [])
        let c = r.cfg
        assert.deepStrictEqual(c.keys, ['a', 'b'])
        assert.strictEqual(c.rows, rows)
        assert.deepStrictEqual(c.kpHead, { a: 'a', b: 'b' })
        assert.strictEqual(c.defHeadMinWidth, null)
        assert.strictEqual(c.defHeadMaxWidth, null)
        assert.deepStrictEqual(c.kpHeadWidth, { a: undefined, b: undefined })
        assert.strictEqual(c.defHeadAlignH, 'center')
        assert.deepStrictEqual(c.kpHeadAlignH, { a: 'center', b: 'center' })
        assert.strictEqual(c.defHeadSort, true)
        assert.deepStrictEqual(c.kpHeadSort, { a: true, b: true })
        assert.strictEqual(c.defHeadSortMethod, null)
        assert.deepStrictEqual(c.kpHeadSortMethod, { a: null, b: null })
        assert.deepStrictEqual(c.kpHeadHide, { a: false, b: false })
        assert.deepStrictEqual(c.kpRowStyle, [])
        assert.deepStrictEqual(c.kpColStyle, { a: null, b: null })
        assert.deepStrictEqual(c.kpCellFormat, { a: null, b: null })
        assert.strictEqual(c.defCellAlignH, 'center')
        assert.deepStrictEqual(c.kpCellAlignH, { a: 'center', b: 'center' })
        for (let k of ['cellClick', 'rowClick', 'cellDbClick', 'rowDbClick', 'cellMouseEnter', 'cellMouseLeave', 'rowMouseEnter', 'rowMouseLeave', 'sortChange']) {
            assert.strictEqual(typeof c[k], 'function', k)
            assert.strictEqual(c[k](), undefined)
        }
        assert.strictEqual(c.tableClickEnable, false)
        assert.strictEqual(c.autoFitColumn, false)
        assert.strictEqual(c.language, 'en')
        assert.deepStrictEqual(c.localeText, {})
        assert.strictEqual(c.showOverlayWhenFilteredEmpty, true)
        assert.strictEqual(c.rowHeight, 34)
        assert.strictEqual(DEF_ROW_HEIGHT, 34)
        assert.strictEqual(c.rowBuffer, 10)
        assert.strictEqual(DEF_ROW_BUFFER, 10)
        assert.deepStrictEqual(c.defHeadSortingOrder, ['asc', 'desc', null])
        assert.deepStrictEqual(c.kpHeadSortingOrder, { a: ['asc', 'desc', null], b: ['asc', 'desc', null] })
        assert.strictEqual(c.sortInit, null)
        //keys 為副本(之後改動 opt.keys 不影響已正規化之設定)
        let keys = ['a']
        let r2 = normalizeOpt({ keys, rows: [] })
        keys.push('z')
        assert.deepStrictEqual(r2.cfg.keys, ['a'])
    })

    it('NO6 有效值原樣採用(未給 debug: 其中之無效 per-key 值靜默略過)', function() {
        let f = () => ({})
        let cmp = () => 0
        let { r, warns } = runSilent(base({
            kpHead: { a: 'A', b: 12 },
            defHeadMinWidth: '50',
            defHeadMaxWidth: 300,
            kpHeadWidth: { a: '80', b: 'x' },
            defHeadAlignH: 'left',
            kpHeadAlignH: { b: 'right' },
            defHeadSort: false,
            kpHeadSort: { b: 1 },
            defHeadSortMethod: 'auto',
            kpHeadSortMethod: { b: cmp },
            kpHeadHide: { b: true, a: 'yes' },
            kpRowStyle: { a: f, zz: f, b: 'notfun' },
            kpColStyle: { a: f },
            defCellAlignH: 'right',
            kpCellAlignH: { a: 'left' },
            kpCellFormat: { b: f },
            rowMouseEnter: f,
            autoFitColumn: true,
            language: 'zh-tw',
            localeText: { noRowsToShow: '' },
            showOverlayWhenFilteredEmpty: false,
            rowHeight: '24',
            rowBuffer: '0',
            defHeadSortingOrder: ['desc'],
            kpHeadSortingOrder: { a: ['asc', null] },
            sortInit: { key: 'b', order: 'desc' },
            sortChange: f,
        }))
        assert.deepStrictEqual(warns, [])
        let c = r.cfg
        assert.deepStrictEqual(c.kpHead, { a: 'A', b: '12' })
        assert.strictEqual(c.defHeadMinWidth, 50)
        assert.strictEqual(c.defHeadMaxWidth, 300)
        assert.deepStrictEqual(c.kpHeadWidth, { a: 80, b: undefined })
        assert.deepStrictEqual(c.kpHeadAlignH, { a: 'left', b: 'right' })
        assert.deepStrictEqual(c.kpHeadSort, { a: false, b: true })
        assert.deepStrictEqual(c.kpHeadSortMethod, { a: 'auto', b: cmp })
        assert.deepStrictEqual(c.kpHeadHide, { a: false, b: true })
        assert.deepStrictEqual(c.kpRowStyle.map((v) => v.key), ['a', 'zz'])
        assert.strictEqual(c.kpColStyle.a, f)
        assert.strictEqual(c.kpCellFormat.b, f)
        assert.deepStrictEqual(c.kpCellAlignH, { a: 'left', b: 'right' })
        assert.strictEqual(c.rowMouseEnter, f)
        assert.strictEqual(c.tableClickEnable, false)
        assert.strictEqual(c.autoFitColumn, true)
        assert.strictEqual(c.language, 'zh-tw')
        assert.deepStrictEqual(c.localeText, { noRowsToShow: '' })
        assert.strictEqual(c.showOverlayWhenFilteredEmpty, false)
        assert.strictEqual(c.rowHeight, 24)
        assert.strictEqual(c.rowBuffer, 0)
        assert.deepStrictEqual(c.defHeadSortingOrder, ['desc'])
        assert.deepStrictEqual(c.kpHeadSortingOrder, { a: ['asc', null], b: ['desc'] })
        assert.deepStrictEqual(c.sortInit, { key: 'b', order: 'desc' })
        assert.strictEqual(c.sortChange, f)
    })

    it('NO7 tableClickEnable: cellClick、rowClick、cellDbClick、rowDbClick 任一為函數時為 true(同 w-aggrid-vue 之列游標)', function() {
        let f = () => {}
        for (let k of ['cellClick', 'rowClick', 'cellDbClick', 'rowDbClick']) {
            assert.strictEqual(normalizeOpt(base({ [k]: f })).cfg.tableClickEnable, true, k)
        }
        for (let k of ['cellMouseEnter', 'cellMouseLeave', 'rowMouseEnter', 'rowMouseLeave', 'sortChange']) {
            assert.strictEqual(normalizeOpt(base({ [k]: f })).cfg.tableClickEnable, false, k)
        }
        assert.strictEqual(normalizeOpt(base({ cellClick: 'x' })).cfg.tableClickEnable, false)
    })

    it('NO8 無效之選配鍵(debug 為 true): 用預設; 每種無效輸入恰一則固定詞彙之提示(V19)且不含值(V20)', function() {
        //spec: K3 給了而不符者改用預設, debug 為 true 時另輸出一則警告
        let cases = [
            ['rowHeight', 0, `${P} invalid opt.rowHeight: must be a positive number, using default 34`, (c) => c.rowHeight === 34],
            ['rowHeight', -3, null, (c) => c.rowHeight === 34],
            ['rowHeight', Infinity, null, (c) => c.rowHeight === 34],
            ['rowHeight', CANARY, null, (c) => c.rowHeight === 34],
            ['rowHeight', true, null, (c) => c.rowHeight === 34],
            ['rowBuffer', -1, `${P} invalid opt.rowBuffer: must be a non-negative integer, using default 10`, (c) => c.rowBuffer === 10],
            ['rowBuffer', 1.5, null, (c) => c.rowBuffer === 10],
            ['rowBuffer', CANARY, null, (c) => c.rowBuffer === 10],
            ['defHeadSortingOrder', [CANARY], `${P} invalid opt.defHeadSortingOrder: must be a non-empty array of 'asc', 'desc' or null, using default ['asc', 'desc', null]`, (c) => c.defHeadSortingOrder.length === 3],
            ['defHeadSortingOrder', [], null, (c) => c.defHeadSortingOrder.length === 3],
            ['kpHeadSortingOrder', CANARY, `${P} invalid opt.kpHeadSortingOrder: must be an object, using default {}`, (c) => c.kpHeadSortingOrder.a.length === 3],
            ['kpHeadSortingOrder', [CANARY], null, (c) => c.kpHeadSortingOrder.a.length === 3],
            ['sortInit', { key: CANARY, order: 'asc' }, `${P} invalid opt.sortInit: must be an object with key in opt.keys and order 'asc' or 'desc', using default null`, (c) => c.sortInit === null],
            ['sortInit', { key: 'a', order: CANARY }, null, (c) => c.sortInit === null],
            ['sortInit', CANARY, null, (c) => c.sortInit === null],
            ['sortChange', CANARY, `${P} invalid opt.sortChange: must be a function, using the default`, (c) => typeof c.sortChange === 'function'],
            ['localeText', CANARY, `${P} invalid opt.localeText: must be an object of strings, using default {}`, (c) => JSON.stringify(c.localeText) === '{}'],
            ['showOverlayWhenFilteredEmpty', CANARY, `${P} invalid opt.showOverlayWhenFilteredEmpty: must be a boolean, using default true`, (c) => c.showOverlayWhenFilteredEmpty === true],
        ]
        let lastLabel = {}
        for (let [k, v, label, ok] of cases) {
            let { r, logs, msgs } = runDebug(base({ [k]: v }))
            assert.strictEqual(r.status, 'ok', k)
            assert.ok(ok(r.cfg), `${k} 預設值`)
            let exp = label || lastLabel[k]
            assert.deepStrictEqual(msgs, [exp], k)
            lastLabel[k] = exp
            assert.deepStrictEqual(logs[0][1], { fn: 'w-smptable-vue', reason: 'invalid', key: k }, `${k} 之 info`)
            assert.ok(!JSON.stringify(logs).includes(CANARY), `${k} 提示不含值`)
        }
    })

    it('NO9 per-key 之無效值(debug 為 true): 訊息之鍵寫為 <key>(不含使用端之鍵名與值); 無效之項取預設', function() {
        let { r, logs } = runDebug(base({ kpHeadSortingOrder: { a: ['x', CANARY], b: ['desc'] } }))
        assert.deepStrictEqual(logs, [[`${P} invalid opt.kpHeadSortingOrder[<key>]: must be a non-empty array of 'asc', 'desc' or null, using default opt.defHeadSortingOrder`, { fn: 'w-smptable-vue', reason: 'invalid', key: 'kpHeadSortingOrder[<key>]' }]])
        assert.deepStrictEqual(r.cfg.kpHeadSortingOrder, { a: ['asc', 'desc', null], b: ['desc'] })
        let r2 = runDebug(base({ localeText: { noRowsToShow: 5, noRowsToShowFiltered: 'ok' } }))
        assert.deepStrictEqual(r2.msgs, [`${P} invalid opt.localeText[<key>]: must be a string, using default text`])
        assert.deepStrictEqual(r2.r.cfg.localeText, { noRowsToShowFiltered: 'ok' })
    })

    it('NO10 未給 debug 時一律不提示: align、autoFitColumn、language、kpHead 非字串數字、kpHeadHide 非布林、回呼非函數(同 w-aggrid-vue 靜默用預設)', function() {
        let { r, warns } = runSilent(base({
            defHeadAlignH: 'middle',
            kpHeadAlignH: { a: 'top' },
            defCellAlignH: 1,
            kpCellAlignH: 'x',
            autoFitColumn: 'yes',
            language: '',
            kpHead: { a: { x: 1 }, b: null },
            kpHeadHide: { a: 1 },
            cellClick: 'x',
            defHeadSortMethod: 5,
            defHeadMinWidth: 'abc',
            kpHeadWidth: 'x',
            rowHeight: 0,
            sortChange: CANARY,
        }))
        assert.deepStrictEqual(warns, [])
        let c = r.cfg
        assert.strictEqual(c.defHeadAlignH, 'center')
        assert.deepStrictEqual(c.kpHeadAlignH, { a: 'center', b: 'center' })
        assert.strictEqual(c.defCellAlignH, 'center')
        assert.deepStrictEqual(c.kpCellAlignH, { a: 'center', b: 'center' })
        assert.strictEqual(c.autoFitColumn, false)
        assert.strictEqual(c.language, 'en')
        assert.deepStrictEqual(c.kpHead, { a: 'a', b: 'b' })
        assert.deepStrictEqual(c.kpHeadHide, { a: false, b: false })
        assert.strictEqual(c.tableClickEnable, false)
        assert.strictEqual(c.defHeadSortMethod, null)
        assert.strictEqual(c.defHeadMinWidth, null)
        assert.deepStrictEqual(c.kpHeadWidth, { a: undefined, b: undefined })
        assert.strictEqual(c.rowHeight, 34)
    })

    it('NO11 per-key 物件只取自有屬性(鍵名為 constructor、toString、__proto__ 時不取原型鏈)', function() {
        //spec: 以宿主給之鍵名查表不得讀到原型鏈上之成員(與 w-aggrid-vue 之 haskey 含原型不同, 刻意)
        //spec: 正規化後之各表以自有屬性寫入, 鍵名為'__proto__'時不改原型(role-coder-for-vue-ui §5)
        let keys = ['constructor', 'toString', '__proto__', 'x']
        let { r, warns } = runSilent({ keys, rows: [], kpHead: {}, kpHeadSort: Object.create({ x: false }), kpCellFormat: {}, kpHeadWidth: {}, kpCellExtraWidth: Object.create({ x: 50 }), kpHeadSortingOrder: {} })
        assert.strictEqual(r.status, 'ok')
        assert.deepStrictEqual(warns, [])
        let c = r.cfg
        let maps = ['kpHead', 'kpHeadWidth', 'kpCellExtraWidth', 'kpHeadAlignH', 'kpHeadSort', 'kpHeadSortMethod', 'kpHeadHide', 'kpColStyle', 'kpCellFormat', 'kpCellAlignH', 'kpHeadSortingOrder']
        for (let m of maps) {
            assert.strictEqual(Object.getPrototypeOf(c[m]), Object.prototype, `${m} 原型`)
            assert.deepStrictEqual(Object.keys(c[m]), keys, `${m} 自有鍵`)
        }
        for (let k of keys) {
            assert.strictEqual(c.kpHead[k], k, k)
            assert.strictEqual(c.kpHeadSort[k], true, k)
            assert.strictEqual(c.kpHeadHide[k], false, k)
            assert.strictEqual(c.kpCellFormat[k], null, k)
            assert.strictEqual(c.kpColStyle[k], null, k)
            assert.strictEqual(c.kpHeadWidth[k], undefined, k)
            assert.strictEqual(c.kpCellExtraWidth[k], 0, `${k}(繼承之 x 不採用, 取 0)`)
            assert.strictEqual(c.kpHeadAlignH[k], 'center', k)
            assert.deepStrictEqual(c.kpHeadSortingOrder[k], ['asc', 'desc', null], k)
        }
        //以JSON建立之自有'__proto__'鍵可被採用
        let r2 = normalizeOpt({ keys: ['__proto__'], rows: [], kpHead: JSON.parse('{"__proto__":"P"}'), localeText: JSON.parse('{"__proto__":"L","noRowsToShow":"N"}') })
        assert.strictEqual(Object.getOwnPropertyDescriptor(r2.cfg.kpHead, '__proto__').value, 'P')
        assert.strictEqual(Object.getPrototypeOf(r2.cfg.localeText), Object.prototype)
        assert.deepStrictEqual(Object.keys(r2.cfg.localeText), ['__proto__', 'noRowsToShow'])
    })

    it('NO12 每鍵只讀一次(只取描述子, 不經 get); 讀取拋錯之鍵視為無效(V11), debug 時提示 reason 為 unreadable', function() {
        //getOptReader 規則 2: 每鍵只取一次描述子(Proxy 只觸發 getOwnPropertyDescriptor 陷阱)
        let counts = {}
        let gets = 0
        //含回呼之鍵: 回呼亦須取自快照, 不得再讀 opt
        let target = base({ rowHeight: 20, kpHead: { a: 'A' }, cellClick: () => {}, rowMouseLeave: () => {}, funLog: () => {}, logDetail: true })
        let p = new Proxy(target, {
            getOwnPropertyDescriptor(t, k) {
                if (typeof k === 'string') {
                    counts[k] = (counts[k] || 0) + 1
                }
                return Reflect.getOwnPropertyDescriptor(t, k)
            },
            get(t, k, rcv) {
                gets++
                return Reflect.get(t, k, rcv)
            },
        })
        let r = normalizeOpt(p)
        assert.strictEqual(r.status, 'ok')
        assert.strictEqual(r.cfg.rowHeight, 20)
        let over = Object.keys(counts).filter((k) => counts[k] > 1)
        assert.deepStrictEqual(over, [], JSON.stringify(counts))
        assert.ok(counts.keys === 1 && counts.rows === 1 && counts.rowHeight === 1 && counts.cellClick === 1 && counts.rowMouseLeave === 1 && counts.funLog === 1 && counts.logDetail === 1, JSON.stringify(counts))
        assert.strictEqual(gets, 0, '不經 get 陷阱')
        assert.strictEqual(r.cfg.cellClick, target.cellClick)
        assert.strictEqual(r.cfg.tableClickEnable, true)
        //診斷出口之快照取自同一次讀取
        assert.deepStrictEqual(r.diagOpt, { logDetail: true, funLog: target.funLog })
        //讀取拋錯: rowHeight 視為無效 → 預設並提示(reason 為 unreadable)
        let o = base()
        Object.defineProperty(o, 'rowHeight', {
            enumerable: true,
            get() {
                throw new Error(CANARY)
            },
        })
        let { r: r2, logs } = runDebug(o)
        assert.strictEqual(r2.status, 'ok')
        assert.strictEqual(r2.cfg.rowHeight, 34)
        assert.deepStrictEqual(logs, [[`${P} invalid opt.rowHeight: must be a positive number, using default 34`, { fn: 'w-smptable-vue', reason: 'unreadable', key: 'rowHeight' }]])
        assert.ok(!JSON.stringify(logs).includes(CANARY))
    })

    it('NO13 不改動 opt', function() {
        let o = base({ kpHead: { a: 'A' }, kpHeadSortingOrder: { a: ['desc'] }, sortInit: { key: 'a', order: 'asc' } })
        let snap = JSON.stringify(o)
        normalizeOpt(o)
        assert.strictEqual(JSON.stringify(o), snap)
        //sortingOrder 為副本
        let r = normalizeOpt(o)
        r.cfg.kpHeadSortingOrder.a.push('asc')
        assert.deepStrictEqual(o.kpHeadSortingOrder.a, ['desc'])
    })

    it('NO14 opt 須為一般物件且只讀自有屬性(V4): 類別實例無效; 繼承之鍵(含 debug、funLog、logDetail)視為未給; 原型為 null 者有效', function() {
        //類別實例(自有 keys、rows 亦然)
        class C {
            constructor() {
                this.keys = ['a']
                this.rows = []
            }
        }
        assert.strictEqual(normalizeOpt(new C()).status, 'invalid')
        //keys、rows 只在原型上: 非一般物件
        assert.strictEqual(normalizeOpt(Object.create({ keys: ['a'], rows: [] })).status, 'invalid')
        //Object.prototype 被加上同名之鍵(原型污染)時, 一般物件之 opt 不採用繼承之值且不提示
        let inherited = () => {}
        let calls = 0
        let polluted = { rowHeight: 50, rowBuffer: 'CANARY', sortInit: { key: 'a', order: 'desc' }, cellClick: inherited, debug: true, funLog: () => calls++, logDetail: true }
        let names = Object.keys(polluted)
        try {
            for (let k of names) {
                //刻意模擬原型污染, finally 內刪除並於其後驗證已還原
                // eslint-disable-next-line no-extend-native
                Object.defineProperty(Object.prototype, k, { value: polluted[k], configurable: true, writable: true })
            }
            let { r: r3, warns } = runSilent({ keys: ['a'], rows: [] })
            assert.strictEqual(r3.status, 'ok')
            assert.strictEqual(r3.cfg.rowHeight, 34)
            assert.strictEqual(r3.cfg.rowBuffer, 10)
            assert.strictEqual(r3.cfg.sortInit, null)
            assert.notStrictEqual(r3.cfg.cellClick, inherited, '繼承之回呼不採用')
            assert.strictEqual(r3.cfg.tableClickEnable, false)
            assert.deepStrictEqual(warns, [])
            assert.strictEqual(calls, 0, '繼承之 funLog 不被呼叫')
            assert.deepStrictEqual(r3.diagOpt, { logDetail: undefined, funLog: undefined }, '診斷出口不取繼承之 logDetail、funLog')
        }
        finally {
            for (let k of names) {
                delete Object.prototype[k]
            }
        }
        assert.ok(names.every((k) => !(k in {})), '已還原 Object.prototype')
        //原型為 null 之一般物件
        let r4 = normalizeOpt(Object.assign(Object.create(null), { keys: ['a'], rows: [{ a: 1 }], rowHeight: 20 }))
        assert.strictEqual(r4.status, 'ok')
        assert.strictEqual(r4.cfg.rowHeight, 20)
    })

    it('NO15 opt.debug 非恰為 true(未給、false、\'true\'、1)時不輸出(funLog 與 console.warn 皆 0 次)', function() {
        //spec: K3 opt.debug 須恰為 true 才提示, 非布林視為 false
        let bad = { keys: ['a'], rows: [], rowHeight: 0, rowBuffer: -1, sortChange: CANARY, kpHeadWidth: { a: 'x' }, defHeadAlignH: 'mid', localeText: CANARY }
        for (let d of [undefined, false, 'true', 1, null]) {
            getOptReader.resetWarned()
            let calls = 0
            let { r, warns } = withWarnSpy(() => normalizeOpt(Object.assign({}, bad, { debug: d, funLog: () => calls++ })))
            assert.strictEqual(r.status, 'ok', String(d))
            assert.strictEqual(r.cfg.rowHeight, 34)
            assert.deepStrictEqual(warns, [], String(d))
            assert.strictEqual(calls, 0, String(d))
        }
        //keys 無效亦同
        getOptReader.resetWarned()
        let { warns } = withWarnSpy(() => normalizeOpt({ keys: [], rows: [], debug: 'true' }))
        assert.deepStrictEqual(warns, [])
    })

    it('NO16 opt.debug 為 true: 每鍵每種無效恰一則; 同一行程再次套用同一無效值不再輸出; 未給 funLog 時經 console.warn', function() {
        //spec: K3 同一函數之同一鍵、同一原因每個行程只警告一次; 出口為 funLog, 否則 console.warn
        let bad = base({
            autoFitColumn: 'y',
            kpHead: { a: {} },
            defHeadMinWidth: 'x',
            defHeadMaxWidth: 'x',
            kpHeadWidth: { a: 'x' },
            kpCellExtraWidth: { a: -1 },
            defHeadAlignH: 'mid',
            kpHeadAlignH: { a: 1 },
            defHeadSort: 'y',
            kpHeadSort: 'x',
            defHeadSortMethod: 5,
            kpHeadSortMethod: 1,
            kpHeadHide: { a: 1 },
            kpRowStyle: { a: 1 },
            kpColStyle: { a: 1 },
            defCellAlignH: 1,
            kpCellAlignH: { b: 'x' },
            kpCellFormat: { b: 1 },
            cellClick: 1,
            rowClick: 1,
            cellDbClick: 1,
            rowDbClick: 1,
            cellMouseEnter: 1,
            cellMouseLeave: 1,
            rowMouseEnter: 1,
            rowMouseLeave: 1,
            language: '',
            localeText: { noRowsToShow: 1 },
            showOverlayWhenFilteredEmpty: 'y',
            rowHeight: 0,
            rowBuffer: -1,
            defHeadSortingOrder: ['x'],
            kpHeadSortingOrder: { a: ['x'] },
            sortInit: { key: 'zz', order: 'asc' },
            sortChange: 1,
        })
        let { msgs } = runDebug(bad)
        let exp = [
            `${P} invalid opt.autoFitColumn: must be a boolean, using default false`,
            `${P} invalid opt.kpHead[<key>]: must be a string or a number, ignored`,
            `${P} invalid opt.defHeadMinWidth: must be a valid number, using default null`,
            `${P} invalid opt.defHeadMaxWidth: must be a valid number, using default null`,
            `${P} invalid opt.kpHeadWidth[<key>]: must be a valid number, ignored`,
            `${P} invalid opt.kpCellExtraWidth[<key>]: must be a non-negative number, using default 0`,
            `${P} invalid opt.defHeadAlignH: must be one of 'left', 'center', 'right', using default 'center'`,
            `${P} invalid opt.kpHeadAlignH[<key>]: must be one of 'left', 'center', 'right', using default opt.defHeadAlignH`,
            `${P} invalid opt.defHeadSort: must be a boolean, using default true`,
            `${P} invalid opt.kpHeadSort: must be an object, using default {}`,
            `${P} invalid opt.defHeadSortMethod: must be a function or a non-empty string, using default null`,
            `${P} invalid opt.kpHeadSortMethod: must be an object, using default {}`,
            `${P} invalid opt.kpHeadHide[<key>]: must be a boolean, using default false`,
            `${P} invalid opt.kpRowStyle[<key>]: must be a function, ignored`,
            `${P} invalid opt.kpColStyle[<key>]: must be a function, ignored`,
            `${P} invalid opt.kpCellFormat[<key>]: must be a function, ignored`,
            `${P} invalid opt.defCellAlignH: must be one of 'left', 'center', 'right', using default 'center'`,
            `${P} invalid opt.kpCellAlignH[<key>]: must be one of 'left', 'center', 'right', using default opt.defCellAlignH`,
            ...['cellClick', 'rowClick', 'cellDbClick', 'rowDbClick', 'cellMouseEnter', 'cellMouseLeave', 'rowMouseEnter', 'rowMouseLeave'].map((k) => `${P} invalid opt.${k}: must be a function, using the default`),
            `${P} invalid opt.language: must be a non-empty string, using default 'en'`,
            `${P} invalid opt.localeText[<key>]: must be a string, using default text`,
            `${P} invalid opt.showOverlayWhenFilteredEmpty: must be a boolean, using default true`,
            `${P} invalid opt.rowHeight: must be a positive number, using default 34`,
            `${P} invalid opt.rowBuffer: must be a non-negative integer, using default 10`,
            `${P} invalid opt.defHeadSortingOrder: must be a non-empty array of 'asc', 'desc' or null, using default ['asc', 'desc', null]`,
            `${P} invalid opt.kpHeadSortingOrder[<key>]: must be a non-empty array of 'asc', 'desc' or null, using default opt.defHeadSortingOrder`,
            `${P} invalid opt.sortInit: must be an object with key in opt.keys and order 'asc' or 'desc', using default null`,
            `${P} invalid opt.sortChange: must be a function, using the default`,
        ]
        assert.deepStrictEqual(msgs, exp)
        //再套用同一無效值(不重設去重表): 不再輸出
        assert.deepStrictEqual(runDebug(bad, false).msgs, [])
        //同一 per-key 物件之多個無效項只一則(訊息之鍵為常數 <key>)
        assert.deepStrictEqual(runDebug(base({ kpHeadWidth: { a: 'x', b: 'y' } })).msgs, [`${P} invalid opt.kpHeadWidth[<key>]: must be a valid number, ignored`])
        //未給 funLog: 經 console.warn, 引數只有訊息
        getOptReader.resetWarned()
        let { warns } = withWarnSpy(() => normalizeOpt(base({ debug: true, rowHeight: 0 })))
        assert.deepStrictEqual(warns, [[`${P} invalid opt.rowHeight: must be a positive number, using default 34`]])
    })

    it('NO17 欄寬三鍵以有限數判定(§7.1): Infinity、\'0x10\'、\'1e400\' 取預設並提示', function() {
        for (let v of [Infinity, '0x10', '1e400', -Infinity, 'Infinity']) {
            let { r, msgs } = runDebug(base({ defHeadMinWidth: v, defHeadMaxWidth: v, kpHeadWidth: { a: v } }))
            assert.strictEqual(r.cfg.defHeadMinWidth, null, String(v))
            assert.strictEqual(r.cfg.defHeadMaxWidth, null, String(v))
            assert.strictEqual(r.cfg.kpHeadWidth.a, undefined, String(v))
            assert.deepStrictEqual(msgs, [
                `${P} invalid opt.defHeadMinWidth: must be a valid number, using default null`,
                `${P} invalid opt.defHeadMaxWidth: must be a valid number, using default null`,
                `${P} invalid opt.kpHeadWidth[<key>]: must be a valid number, ignored`,
            ], String(v))
        }
        //有效者: 數字與十進位數字字串, 取 Number 之值
        let r = normalizeOpt(base({ defHeadMinWidth: ' 50 ', defHeadMaxWidth: '1.5e2', kpHeadWidth: { a: 0, b: '-20' } })).cfg
        assert.deepStrictEqual([r.defHeadMinWidth, r.defHeadMaxWidth, r.kpHeadWidth.a, r.kpHeadWidth.b], [50, 150, 0, -20])
    })

    it('NO18 sortInit 只讀其自有屬性: 繼承之 key、order 不採用', function() {
        //spec: V4 只讀自有屬性(含 opt 內之物件)
        try {
            // eslint-disable-next-line no-extend-native
            Object.defineProperty(Object.prototype, 'key', { value: 'a', configurable: true, writable: true })
            let { r, msgs } = runDebug(base({ sortInit: { order: 'asc' } }))
            assert.strictEqual(r.cfg.sortInit, null)
            assert.deepStrictEqual(msgs, [`${P} invalid opt.sortInit: must be an object with key in opt.keys and order 'asc' or 'desc', using default null`])
        }
        finally {
            delete Object.prototype.key
        }
        assert.ok(!('key' in {}), '已還原 Object.prototype')
        //類別實例之 sortInit 無效
        class S {
            constructor() {
                this.key = 'a'
                this.order = 'asc'
            }
        }
        assert.strictEqual(normalizeOpt(base({ sortInit: new S() })).cfg.sortInit, null)
    })

    it('NO19 per-key 物件: 各鍵只讀一次, 不讀 keys 以外之鍵(含 debug); 類別實例之 per-key 物件全取預設; per-key 物件自有之 debug 不使其項目提示, 亦不讀其 funLog', function() {
        let counts = {}
        let map = new Proxy({ a: 'A', b: 'B' }, {
            getOwnPropertyDescriptor(t, k) {
                counts[k] = (counts[k] || 0) + 1
                return Reflect.getOwnPropertyDescriptor(t, k)
            },
        })
        let r = normalizeOpt(base({ kpHead: map }))
        assert.deepStrictEqual(r.cfg.kpHead, { a: 'A', b: 'B' })
        assert.deepStrictEqual(counts, { a: 1, b: 1 })
        //類別實例(B5 之刻意差異: 同 V4, 非一般物件之 per-key 物件全取預設)
        class M {
            constructor() {
                this.a = 'A'
            }
        }
        assert.deepStrictEqual(normalizeOpt(base({ kpHead: new M(), kpHeadHide: new M() })).cfg.kpHead, { a: 'a', b: 'b' })
        //per-key 物件自有 debug 為 true(欄位名恰為 debug): 其為欄位之設定而非診斷選項, 不讀不在 keys 內之 funLog; 提示只依 opt.debug
        let fl = 0
        let kp = { debug: true, x: {} }
        Object.defineProperty(kp, 'funLog', {
            enumerable: true,
            get() {
                fl++
                return () => {}
            },
        })
        let { warns } = runSilent({ keys: ['debug', 'x'], rows: [], kpHead: kp })
        assert.deepStrictEqual(warns, [])
        assert.strictEqual(fl, 0)
    })

    it('NO20 結果之 per-key 表以一般資料屬性寫入(可寫、可列舉、可設定, 鍵為 __proto__ 亦然); status 非 ok 時 cfg 為 null', function() {
        //spec: R10 結果物件以自有屬性寫入(與一般指派所得之屬性同: writable、enumerable、configurable 皆 true); JSDoc: status 非 'ok' 時 cfg 為 null
        let r = normalizeOpt({ keys: ['a', '__proto__'], rows: [], localeText: { noRowsToShow: 'N' } })
        assert.strictEqual(r.status, 'ok')
        let tables = ['kpHead', 'kpHeadWidth', 'kpCellExtraWidth', 'kpHeadAlignH', 'kpHeadSort', 'kpHeadSortMethod', 'kpHeadHide', 'kpColStyle', 'kpCellFormat', 'kpCellAlignH', 'kpHeadSortingOrder']
        for (let m of tables) {
            assert.strictEqual(Object.getPrototypeOf(r.cfg[m]), Object.prototype, `${m} 原型`)
            for (let k of ['a', '__proto__']) {
                let d = Object.getOwnPropertyDescriptor(r.cfg[m], k)
                assert.ok(d, `${m}.${k} 為自有屬性`)
                assert.deepStrictEqual([d.writable, d.enumerable, d.configurable], [true, true, true], `${m}.${k}`)
            }
        }
        let d = Object.getOwnPropertyDescriptor(r.cfg.localeText, 'noRowsToShow')
        assert.deepStrictEqual([d.value, d.writable, d.enumerable, d.configurable], ['N', true, true, true])
        //invalid 之各途徑(非一般物件、keys 無效、rows 無效): cfg 為 null
        for (let v of [[], { keys: [] }, { keys: ['a'] }, { keys: ['a'], rows: 'x' }]) {
            let q = normalizeOpt(v)
            assert.strictEqual(q.status, 'invalid', JSON.stringify(v))
            assert.strictEqual(q.cfg, null, JSON.stringify(v))
        }
    })

    it('NO21 per-key 物件列舉即拋錯(Proxy 之 ownKeys 拋錯): 視為無項目, 不拋錯; 各鍵取預設', function() {
        //spec: V11 讀取拋錯即無效(視為未給), 正規化不因使用端之物件而拋錯
        let bad = () => new Proxy({}, {
            ownKeys() {
                throw new Error(CANARY)
            },
        })
        let { r, msgs } = runDebug(base({ kpRowStyle: bad(), localeText: bad(), kpHeadSort: bad(), kpHeadSortMethod: bad() }))
        assert.strictEqual(r.status, 'ok')
        assert.deepStrictEqual(r.cfg.kpRowStyle, [])
        assert.deepStrictEqual(r.cfg.localeText, {})
        assert.deepStrictEqual(r.cfg.kpHeadSort, { a: true, b: true })
        assert.deepStrictEqual(r.cfg.kpHeadSortMethod, { a: null, b: null })
        assert.deepStrictEqual(msgs, [])
    })

    it('NO22 於入口依序預讀(快照): opt 依 OPT_KEYS 之序讀完才讀 debug; 各 per-key 物件只讀其項目, 不讀 debug、funLog', function() {
        //spec: normalizeOpt 之 OPT_KEYS「於入口依序預讀」與 getOptReader 規則 3(keys 之各鍵於呼叫時依序預讀, 順序為 keys、debug、funLog)、規則 27(內層物件不讀 debug、funLog)
        let log = []
        let spy = (name, t) => new Proxy(t, {
            getOwnPropertyDescriptor(o, k) {
                log.push(`${name}.${String(k)}`)
                return Reflect.getOwnPropertyDescriptor(o, k)
            },
        })
        let opt = spy('opt', {
            keys: ['a', 'b'],
            rows: [{ a: 1, b: 2 }],
            kpHead: spy('kpHead', { a: 'A', b: 'B' }),
            kpHeadWidth: spy('kpHeadWidth', { a: 'x', b: 90 }),
            kpCellExtraWidth: spy('kpCellExtraWidth', { a: 'x', b: 5 }),
            kpRowStyle: spy('kpRowStyle', { a: 1, b: () => ({}) }),
            localeText: spy('localeText', { noRowsToShow: 1, noRowsToShowFiltered: 'F' }),
            sortInit: spy('sortInit', { key: 'a', order: 'asc' }),
        })
        assert.strictEqual(normalizeOpt(opt).status, 'ok')
        let of = (name) => log.filter((s) => s.startsWith(`${name}.`)).map((s) => s.slice(name.length + 1))
        assert.deepStrictEqual(of('opt'), [
            'keys', 'rows',
            'kpHead', 'defHeadMinWidth', 'defHeadMaxWidth', 'kpHeadWidth', 'kpCellExtraWidth',
            'defHeadAlignH', 'kpHeadAlignH', 'defHeadSort', 'kpHeadSort', 'defHeadSortMethod', 'kpHeadSortMethod',
            'kpHeadHide', 'kpRowStyle', 'kpColStyle',
            'defCellAlignH', 'kpCellAlignH', 'kpCellFormat',
            'cellClick', 'rowClick', 'cellDbClick', 'rowDbClick', 'cellMouseEnter', 'cellMouseLeave', 'rowMouseEnter', 'rowMouseLeave',
            'autoFitColumn', 'language', 'localeText', 'showOverlayWhenFilteredEmpty',
            'rowHeight', 'rowBuffer', 'defHeadSortingOrder', 'kpHeadSortingOrder', 'sortInit', 'sortChange',
            'logDetail', 'funLog', 'debug',
        ])
        //以鍵列舉者(kpRowStyle、localeText)另因列舉而取得描述子, 故只比對讀到之鍵
        for (let [name, ks] of [
            ['kpHead', ['a', 'b']],
            ['kpHeadWidth', ['a', 'b']],
            ['kpCellExtraWidth', ['a', 'b']],
            ['kpRowStyle', ['a', 'b']],
            ['localeText', ['noRowsToShow', 'noRowsToShowFiltered']],
            ['sortInit', ['key', 'order']],
        ]) {
            assert.deepStrictEqual(Array.from(new Set(of(name))), ks, name)
        }
    })

    it('NO23 對齊之 per-key 值: 列舉之首項 \'left\' 有效(不落回 def*AlignH)', function() {
        //spec: kpHeadAlignH、kpCellAlignH 之值為 'left'、'center'、'right' 之一(README API 一覽)
        let { r, msgs } = runDebug(base({ defHeadAlignH: 'right', defCellAlignH: 'right', kpHeadAlignH: { a: 'left', b: 'center' }, kpCellAlignH: { a: 'left', b: 'center' } }))
        assert.deepStrictEqual(r.cfg.kpHeadAlignH, { a: 'left', b: 'center' })
        assert.deepStrictEqual(r.cfg.kpCellAlignH, { a: 'left', b: 'center' })
        assert.deepStrictEqual(msgs, [])
    })

    it('NO24 defHeadSortMethod、kpHeadSortMethod: 函數與非空字串照用; 其他取預設', function() {
        //spec: defHeadSortMethod 為函數或字串('auto' 為自動轉型), 其他值為 null(README API 一覽)
        let f = () => 0
        let g = () => 0
        for (let v of [f, 'auto', 'x']) {
            let { r, msgs } = runDebug(base({ defHeadSortMethod: v, kpHeadSortMethod: { a: g } }))
            assert.strictEqual(r.cfg.defHeadSortMethod, v)
            assert.strictEqual(r.cfg.kpHeadSortMethod.a, g)
            assert.strictEqual(r.cfg.kpHeadSortMethod.b, v, 'b 未給, 取 defHeadSortMethod')
            assert.deepStrictEqual(msgs, [])
        }
        let { r, msgs } = runDebug(base({ defHeadSortMethod: 5 }))
        assert.strictEqual(r.cfg.defHeadSortMethod, null)
        assert.deepStrictEqual(msgs, [`${P} invalid opt.defHeadSortMethod: must be a function or a non-empty string, using default null`])
    })

    it('NO25 回傳之 warn 為同一讀取器之出口: debug 時提示元件之 height、filterall 各一次, 名稱不帶 opt., 再呼叫不重複; 未給 debug 不提示', function() {
        //spec: R10 元件之 height、filterall 之無效值沿用同一次讀取之 warn(同出口、同去重), 兩者為 prop 而非 opt 之鍵, 訊息寫為 height、filterall; K3 只在 opt.debug 為 true 時提示
        let { r, logs } = runDebug(base())
        assert.strictEqual(typeof r.warn, 'function')
        for (let i = 0; i < 2; i++) {
            r.warn('height', 'a non-negative number or a valid CSS height', '300')
            r.warn('filterall', 'a string or a number', '\'\'')
        }
        assert.deepStrictEqual(logs.map((a) => a[0]), [
            `${P} invalid height: must be a non-negative number or a valid CSS height, using default 300`,
            `${P} invalid filterall: must be a string or a number, using default ''`,
        ])
        assert.deepStrictEqual(logs.map((a) => a[1].key), ['height', 'filterall'])
        let s = runSilent(base())
        s.r.warn('height', 'a non-negative number or a valid CSS height', '300')
        assert.deepStrictEqual(s.warns, [])
    })

    it('NO26 有效之值於 debug 時不提示且照用: 函數類(kpRowStyle、kpColStyle、kpCellFormat、回呼、sortChange)與各 per-key 之有效值', function() {
        //spec: K3 只有無效值才提示; 有效值原樣採用(README API 一覽)
        let fr = () => ({})
        let fc = () => ({})
        let ff = (v) => v
        let cb = () => {}
        let { r, msgs } = runDebug(base({
            kpHead: { a: 'A', b: 2 },
            kpHeadWidth: { a: 90, b: '80' },
            kpCellExtraWidth: { a: 0, b: '40.5' },
            kpHeadHide: { a: true, b: false },
            kpRowStyle: { a: fr },
            kpColStyle: { a: fc, b: fc },
            kpCellFormat: { a: ff, b: ff },
            cellClick: cb,
            rowMouseLeave: cb,
            localeText: { noRowsToShow: 'N' },
            kpHeadSortingOrder: { a: ['desc', null] },
            sortInit: { key: 'b', order: 'desc' },
            sortChange: cb,
        }))
        assert.deepStrictEqual(msgs, [])
        assert.strictEqual(r.cfg.kpRowStyle.length, 1)
        assert.deepStrictEqual(r.cfg.kpColStyle, { a: fc, b: fc })
        assert.deepStrictEqual(r.cfg.kpCellFormat, { a: ff, b: ff })
        assert.strictEqual(r.cfg.cellClick, cb)
        assert.strictEqual(r.cfg.rowMouseLeave, cb)
        assert.strictEqual(r.cfg.sortChange, cb)
        assert.deepStrictEqual(r.cfg.kpHeadWidth, { a: 90, b: 80 })
        assert.deepStrictEqual(r.cfg.kpCellExtraWidth, { a: 0, b: 40.5 })
        assert.deepStrictEqual(r.cfg.kpHeadSortingOrder, { a: ['desc', null], b: ['asc', 'desc', null] })
        assert.deepStrictEqual(r.cfg.sortInit, { key: 'b', order: 'desc' })
    })

    it('NO27 rowHeight 為正數(界線: 0.5、1 有效; 0、負數無效); rowBuffer 為非負整數(界線: 0 有效; -1、1.5 無效)', function() {
        //spec: README API 一覽 rowHeight 正數、rowBuffer 非負整數(皆可為數字字串)
        for (let [v, exp] of [[0.5, 0.5], [1, 1], ['2', 2], [0, DEF_ROW_HEIGHT], [-1, DEF_ROW_HEIGHT]]) {
            assert.strictEqual(normalizeOpt(base({ rowHeight: v })).cfg.rowHeight, exp, `rowHeight=${v}`)
        }
        for (let [v, exp] of [[0, 0], [1, 1], ['3', 3], [-1, DEF_ROW_BUFFER], [1.5, DEF_ROW_BUFFER]]) {
            assert.strictEqual(normalizeOpt(base({ rowBuffer: v })).cfg.rowBuffer, exp, `rowBuffer=${v}`)
        }
    })

    it('NO28 sortInit 之 key 為 keys 之任一(含首項), order 為 asc 或 desc; debug 時有效者不提示', function() {
        //spec: README API 一覽 sortInit { key, order }, key 須在 opt.keys 內
        for (let s of [{ key: 'a', order: 'asc' }, { key: 'a', order: 'desc' }, { key: 'b', order: 'asc' }]) {
            let { r, msgs } = runDebug(base({ sortInit: s }))
            assert.deepStrictEqual(r.cfg.sortInit, s)
            assert.deepStrictEqual(msgs, [])
        }
        let { r, msgs } = runDebug(base({ sortInit: { key: 'a', order: 'up' } }))
        assert.strictEqual(r.cfg.sortInit, null)
        assert.strictEqual(msgs.length, 1)
    })

    it('NO33 sortInit 之 key 依文字比對 keys: 數字與其文字視為同一欄, 結果取 keys 內之值; 型別與文字皆同者優先; 文字不同或非字串數字者無效', function() {
        //spec: README sortInit: key 須在 opt.keys 內(依文字比對, 數字與其文字視為同一欄), 同各 per-key 設定
        let msg = `${P} invalid opt.sortInit: must be an object with key in opt.keys and order 'asc' or 'desc', using default null`
        for (let [keys, key, exp] of [
            [[1, 2], '1', 1], [[1, 2], '2', 2], [['1', '2'], 2, '2'], [[1, 2], 2, 2], [['a', ''], '', ''],
            [[1, '1'], '1', '1'], [['1', 1], 1, 1], //兩者皆在 keys 內: 取型別亦同者
            [[1, 2], '3', null], [[1, 2], '01', null], [['a', 'b'], 'A', null],
            [['a', 'null', 'true', 'x'], ['a'], null], [['a', 'true'], true, null], [['a', 'Symbol(a)'], Symbol('a'), null], [['a', 'undefined'], undefined, null],
        ]) {
            let { r, msgs } = runDebug({ keys, rows: [], sortInit: { key, order: 'desc' } })
            let label = `keys ${JSON.stringify(keys)}, key ${String(key)}`
            assert.deepStrictEqual(r.cfg.sortInit, exp === null ? null : { key: exp, order: 'desc' }, label)
            assert.deepStrictEqual(msgs, exp === null ? [msg] : [], label)
        }
    })

    it('NO34 欄位 key 為 debug、funLog 者同其他欄位: 各 per-key 選項之值照用(含值為 true、函數者), 該函數不被當成輸出函數呼叫', function() {
        //spec: R10 per-key 物件之鍵為欄位 key 等資料, 不是診斷選項; 提示只依 opt 自有之 debug、funLog
        let n = 0
        let f = () => {
            n++
            return {}
        }
        let kp = (a, b, c) => ({ debug: a, funLog: b, x: c })
        let { r, msgs } = runDebug({
            keys: ['debug', 'funLog', 'x'],
            rows: [],
            kpHead: kp('D', 'F', {}),
            kpHeadHide: kp(true, false, 'bad'),
            kpHeadSort: kp(true, false, null),
            kpHeadWidth: kp('90', 80, 'bad'),
            kpRowStyle: kp(f, f, 1),
            kpColStyle: kp(f, f, 1),
            kpCellFormat: kp(f, f, 1),
            localeText: { debug: 'd', funLog: 'l', noRowsToShow: 1 },
        })
        assert.deepStrictEqual(r.cfg.kpHead, { debug: 'D', funLog: 'F', x: 'x' })
        assert.deepStrictEqual(r.cfg.kpHeadHide, { debug: true, funLog: false, x: false })
        assert.deepStrictEqual(r.cfg.kpHeadSort, { debug: true, funLog: false, x: true })
        assert.deepStrictEqual(r.cfg.kpHeadWidth, { debug: 90, funLog: 80, x: undefined })
        assert.deepStrictEqual(r.cfg.kpRowStyle.map((o) => [o.key, o.fun === f]), [['debug', true], ['funLog', true]])
        assert.deepStrictEqual([r.cfg.kpColStyle, r.cfg.kpCellFormat], [{ debug: f, funLog: f, x: null }, { debug: f, funLog: f, x: null }])
        assert.deepStrictEqual(r.cfg.localeText, { debug: 'd', funLog: 'l' })
        assert.strictEqual(n, 0)
        assert.strictEqual(msgs.length, 7, '各無效項經 opt.funLog 提示一次')
    })

    it('NO29 kpCellExtraWidth 為非負有限數(數字或十進位數字字串): 未給取 0; 有效者取 Number 之值; 無效者取 0 並於 debug 時提示一次(固定詞彙, 不含值)', function() {
        //spec: JSDoc opt.kpCellExtraWidth —— 各 key 之值須為非負有限數(可為十進位數字字串), 預設 0, 無效時用 0
        //未給(opt 無此鍵、per-key 物件無此 key)
        for (let o of [base(), base({ kpCellExtraWidth: {} }), base({ kpCellExtraWidth: { zz: 5 } })]) {
            let { r, msgs } = runDebug(o)
            assert.deepStrictEqual(r.cfg.kpCellExtraWidth, { a: 0, b: 0 })
            assert.deepStrictEqual(msgs, [])
        }
        //有效值(含界線 0、極小正數、小數、前後空白、科學記號、整數字串)
        let okCases = [[0, 0], ['0', 0], [5, 5], ['12', 12], [0.5, 0.5], ['.5', 0.5], [' 7 ', 7], ['1e2', 100], [Number.MIN_VALUE, Number.MIN_VALUE], [1e300, 1e300], [-0, 0], ['-0', 0]]
        for (let [v, exp] of okCases) {
            let { r, msgs } = runDebug(base({ kpCellExtraWidth: { a: v, b: 3 } }))
            assert.strictEqual(r.cfg.kpCellExtraWidth.a + 0, exp, `a=${String(v)}`) //+0: 使 -0 與 0 同值
            assert.ok(Number.isFinite(r.cfg.kpCellExtraWidth.a) && r.cfg.kpCellExtraWidth.a >= 0)
            assert.strictEqual(r.cfg.kpCellExtraWidth.b, 3)
            assert.deepStrictEqual(msgs, [], `a=${String(v)} 有效者不提示`)
        }
        //無效值: 取 0, 提示恰一則(訊息之鍵為常數 <key>, 不含值)
        let badCases = [-1, -0.001, '-5', 'abc', '', ' ', '0x10', '0b1', '1e400', Infinity, -Infinity, NaN, 'Infinity', 'NaN', true, false, [], [5], {}, () => 5, Symbol('s'), 10n, CANARY]
        for (let v of badCases) {
            let name = typeof v === 'symbol' ? 'symbol' : String(v)
            let { r, msgs } = runDebug(base({ kpCellExtraWidth: { a: v, b: 3 } }))
            assert.strictEqual(r.cfg.kpCellExtraWidth.a, 0, `a=${name} 取 0`)
            assert.strictEqual(r.cfg.kpCellExtraWidth.b, 3, '同表之有效鍵不受影響')
            assert.deepStrictEqual(msgs, [`${P} invalid opt.kpCellExtraWidth[<key>]: must be a non-negative number, using default 0`], `a=${name}`)
            assert.ok(!JSON.stringify(msgs).includes(CANARY), '提示不含值')
        }
        //null、undefined 視為未給(同其他 per-key 項之 getOptReader 慣例): 取 0, 不提示
        for (let v of [null, undefined]) {
            let { r, msgs } = runDebug(base({ kpCellExtraWidth: { a: v, b: 3 } }))
            assert.strictEqual(r.cfg.kpCellExtraWidth.a, 0, `a=${v}`)
            assert.deepStrictEqual(msgs, [], `a=${v} 視為未給`)
        }
        //表本身非一般物件: 全部取 0, 提示表本身一則(沿用 readMap 之描述)
        for (let v of [5, 'x', [1, 2], true, () => 1]) {
            let { r, msgs } = runDebug(base({ kpCellExtraWidth: v }))
            assert.deepStrictEqual(r.cfg.kpCellExtraWidth, { a: 0, b: 0 })
            assert.deepStrictEqual(msgs, [`${P} invalid opt.kpCellExtraWidth: must be an object, using default {}`])
        }
        //讀取即拋錯之 per-key 值(存取器): 視為無效取 0, 不拋錯
        let o = { keys: ['a', 'b'], rows: [], kpCellExtraWidth: { b: 2 } }
        Object.defineProperty(o.kpCellExtraWidth, 'a', {
            enumerable: true,
            get() {
                throw new Error(CANARY)
            },
        })
        let { r: r2, msgs: m2 } = runDebug(o)
        assert.deepStrictEqual(r2.cfg.kpCellExtraWidth, { a: 0, b: 2 })
        assert.ok(!JSON.stringify(m2).includes(CANARY))
        //無 debug 時一律靜默
        let { r: r3, warns } = runSilent(base({ kpCellExtraWidth: { a: -1, b: 'x' } }))
        assert.deepStrictEqual(r3.cfg.kpCellExtraWidth, { a: 0, b: 0 })
        assert.deepStrictEqual(warns, [])
    })

    it('NO30 opt.keys 為非空陣列且各項為字串或數字即收下: 空字串、重複者、數字鍵; 各 per-key 選項以其文字為鍵', function() {
        //spec: keys 須為非空陣列, 各項為字串(可為空字串)或數字; 重複者照收
        for (let keys of [[''], ['', 'a'], [0], [1, 'b', 1], ['a', 'a'], [NaN]]) {
            let { r, msgs } = runDebug({ keys, rows: [] })
            assert.strictEqual(r.status, 'ok', JSON.stringify(keys))
            assert.deepStrictEqual(r.cfg.keys, keys)
            assert.deepStrictEqual(Object.keys(r.cfg.kpHead).sort(), Array.from(new Set(keys.map(String))).sort())
            assert.deepStrictEqual(msgs, [])
        }
        let r = normalizeOpt({ keys: ['', 1], rows: [], kpHead: { '': 'E', '1': 'N' }, kpHeadHide: { 1: true }, kpCellAlignH: { '': 'left' }, sortInit: { key: '', order: 'asc' } })
        assert.deepStrictEqual(r.cfg.kpHead, { '': 'E', '1': 'N' })
        assert.deepStrictEqual(r.cfg.kpHeadHide, { '': false, '1': true })
        assert.deepStrictEqual(r.cfg.kpCellAlignH, { '': 'left', '1': 'center' })
        assert.deepStrictEqual(r.cfg.sortInit, { key: '', order: 'asc' })
    })

    it('NO31 kpHeadSortMethod、kpHeadSort 之各鍵: null、undefined 為未給(用 def* 之值, 不提示); 不合者用 def* 之值並提示一次, 不含值', function() {
        //spec: 各 key 之值為 undefined、null 者視為未給, 取預設; kpHeadSortMethod 之值須為函數或非空字串; kpHeadSort 以真值判斷
        let f = () => 0
        let msg = `${P} invalid opt.kpHeadSortMethod[<key>]: must be a function or a non-empty string, using default opt.defHeadSortMethod`
        for (let v of [null, undefined]) {
            let { r, msgs } = runDebug(base({ defHeadSortMethod: f, kpHeadSortMethod: { a: v, b: 'auto' }, defHeadSort: true, kpHeadSort: { a: v, b: false } }))
            assert.deepStrictEqual(r.cfg.kpHeadSortMethod, { a: f, b: 'auto' }, String(v))
            assert.deepStrictEqual(r.cfg.kpHeadSort, { a: true, b: false }, String(v))
            assert.deepStrictEqual(msgs, [])
            assert.deepStrictEqual(normalizeOpt(base({ defHeadSort: false, kpHeadSort: { a: v, b: true } })).cfg.kpHeadSort, { a: false, b: true })
        }
        for (let v of [5, 0, '', true, {}, [], NaN, Symbol(CANARY), { [CANARY]: 1 }]) {
            let { r, msgs } = runDebug(base({ defHeadSortMethod: f, kpHeadSortMethod: { a: v, b: 'auto' } }))
            assert.deepStrictEqual(r.cfg.kpHeadSortMethod, { a: f, b: 'auto' })
            assert.deepStrictEqual(msgs, [msg])
        }
        //kpHeadSort 以真值判斷
        for (let v of [0, '', NaN, false]) {
            assert.strictEqual(normalizeOpt(base({ kpHeadSort: { a: v } })).cfg.kpHeadSort.a, false)
        }
        for (let v of [1, 'x', {}, true]) {
            assert.strictEqual(normalizeOpt(base({ defHeadSort: false, kpHeadSort: { a: v } })).cfg.kpHeadSort.a, true)
        }
        //讀取即拋錯者為無效
        let bad = () => Object.defineProperty({}, 'a', {
            enumerable: true,
            get() {
                throw new Error(CANARY)
            },
        })
        let { r, msgs } = runDebug(base({ defHeadSortMethod: f, kpHeadSortMethod: bad(), kpHeadSort: bad() }))
        assert.deepStrictEqual([r.cfg.kpHeadSortMethod.a, r.cfg.kpHeadSort.a], [f, true])
        assert.deepStrictEqual(msgs, [`${P} invalid opt.kpHeadSort[<key>]: must be a boolean, using default opt.defHeadSort`, msg])
    })

    it('NO32 各 per-key 選項之值為 null、undefined 時皆視為未給: 取預設且不提示', function() {
        let maps = ['kpHead', 'kpHeadWidth', 'kpCellExtraWidth', 'kpHeadAlignH', 'kpHeadSort', 'kpHeadSortMethod', 'kpHeadHide', 'kpRowStyle', 'kpColStyle', 'kpCellFormat', 'kpCellAlignH', 'kpHeadSortingOrder', 'localeText']
        let e = normalizeOpt(base()).cfg
        for (let v of [null, undefined]) {
            let extra = {}
            for (let m of maps) {
                extra[m] = { a: v }
            }
            let { r, msgs } = runDebug(base(extra))
            assert.deepStrictEqual(msgs, [], String(v))
            for (let m of maps) {
                assert.deepStrictEqual(r.cfg[m], e[m], `${m} ${v}`)
            }
        }
    })

})

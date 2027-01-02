//表格元件共用之 5 個函數(cvCellText、getRowValue、pickRowsByKeys、autoComparator、filterRowsByAll)之接線守門測試(原始碼掃描, AST)
//spec: 規則帳本 R14: 5 個函數之擁有者為 w-component-vue(src/js/<名>.mjs, 以 default 匯出), 本套件以深層匯入取用, 不得另有本地實作; w-component-vue 列於 dependencies
//spec: 規則帳本 R14: 依欄位 key 取列值一律經 getRowValue, src 不匯入 lodash 之 get(兩者對內建成員名之結果不同, 混用即使畫面、排序、過濾與方法不一致)
//各函數之行為由 w-component-vue 之測試擁有; 經本套件公開行為驗到者見 unit-viewCore VC10/VC17、unit-sortCore SC4/SC5/SC15、e2e-empty EM2/EM4～EM7、e2e-recalc RC14、e2e-compat
import fs from 'fs'
import path from 'path'
import assert from 'assert'
import getDiag from 'wsemi/src/getDiag.mjs'
import { parseCode, parseFile, walkAll, findNameRefs, findCalls } from './tools/scanSrc.mjs'
import { loadComponent } from './tools/vueScript.mjs'


let DIR = path.resolve('src/components')
let NAMES = ['cvCellText', 'getRowValue', 'pickRowsByKeys', 'autoComparator', 'filterRowsByAll']
let SRC = (name) => `w-component-vue/src/js/${name}.mjs`


function listFiles() {
    return fs.readdirSync(DIR).filter((f) => /\.(mjs|vue)$/.test(f)).sort()
}


//importsOf, 各 ImportDeclaration 之 { source, kind, imported, local }(kind: default、named、namespace)
function importsOf(p) {
    let rs = []
    for (let n of p.ast.body) {
        if (n.type !== 'ImportDeclaration') {
            continue
        }
        for (let s of n.specifiers) {
            let kind = s.type === 'ImportDefaultSpecifier' ? 'default' : (s.type === 'ImportNamespaceSpecifier' ? 'namespace' : 'named')
            let imported = kind === 'named' ? (s.imported.name || s.imported.value) : null
            rs.push({ source: n.source.value, kind, imported, local: s.local.name })
        }
    }
    return rs
}


//localDefsOf, 以 NAMES 為名之本地定義: 函數宣告、變數宣告、類別宣告、物件之方法或屬性(值為函數)
function localDefsOf(p) {
    let rs = []
    walkAll(p, (n) => {
        if ((n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') && n.id && NAMES.includes(n.id.name)) {
            rs.push(`${n.type}:${n.id.name}`)
        }
        if (n.type === 'VariableDeclarator' && n.id.type === 'Identifier' && NAMES.includes(n.id.name)) {
            rs.push(`VariableDeclarator:${n.id.name}`)
        }
        if (n.type === 'Property' && !n.computed && n.key && n.key.type === 'Identifier' && NAMES.includes(n.key.name) && n.value && /Function/.test(n.value.type)) {
            rs.push(`Property:${n.key.name}`)
        }
        if (n.type === 'AssignmentExpression' && n.left.type === 'Identifier' && NAMES.includes(n.left.name)) {
            rs.push(`Assignment:${n.left.name}`)
        }
    })
    return rs.sort()
}


//lodashGetImportsOf, lodash 之 get 之匯入(自 lodash、lodash-es 主入口之具名匯入, 或其單一函數檔)
function lodashGetImportsOf(p) {
    return importsOf(p).filter((m) => /^lodash(-es)?\/get(\.js)?$/.test(m.source) || (/^lodash(-es)?$/.test(m.source) && (m.kind !== 'named' || m.imported === 'get')))
}


//sharedImportsOf, 5 個函數之匯入(依函數名之 local 或 imported 判定)
function sharedImportsOf(p) {
    return importsOf(p).filter((m) => NAMES.includes(m.local) || NAMES.includes(m.imported) || /w-component-vue/.test(m.source))
}


describe('unit-sharedFuncs', function() {

    it('SF0 掃描器自測: 本地定義之各寫法與錯誤之匯入形式皆抓得到', function() {
        //已知正例: 函數宣告、變數(箭頭函數)、類別、物件方法、重新指定; 匯入: 具名匯入、自本地檔匯入、命名空間匯入
        let defs = (code, fp = 'x.mjs') => localDefsOf(parseCode(code, fp))
        assert.deepStrictEqual(defs('function cvCellText(v) { return v }'), ['FunctionDeclaration:cvCellText'])
        assert.deepStrictEqual(defs('let pickRowsByKeys = (r) => r'), ['VariableDeclarator:pickRowsByKeys'])
        assert.deepStrictEqual(defs('class autoComparator {}'), ['ClassDeclaration:autoComparator'])
        assert.deepStrictEqual(defs('let o = { filterRowsByAll(r) { return r } }'), ['Property:filterRowsByAll'])
        assert.deepStrictEqual(defs('let o = { filterRowsByAll: function(r) { return r } }'), ['Property:filterRowsByAll'])
        assert.deepStrictEqual(defs('import cvCellText from \'a\'\ncvCellText = null'), ['Assignment:cvCellText'])
        assert.deepStrictEqual(defs('<script>\nexport default { methods: { pickRowsByKeys() {} } }\n</script>\n', 'x.vue'), ['Property:pickRowsByKeys'])
        //負例: 呼叫、屬性鍵非函數、字串與註解不誤抓
        assert.deepStrictEqual(defs('cvCellText(1)\nlet o = { cvCellText: 1 }\n// function autoComparator() {}\nlet s = \'function filterRowsByAll() {}\''), [])
        //匯入之形式
        let imp = (code) => sharedImportsOf(parseCode(code, 'y.mjs'))
        assert.deepStrictEqual(imp('import { cvCellText } from \'w-component-vue\''), [{ source: 'w-component-vue', kind: 'named', imported: 'cvCellText', local: 'cvCellText' }])
        assert.deepStrictEqual(imp('import cvCellText from \'./viewCore.mjs\''), [{ source: './viewCore.mjs', kind: 'default', imported: null, local: 'cvCellText' }])
        assert.deepStrictEqual(imp('import * as wc from \'w-component-vue\''), [{ source: 'w-component-vue', kind: 'namespace', imported: null, local: 'wc' }])
        //lodash 之 get: 單一函數檔、具名、整包; 其他函數不誤抓
        let lg = (code) => lodashGetImportsOf(parseCode(code, 'z.mjs')).length
        for (let s of ['import get from \'lodash-es/get.js\'', 'import g from \'lodash/get\'', 'import { get } from \'lodash-es\'', 'import { get as g } from \'lodash\'', 'import _ from \'lodash\'', 'import * as _ from \'lodash-es\'']) {
            assert.strictEqual(lg(s), 1, s)
        }
        for (let s of ['import merge from \'lodash-es/merge.js\'', 'import { merge } from \'lodash-es\'', 'import get from \'./get.mjs\'']) {
            assert.strictEqual(lg(s), 0, s)
        }
    })

    it('SF1 5 個函數皆由 w-component-vue/src/js/<名>.mjs 以 default 匯入, 站點全集: viewCore 2、sortCore 2、WSmptableVue.vue 3; src 不匯入 lodash 之 get', function() {
        //spec: R14 擁有者為 w-component-vue; 深層匯入其 src/js 之單一函數檔(不經主入口, 依 w-component-vue 之說明只打包用到者)
        let got = {}
        for (let f of listFiles()) {
            let p = parseFile(path.join(DIR, f))
            got[f] = sharedImportsOf(p)
            assert.deepStrictEqual(lodashGetImportsOf(p), [], `${f} 不匯入 lodash 之 get`)
        }
        let d = (name) => ({ source: SRC(name), kind: 'default', imported: null, local: name })
        assert.deepStrictEqual(got, {
            'WSmptableVue.vue': [d('filterRowsByAll'), d('getRowValue'), d('pickRowsByKeys')],
            'getLangText.mjs': [],
            'normalizeOpt.mjs': [],
            'sortCore.mjs': [d('autoComparator'), d('getRowValue')],
            'viewCore.mjs': [d('cvCellText'), d('getRowValue')],
        })
    })

    it('SF2 src 內無 5 個函數之本地實作; 本地模組不再匯出它們', function() {
        //spec: R14 不得另有本地實作(單一實作, 擁有者 w-component-vue)
        for (let f of listFiles()) {
            assert.deepStrictEqual(localDefsOf(parseFile(path.join(DIR, f))), [], f)
        }
        //匯出: 以 ExportNamedDeclaration 之 specifiers 判定
        for (let f of ['viewCore.mjs', 'sortCore.mjs']) {
            let p = parseFile(path.join(DIR, f))
            let ex = []
            for (let n of p.ast.body) {
                if (n.type === 'ExportNamedDeclaration') {
                    for (let s of n.specifiers) {
                        ex.push(s.exported.name)
                    }
                }
            }
            assert.ok(ex.length > 0, f)
            assert.deepStrictEqual(ex.filter((x) => NAMES.includes(x)), [], f)
        }
    })

    it('SF3 呼叫站點: cvCellText 於 getCellInfo 2 處; getRowValue 3 處(getCellInfo、sortRows、kpRowStyle); filterRowsByAll 1 處(過濾); pickRowsByKeys 2 處(getNowData、getDisplayData); autoComparator 由 getComparator 回傳 1 處', function() {
        //spec: 接線全集(role: 同一函數套到 N 個呼叫點須逐點列舉); 每點之公開行為另由 VC10、VC17、SC15、RC14、EM2/EM4～EM7、SC4/SC5 驗
        let pv = parseFile(path.join(DIR, 'WSmptableVue.vue'))
        let pvc = parseFile(path.join(DIR, 'viewCore.mjs'))
        let psc = parseFile(path.join(DIR, 'sortCore.mjs'))
        assert.strictEqual(findCalls(pvc, 'cvCellText').length, 2)
        assert.deepStrictEqual([pvc, psc, pv].map((p) => findCalls(p, 'getRowValue').length), [1, 1, 1])
        assert.strictEqual(findCalls(pv, 'filterRowsByAll').length, 1)
        let picks = findCalls(pv, 'pickRowsByKeys')
        assert.strictEqual(picks.length, 2)
        //所在之方法: getNowData、getDisplayData
        let owners = []
        walkAll(pv, (n) => {
            if (n.type === 'Property' && n.key && ['getNowData', 'getDisplayData'].includes(n.key.name)) {
                for (let c of picks) {
                    if (c.range[0] > n.range[0] && c.range[1] < n.range[1]) {
                        owners.push(n.key.name)
                    }
                }
            }
        })
        assert.deepStrictEqual(owners.sort(), ['getDisplayData', 'getNowData'])
        //autoComparator: import 1 + return 1, 無呼叫
        assert.deepStrictEqual(findNameRefs(psc, 'autoComparator').length, 2)
        assert.strictEqual(findCalls(psc, 'autoComparator').length, 0)
        let rets = []
        walkAll(psc, (n) => {
            if (n.type === 'ReturnStatement' && n.argument && n.argument.type === 'Identifier' && n.argument.name === 'autoComparator') {
                rets.push(n)
            }
        })
        assert.strictEqual(rets.length, 1)
    })

    it('SF4 package.json 之 dependencies 列 w-component-vue(^ 範圍), 已安裝版具 5 個 src/js 檔且皆為 default 匯出之函數', async function() {
        //spec: 「使 w-smptable-vue 須依賴 w-component-vue」(使用者 2026-12-16 裁示); 5 個函數檔以 default 匯出
        let pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'))
        assert.ok(/^\^\d+\.\d+\.\d+$/.test(pkg.dependencies['w-component-vue']), pkg.dependencies['w-component-vue'])
        assert.strictEqual(pkg.devDependencies['w-component-vue'], undefined)
        let inst = JSON.parse(fs.readFileSync(path.resolve('node_modules/w-component-vue/package.json'), 'utf8')).version
        let [M, m, pt] = pkg.dependencies['w-component-vue'].slice(1).split('.').map(Number)
        let [iM, im, ipt] = inst.split('.').map(Number)
        assert.ok(iM === M && (im > m || (im === m && ipt >= pt)), `已安裝 ${inst} 不滿足 ${pkg.dependencies['w-component-vue']}`)
        for (let name of NAMES) {
            let mod = await import(SRC(name))
            assert.strictEqual(typeof mod.default, 'function', name)
            assert.strictEqual(mod.default.name, name, name)
        }
    })

    it('SF5 filterRows 交給 filterRowsByAll 之列、文字、欄位、取文字函數與拋錯之處置', async function() {
        //spec(README): 「filterall 逐欄比對 opt.keys 各欄(含隱藏之欄)之顯示文字」「opt.keys 以外之鍵不比對」「有 opt.kpCellFormat 之欄以其結果比對」
        //spec(README): 過濾時讀取某欄之值即拋錯者, 該列之該欄視為空文字, 其餘欄與其他列照常比對, 提示一次並載明欄位
        let { methods } = await loadComponent()
        let logs = []
        let genVo = (filterall) => {
            let { getCellText, logErrOnce, filterRows } = methods
            let thr = { a: 'foo3' }
            Object.defineProperty(thr, 'b', {
                enumerable: true,
                get: () => {
                    throw new RangeError('CANARY')
                },
            })
            let rows = [{ a: 'foo1', b: 1 }, { a: 'x2', b: 2, c: 'foo' }, thr, { a: 'x4', b: 4 }]
            let cfg = { rows, keys: ['b', 'a'], kpCellFormat: { b: (v) => `No.${v}` } }
            let diag = getDiag({ funLog: (...args) => logs.push(args) }, { safeKeys: ['colKey'] })
            return { filterall, getCellText, logErrOnce, filterRows, $_st: { cfg, logged: {}, diag } }
        }
        let inds = (filterall) => {
            let vo = genVo(filterall)
            let rs = vo.filterRows()
            return rs.map((r) => vo.$_st.cfg.rows.indexOf(r))
        }

        //未過濾: 全部列, 不讀取欄位值故無提示
        assert.deepStrictEqual(inds(''), [0, 1, 2, 3])
        assert.strictEqual(logs.length, 0)

        //第 2 列之 foo 只在 keys 以外之 c 欄; 第 3 列之 b 欄拋錯而 a 欄命中
        assert.deepStrictEqual(inds('foo'), [0, 2])
        assert.strictEqual(logs.length, 1)
        assert.strictEqual(logs[0][0], '[w-smptable-vue] reading the column named in colKey threw when filtering, it is treated as empty')
        assert.deepStrictEqual(logs[0][1], { colKey: 'b', errType: 'RangeError' })

        //以格式化後之文字比對
        assert.deepStrictEqual(inds('No.4'), [3])
    })

    it('SF6 getRowStyle: 各 key 之 kpRowStyle 函數收該列該 key 之值, 結果依序合併; 任一函數拋錯時該列不套任何 key 之樣式, 提示載明欄位而不含錯誤文字; 可點擊之游標與列高不受影響', async function() {
        //spec(README): opt.kpRowStyle「多個 key 之結果依序合併；任一函數拋錯時該列不套用任何 key 之樣式，其餘各列照常套用，並於 console 提示一次(不含錯誤文字)」
        let { methods } = await loadComponent()
        let logs = []
        let { logErrOnce, getRowStyle } = methods
        let genVo = (cfg) => ({ rowHeight: 34, logErrOnce, $_st: { cfg, logged: {}, diag: getDiag({ funLog: (...args) => logs.push(args) }, { safeKeys: ['colKey'] }) } })
        let thr = (v) => {
            if (v === 'bad') {
                throw new RangeError('CANARY')
            }
        }
        let kpRowStyle = [
            { key: 'a', fun: (v) => thr(v) ?? { color: `c-${v}`, width: 'a' } },
            { key: 'b', fun: (v) => thr(v) ?? { background: `b-${v}`, width: 'b', height: '99px' } },
            { key: 'c', fun: () => 'color: red' },
        ]
        let plain = { cursor: 'pointer', height: '34px' }
        let vo = genVo({ tableClickEnable: true, kpRowStyle })
        let style = (r, v = vo) => getRowStyle.call(v, r)

        //依序合併, 後者覆蓋前者; 回傳非物件者略過; 列高恆為元件所定
        assert.deepStrictEqual(style({ a: 1, b: 2 }), { ...plain, color: 'c-1', width: 'b', background: 'b-2' })
        assert.strictEqual(logs.length, 0)

        //拋錯者在後、在前: 該列皆不套用任何 key 之樣式
        assert.deepStrictEqual(style({ a: 1, b: 'bad' }), plain)
        assert.deepStrictEqual(style({ a: 'bad', b: 2 }), plain)
        assert.deepStrictEqual(style({ a: 3, b: 4 }), { ...plain, color: 'c-3', width: 'b', background: 'b-4' }, '其餘各列照常')
        assert.strictEqual(logs.length, 1, '提示一次')
        assert.strictEqual(logs[0][0], '[w-smptable-vue] opt.kpRowStyle function threw, no style is applied to the row')
        assert.deepStrictEqual(logs[0][1], { colKey: 'b', errType: 'RangeError' })
        assert.strictEqual(logs[0][2].message, 'CANARY', '原錯誤由 funLog 取得')

        //不可點擊者沒有游標; 共用之樣式物件不被改寫; 尚無設定者只有列高
        assert.deepStrictEqual(style({ a: 1, b: 'bad' }, genVo({ tableClickEnable: false, kpRowStyle })), { height: '34px' })
        assert.deepStrictEqual(style({}, genVo({ tableClickEnable: true, kpRowStyle: [] })), plain)
        assert.deepStrictEqual(style({}, genVo(null)), { height: '34px' })
    })

})

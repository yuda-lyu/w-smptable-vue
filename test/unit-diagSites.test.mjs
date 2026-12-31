//診斷輸出站點之守門測試(原始碼掃描, AST)
//spec: 跨套件規格〈診斷輸出與遮罩〉D1(一切 console 輸出經單一出口 getDiag)、D2(預設不輸出使用端之值); 〈輸入參數之檢測機制〉V19(提示為固定詞彙)、V20(不回顯值)
import fs from 'fs'
import path from 'path'
import assert from 'assert'
import { parseCode, parseFile, findNameRefs, findCalls, evalLabel } from './tools/scanSrc.mjs'
import { getUmd } from './tools/srcDist.mjs'


let DIR = path.resolve('src/components')
let CONSTS = { PRE: '[w-smptable-vue]', DEF_ROW_HEIGHT: 34, DEF_ROW_BUFFER: 10 }


function listFiles() {
    return fs.readdirSync(DIR).filter((f) => /\.(mjs|vue)$/.test(f)).sort()
}


//findNodes, 走訪 AST 收集符合條件之節點(依位置排序)
function findNodes(root, pred) {
    let rs = []
    let stack = [root]
    let seen = new Set()
    while (stack.length > 0) {
        let n = stack.pop()
        if (!n || typeof n !== 'object' || seen.has(n)) {
            continue
        }
        seen.add(n)
        if (typeof n.type === 'string' && pred(n)) {
            rs.push(n)
        }
        for (let k of Object.keys(n)) {
            if (k === 'parent' || k === 'loc' || k === 'range' || k === 'tokens' || k === 'comments') {
                continue
            }
            let v = n[k]
            if (Array.isArray(v)) {
                v.forEach((x) => stack.push(x))
            }
            else if (v && typeof v === 'object') {
                stack.push(v)
            }
        }
    }
    return rs.sort((a, b) => a.range[0] - b.range[0])
}


//srcOf, 引數節點之簡述: 識別字名、a.b、字面值或節點型別
function srcOf(n) {
    if (n.type === 'Identifier') {
        return n.name
    }
    if (n.type === 'MemberExpression' && !n.computed && n.object.type === 'Identifier') {
        return `${n.object.name}.${n.property.name}`
    }
    if (n.type === 'Literal') {
        return n.value
    }
    return n.type
}


//constsOf, 模組頂層宣告(let、const)之字面值(字串、數字); 呼叫端另斷言其名稱在模組內未被重新指定
function constsOf(p) {
    let r = {}
    for (let n of p.ast.body) {
        if (n.type === 'VariableDeclaration') {
            for (let d of n.declarations) {
                if (d.id.type === 'Identifier' && d.init && d.init.type === 'Literal') {
                    r[d.id.name] = d.init.value
                }
            }
        }
    }
    //重新指定者不視為常數
    let reassigned = findNodes(p.ast, (n) => n.type === 'AssignmentExpression' && n.left.type === 'Identifier' && Object.prototype.hasOwnProperty.call(r, n.left.name))
    for (let n of reassigned) {
        delete r[n.left.name]
    }
    return r
}


describe('unit-diagSites', function() {

    it('DS0 掃描器自測: 各種盲點寫法皆抓得到, 註解、字串、屬性鍵不誤抓', function() {
        let cnt = (code, fp = 'x.mjs') => findNameRefs(parseCode(code, fp), 'console').length
        assert.strictEqual(cnt('console.log(1)'), 1)
        assert.strictEqual(cnt('console[\'log\'](1)'), 1)
        assert.strictEqual(cnt('const { log } = console'), 1)
        assert.strictEqual(cnt('let c = console\nc.log(1)'), 1)
        assert.strictEqual(cnt('window.console.log(1)'), 1)
        assert.strictEqual(cnt('globalThis[\'console\'].log(1)'), 1)
        assert.strictEqual(cnt('let o = ({ console })'), 1)
        assert.strictEqual(cnt('let o = { console: 1 }; o.consoleX = 2'), 0)
        assert.strictEqual(cnt('// console.log(1)\n/* console.log(2) */\nlet s = \'console.log\''), 0)
        //CRLF
        let p = parseCode('let a = 1\r\nconsole.log(a)\r\n', 'x.mjs')
        assert.deepStrictEqual(findNameRefs(p, 'console'), [2])
        //.vue: 模板內之表達式亦掃描; 多個 <script> 由 scriptCount 揭露
        assert.strictEqual(cnt('<template><div>{{ console.log(1) }}</div></template>\r\n<script>\r\nexport default {}\r\n</script>\r\n', 'x.vue'), 1)
        assert.strictEqual(parseCode('<script>let a = 1</script>\n<script>let b = 2</script>', 'y.vue').scriptCount, 2)
        //evalLabel: 只接受常數內嵌
        let lit = (code) => {
            let pp = parseCode(code, 'z.mjs')
            return evalLabel(findCalls(pp, 'f')[0].arguments[0], CONSTS)
        }
        //受測之原始碼字串本身含樣板字面值(非本檔之樣板)
        // eslint-disable-next-line no-template-curly-in-string
        assert.strictEqual(lit('f(`${PRE} a ${DEF_ROW_HEIGHT}`)'), '[w-smptable-vue] a 34')
        // eslint-disable-next-line no-template-curly-in-string
        assert.strictEqual(lit('f(`${PRE} a ${v}`)'), null)
        assert.strictEqual(lit('f(\'x\' + v)'), null)
    })

    it('DS1 掃描範圍: src/components 之 5 檔, .vue 只有 1 個 <script>', function() {
        let files = listFiles()
        assert.deepStrictEqual(files, ['WSmptableVue.vue', 'getLangText.mjs', 'normalizeOpt.mjs', 'sortCore.mjs', 'viewCore.mjs'])
        for (let f of files) {
            assert.strictEqual(parseFile(path.join(DIR, f)).scriptCount, 1, f)
        }
    })

    it('DS2 元件與模組碼無直接 console; getDiag 只在 applyNorm 內以本次讀取之快照(r.diagOpt)呼叫一次; opt 之提示只經 getOptReader(tag 為常數)', function() {
        //spec: D1 單一出口; K3 opt 之無效值之提示經 getOptReader 之出口(不另立去重表); 診斷出口以同一次讀取之快照建立(每次套用一次)
        let consoleRefs = {}
        let getDiagRefs = {}
        let readerRefs = {}
        for (let f of listFiles()) {
            let p = parseFile(path.join(DIR, f))
            consoleRefs[f] = findNameRefs(p, 'console').length
            getDiagRefs[f] = findNameRefs(p, 'getDiag').length
            readerRefs[f] = findNameRefs(p, 'getOptReader').length
        }
        assert.deepStrictEqual(consoleRefs, { 'WSmptableVue.vue': 0, 'getLangText.mjs': 0, 'normalizeOpt.mjs': 0, 'sortCore.mjs': 0, 'viewCore.mjs': 0 })
        //WSmptableVue.vue: import 1 + applyNorm 內之呼叫 1
        assert.deepStrictEqual(getDiagRefs, { 'WSmptableVue.vue': 2, 'getLangText.mjs': 0, 'normalizeOpt.mjs': 0, 'sortCore.mjs': 0, 'viewCore.mjs': 0 })
        //normalizeOpt.mjs: import 1 + 呼叫 5(opt 本身、readMap、kpRowStyle、localeText、sortInit)
        assert.deepStrictEqual(readerRefs, { 'WSmptableVue.vue': 0, 'getLangText.mjs': 0, 'normalizeOpt.mjs': 6, 'sortCore.mjs': 0, 'viewCore.mjs': 0 })
        let pv = parseFile(path.join(DIR, 'WSmptableVue.vue'))
        let calls = findCalls(pv, 'getDiag')
        assert.strictEqual(calls.length, 1)
        let fn = findNodes(pv.ast, (n) => n.type === 'Property' && n.key && n.key.name === 'applyNorm')
        assert.strictEqual(fn.length, 1, 'applyNorm')
        assert.ok(calls[0].range[0] > fn[0].range[0] && calls[0].range[1] < fn[0].range[1], 'getDiag 在 applyNorm 內')
        assert.deepStrictEqual(calls[0].arguments.map(srcOf), ['r.diagOpt', 'DIAG_CFG'])
        let pn = parseFile(path.join(DIR, 'normalizeOpt.mjs'))
        let readers = findCalls(pn, 'getOptReader')
        assert.strictEqual(readers.length, 5)
        assert.deepStrictEqual(readers.map((c) => srcOf(c.arguments[0])), ['TAG', 'TAG', 'TAG', 'TAG', 'TAG'])
        //第 3 引數: opt 本身給 names(元件 prop 於訊息中之名稱), 其餘 4 處為內層物件(nested 為 true, 不把欄位 key 為 debug、funLog 者當成診斷選項)
        let ropt = readers.map((c) => c.arguments[2].properties.map((p) => `${p.key.name}:${p.key.name === 'nested' ? srcOf(p.value) : ''}`).join())
        assert.deepStrictEqual(ropt, ['keys:,names:', 'keys:,nested:true', 'keys:,nested:true', 'keys:,nested:true', 'keys:,nested:true'])
        assert.strictEqual(constsOf(pn).TAG, 'w-smptable-vue')
    })

    it('DS3 提示皆為固定詞彙: normalizeOpt 之 rd、rd.warn 之鍵與描述只取常數; 元件之 logErrOnce 為字面字串(事件回呼者以 callFun 之固定名稱組成)、狀態訊息與 height、filterall 之描述為模組常數, diag 只轉交已檢之 label', async function() {
        //spec: V19 固定詞彙、V20 不回顯值(訊息只由程式常數組成)
        let pn = parseFile(path.join(DIR, 'normalizeOpt.mjs'))
        let cn = constsOf(pn)
        let isConst = (n) => n && ((n.type === 'Literal' && typeof n.value === 'string') || (n.type === 'Identifier' && typeof cn[n.name] === 'string'))
        let valOf = (n) => n.type === 'Literal' ? n.value : cn[n.name]
        //rd(key, def, check, desc, defDesc)、rd.num/rd.int(key, def, range, desc)、rd.enum(key, def, list)、rd.warn(key, desc, defDesc)
        let sites = findNodes(pn.ast, (n) => n.type === 'CallExpression' && (
            (n.callee.type === 'Identifier' && n.callee.name === 'rd') ||
            (n.callee.type === 'MemberExpression' && n.callee.object.name === 'rd' && ['warn', 'num', 'int', 'enum'].includes(n.callee.property.name))
        ))
        let byKind = {}
        let descs = []
        for (let c of sites) {
            let kind = c.callee.type === 'Identifier' ? 'rd' : c.callee.property.name
            byKind[kind] = (byKind[kind] || 0) + 1
            let a = c.arguments
            let k = a[0]
            //鍵: 字面字串, 或迴圈與 readMap 之常數鍵(mapKey 為 readMap 之參數, k 為 CALLBACK_KEYS 之項)
            assert.ok(isConst(k) || (k.type === 'Identifier' && ['mapKey', 'k'].includes(k.name)), `行 ${c.loc.start.line} 之鍵`)
            let iDesc = { rd: [3, 4], warn: [1, 2], num: [3], int: [3], enum: [] }[kind]
            for (let i of iDesc) {
                if (a[i] === undefined) {
                    continue
                }
                assert.ok(isConst(a[i]), `行 ${c.loc.start.line} 之第 ${i + 1} 引數須為常數`)
                descs.push(valOf(a[i]))
            }
            if (kind === 'warn') {
                let key = valOf(k)
                assert.ok(/^[A-Za-z]+(\[<key>\])?$/.test(key), `行 ${c.loc.start.line}: ${key}`)
            }
        }
        //各站點數釘住(rd 12: readMap、autoFitColumn、defHeadSort、defHeadSortMethod、kpRowStyle、回呼、language、localeText、showOverlay、defHeadSortingOrder、sortInit、sortChange; warn 15: keys、rows 與全部 13 種 per-key 項)
        assert.deepStrictEqual(byKind, { rd: 12, warn: 15, num: 3, int: 1, enum: 2 })
        let perKeys = sites.filter((c) => c.arguments[0].type === 'Literal' && c.arguments[0].value.endsWith('[<key>]')).map((c) => c.arguments[0].value.replace('[<key>]', '')).sort()
        assert.deepStrictEqual(perKeys, ['kpCellAlignH', 'kpCellExtraWidth', 'kpCellFormat', 'kpColStyle', 'kpHead', 'kpHeadAlignH', 'kpHeadHide', 'kpHeadSort', 'kpHeadSortMethod', 'kpHeadSortingOrder', 'kpHeadWidth', 'kpRowStyle', 'localeText'], '每種 per-key 選項之無效項皆有提示')
        //readMap 只以字面鍵呼叫; k 只走 CALLBACK_KEYS
        let rms = findCalls(pn, 'readMap')
        assert.ok(rms.length > 0 && rms.every((c) => c.arguments.length === 1 && isConst(c.arguments[0])), 'readMap 之鍵')
        let loops = findNodes(pn.ast, (n) => n.type === 'ForOfStatement' && n.left.declarations && n.left.declarations[0].id.name === 'k' && n.right.name === 'CALLBACK_KEYS')
        assert.strictEqual(loops.length, 1)
        //描述之詞彙: a/an/one of 開頭之種類描述, 或預設之描述
        for (let d of descs) {
            assert.ok(/^(a |an |one of )/.test(d) || /^(opt\.[A-Za-z]+|\{\}|null|true|false|0|text|'en'|'center'|\['asc', 'desc', null\])$/.test(d), d)
        }
        //元件
        let pv = parseFile(path.join(DIR, 'WSmptableVue.vue'))
        let cv = constsOf(pv)
        let labels = []
        let logs = findCalls(pv, 'logErrOnce')
        assert.strictEqual(logs.length, 10)
        let tpls = logs.filter((c) => c.arguments[0].type === 'TemplateLiteral')
        for (let c of logs.filter((c) => !tpls.includes(c))) {
            let a = c.arguments[0]
            assert.ok(a.type === 'Literal' && /^\[w-smptable-vue\] ((opt\.[A-Za-z]+ function|head-tooltip slot) threw|reading the column named in colKey threw when filtering|some values of the column can not be compared), .+$/.test(a.value), `logErrOnce 行 ${c.loc.start.line}`)
            labels.push(a.value)
        }
        //事件回呼: 唯一之樣板字串在 callFun, 其 name 於各呼叫處為字面字串, 或 enterHover、leaveHover 之 kind(只以 'cell'、'row' 呼叫)加固定字尾
        assert.strictEqual(tpls.length, 1)
        assert.strictEqual(evalLabel(tpls[0].arguments[0], { name: 'NAME' }), '[w-smptable-vue] opt.NAME function threw, the error is ignored')
        labels.push('function threw, the error is ignored')
        let names = []
        for (let c of findCalls(pv, 'callFun')) {
            let a = c.arguments[0]
            let vs = a.type === 'Literal' ? [a.value] : ['cell', 'row'].map((kind) => evalLabel(a, { kind }))
            names.push(...vs)
        }
        assert.deepStrictEqual(names.sort(), ['cellClick', 'cellDbClick', 'cellMouseEnter', 'cellMouseLeave', 'rowClick', 'rowDbClick', 'rowMouseEnter', 'rowMouseLeave', 'sortChange'], '全部事件回呼皆經 callFun, 各一處')
        let kinds = [...findCalls(pv, 'enterHover'), ...findCalls(pv, 'leaveHover')].map((c) => srcOf(c.arguments[0]))
        assert.ok(kinds.length > 0 && kinds.every((k) => ['cell', 'row', 'kind'].includes(k)), JSON.stringify(kinds))
        //事件回呼不得於 callFun 以外呼叫: 無 cfg.<回呼名>(...) 之直接呼叫
        for (let name of names) {
            assert.strictEqual(findCalls(pv, name).length, 0, `${name} 之直接呼叫`)
        }
        let hs = findCalls(pv, 'hintState')
        assert.deepStrictEqual(hs.map((c) => srcOf(c.arguments[0])), ['LABEL_TOTAL_H', 'LABEL_UNBOUNDED'])
        for (let c of hs) {
            let s = cv[c.arguments[0].name]
            assert.ok(/^\[w-smptable-vue\] [a-z ,]+$/.test(s), s)
            labels.push(s)
        }
        //hintOnce(label, safe): 固定詞彙之提示, label 為字面字串(無樣板字串、不含值), safe 只含鍵名(colKey)
        let hos = findCalls(pv, 'hintOnce')
        assert.strictEqual(hos.length, 1)
        for (let c of hos) {
            let a = c.arguments[0]
            assert.ok(a.type === 'Literal' && /^\[w-smptable-vue\] opt\.[A-Za-z]+ is not applied when measuring column width$/.test(a.value), `hintOnce 行 ${c.loc.start.line}`)
            labels.push(a.value)
            let safe = c.arguments[1]
            assert.strictEqual(safe.type, 'ObjectExpression')
            assert.deepStrictEqual(safe.properties.map((p) => p.key.name), ['colKey'], 'safe 只含 colKey')
        }
        //height、filterall: 經本次 opt 之 rd.warn, 鍵與描述為常數
        let ws = findCalls(pv, 'warnOpt').map((c) => c.arguments.map((n) => n.type === 'Literal' ? n.value : cv[n.name]))
        assert.deepStrictEqual(ws, [['height', 'a non-negative number or a valid CSS height', '300'], ['filterall', 'a string or a number', '\'\'']])
        descs.push(cv.DESC_HEIGHT, cv.DESC_FILTERALL)
        //diag(...) 之第一引數只能是 label 參數(logErrOnce、hintState、hintOnce 之參數)
        let diags = findCalls(pv, 'diag')
        assert.deepStrictEqual(diags.map((c) => srcOf(c.arguments[0])), ['label', 'label', 'label'])
        //打包: 每個 label 與描述皆出現在自現行 src 打包之 umd(e2e 所載入者)
        let umd = (await getUmd()).replace(/\\'/g, '\'')
        for (let s of new Set([...labels, ...descs])) {
            assert.ok(umd.includes(s.replace(CONSTS.PRE + ' ', '')), `umd 缺: ${s}`)
        }
    })

})

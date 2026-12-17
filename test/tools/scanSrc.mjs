//scanSrc, 原始碼掃描型守門測試之共用掃描器(AST)
//解析器: vue-eslint-parser(由自有套件 w-package-tools 之 dependencies 帶入, 依規範免宣告); .vue 解析 <script> 與 <template>(模板內之表達式亦掃描), .mjs 以同一解析器之 script 模式解析
//已知盲點與處置:
//  1. .vue 有多個 <script> 時解析器只取其一 → parseFile 回傳 scriptCount, 呼叫端須斷言為 1
//  2. 以字串拼接組出之屬性名(例如 console['co' + 'nsole'])無法靜態辨認; 本掃描器只認識別字、非計算之屬性名與字面字串之計算屬性
//  3. 無作用域分析: 區域變數同名者(例如自行宣告之 console)亦計入, 只會多報
import fs from 'fs'
import { createRequire } from 'module'

let require = createRequire(import.meta.url)
let vp = require('vue-eslint-parser')


let SKIP = new Set(['parent', 'loc', 'range', 'tokens', 'comments', 'errors', 'templateBody'])


/**
 * 解析原始碼
 *
 * @param {String} code 原始碼
 * @param {String} filePath 檔名(依副檔名決定 .vue 或 script)
 * @returns {Object} { ast, template, scriptCount }
 */
function parseCode(code, filePath) {
    let r = vp.parseForESLint(code, { filePath, sourceType: 'module', ecmaVersion: 2022 })
    let scriptCount = 0
    if (/\.vue$/i.test(filePath)) {
        let frag = r.services.getDocumentFragment()
        for (let c of frag ? frag.children : []) {
            if (c.type === 'VElement' && c.name === 'script') {
                scriptCount++
            }
        }
    }
    else {
        scriptCount = 1
    }
    return { ast: r.ast, template: r.ast.templateBody || null, scriptCount }
}


function parseFile(fp) {
    return parseCode(fs.readFileSync(fp, 'utf8'), fp)
}


//walk, 走訪全部節點(含模板)
function walk(root, cb) {
    let stack = [root]
    let seen = new Set()
    while (stack.length > 0) {
        let n = stack.pop()
        if (!n || typeof n !== 'object' || seen.has(n)) {
            continue
        }
        seen.add(n)
        if (typeof n.type === 'string') {
            cb(n)
        }
        for (let k of Object.keys(n)) {
            if (SKIP.has(k)) {
                continue
            }
            let v = n[k]
            if (Array.isArray(v)) {
                for (let x of v) {
                    stack.push(x)
                }
            }
            else if (v && typeof v === 'object') {
                stack.push(v)
            }
        }
    }
}


function walkAll(p, cb) {
    walk(p.ast, cb)
    if (p.template) {
        walk(p.template, cb)
    }
}


function propName(m) {
    //MemberExpression 之屬性名: 非計算之識別字, 或計算之字面字串
    if (!m.computed && m.property && m.property.type === 'Identifier') {
        return m.property.name
    }
    if (m.computed && m.property && m.property.type === 'Literal' && typeof m.property.value === 'string') {
        return m.property.value
    }
    return null
}


/**
 * 找出名稱之引用站點: 識別字(非屬性鍵)、成員屬性名(obj.name、obj['name'])
 *
 * @returns {Array} 各站點之行號
 */
function findNameRefs(p, name) {
    let lines = []
    let propKeys = new Set()
    walkAll(p, (n) => {
        if (n.type === 'MemberExpression') {
            if (!n.computed && n.property) {
                propKeys.add(n.property)
            }
            if (propName(n) === name) {
                lines.push(n.loc.start.line)
            }
        }
        if ((n.type === 'Property' || n.type === 'MethodDefinition') && !n.computed && n.key && n.key.type === 'Identifier') {
            //物件屬性鍵不算引用; 簡寫 { console } 之 key 與 value 為兩個節點, value 計入
            propKeys.add(n.key)
        }
    })
    walkAll(p, (n) => {
        if (n.type === 'Identifier' && n.name === name && !propKeys.has(n)) {
            lines.push(n.loc.start.line)
        }
    })
    return lines.sort((a, b) => a - b)
}


/**
 * 找出以指定名稱為被呼叫者之呼叫(callee 為識別字 name, 或成員屬性名 name)
 */
function findCalls(p, name) {
    let rs = []
    walkAll(p, (n) => {
        if (n.type !== 'CallExpression') {
            return
        }
        let c = n.callee
        if (c.type === 'Identifier' && c.name === name) {
            rs.push(n)
        }
        else if (c.type === 'MemberExpression' && propName(c) === name) {
            rs.push(n)
        }
    })
    return rs.sort((a, b) => a.loc.start.line - b.loc.start.line)
}


/**
 * 以常數表求字串節點之值: 字面字串, 或其內嵌表達式皆為常數表內識別字之樣板字串; 否則回 null
 */
function evalLabel(node, consts) {
    if (!node) {
        return null
    }
    if (node.type === 'Literal' && typeof node.value === 'string') {
        return node.value
    }
    if (node.type === 'TemplateLiteral') {
        let s = ''
        for (let i = 0; i < node.quasis.length; i++) {
            s += node.quasis[i].value.cooked
            if (i < node.expressions.length) {
                let e = node.expressions[i]
                if (e.type !== 'Identifier' || !Object.prototype.hasOwnProperty.call(consts, e.name)) {
                    return null
                }
                s += String(consts[e.name])
            }
        }
        return s
    }
    return null
}


export {
    parseCode,
    parseFile,
    walkAll,
    findNameRefs,
    findCalls,
    evalLabel
}

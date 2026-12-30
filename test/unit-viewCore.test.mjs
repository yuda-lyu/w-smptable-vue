//viewCore 之單元測試: 儲存格文字、可視範圍、欄寬
//期望值依 w-aggrid-vue 之 cvCellTextByParams 與本元件規格(README 之 API 一覽)逐條寫成
//cvCellText、getRowValue、filterRowsByAll、pickRowsByKeys 由 w-component-vue 提供(其行為由該套件之測試擁有); 本檔只驗 getCellInfo 之取值與轉換經其函數(VC10、VC17)
import assert from 'assert'
import cvCellText from 'w-component-vue/src/js/cvCellText.mjs'
import { HEAD_ICON_W, HEAD_ICON_GAP, CELL_PAD_X, CELL_SLACK, COL_W_FLOOR, getCellInfo, calcVisibleRange, calcColWidth, fitColWidths } from '../src/components/viewCore.mjs'
import * as viewCore from '../src/components/viewCore.mjs'


describe('unit-viewCore', function() {

    it('VC2 getCellInfo: 無格式化函數者 valueFormatted 為 undefined; 回傳 null/undefined 維持原值; 拋錯顯示原值並呼叫 onError', function() {
        //spec: kpCellFormat 之簽名 (value, key, row, params), params 恆為 null; 回傳 null 或 undefined 代表不格式化
        let row = { a: 12, b: 'x' }
        assert.deepStrictEqual(getCellInfo(row, 'a', null), { value: 12, valueFormatted: undefined, text: '12' })
        let args = null
        let r = getCellInfo(row, 'a', function(v, k, rw, p) {
            args = { argc: arguments.length, v, k, same: rw === row, p }
            return v + ' 次'
        })
        assert.deepStrictEqual(r, { value: 12, valueFormatted: '12 次', text: '12 次' })
        assert.deepStrictEqual(args, { argc: 4, v: 12, k: 'a', same: true, p: null })
        assert.deepStrictEqual(getCellInfo(row, 'a', () => null), { value: 12, valueFormatted: null, text: '12' })
        assert.deepStrictEqual(getCellInfo(row, 'a', () => undefined), { value: 12, valueFormatted: undefined, text: '12' })
        assert.deepStrictEqual(getCellInfo(row, 'a', () => 0), { value: 12, valueFormatted: 0, text: '0' })
        let errs = []
        let err = new Error('boom')
        let r2 = getCellInfo(row, 'b', () => {
            throw err
        }, (e) => errs.push(e))
        assert.deepStrictEqual(r2, { value: 'x', valueFormatted: undefined, text: 'x' })
        assert.deepStrictEqual(errs, [err])
        //onError 自身拋錯亦不中斷
        assert.doesNotThrow(() => getCellInfo(row, 'b', () => {
            throw err
        }, () => {
            throw new Error('y')
        }))
        //缺鍵
        assert.deepStrictEqual(getCellInfo(row, 'zz', null), { value: undefined, valueFormatted: undefined, text: '' })
    })

    it('VC4 calcVisibleRange: 表頭之下之可視列再加上下緩衝, 夾於 [0, n]', function() {
        //spec: 只繪製可視範圍之列(上下各多 rowBuffer 列)
        let base = { viewHeight: 400, headHeight: 33, rowHeight: 34, rowBuffer: 10, n: 5000 }
        //頂端: 可視 367px → ceil(367/34)=11 列, 再加下緩衝 10
        assert.deepStrictEqual(calcVisibleRange({ ...base, scrollTop: 0 }), { s: 0, e: 21 })
        //中段: floor(3000/34)=88 → s=78; ceil(3367/34)=100 → e=110
        assert.deepStrictEqual(calcVisibleRange({ ...base, scrollTop: 3000 }), { s: 78, e: 110 })
        //底端: 末列為 n
        let maxTop = 33 + 5000 * 34 - 400
        let rb = calcVisibleRange({ ...base, scrollTop: maxTop })
        assert.strictEqual(rb.e, 5000)
        assert.strictEqual(rb.s, Math.floor(maxTop / 34) - 10)
        //緩衝 0、恰在列界
        assert.deepStrictEqual(calcVisibleRange({ ...base, rowBuffer: 0, scrollTop: 340 }), { s: 10, e: 21 })
        //n 為 0、列高無效
        assert.deepStrictEqual(calcVisibleRange({ ...base, n: 0, scrollTop: 0 }), { s: 0, e: 0 })
        assert.deepStrictEqual(calcVisibleRange({ ...base, rowHeight: 0, scrollTop: 0 }), { s: 0, e: 0 })
        //容器高度不足表頭: 至少 1 列
        assert.deepStrictEqual(calcVisibleRange({ ...base, viewHeight: 20, rowBuffer: 0, scrollTop: 0 }), { s: 0, e: 1 })
        //scrollTop 超過總高: 夾於 n
        let r = calcVisibleRange({ ...base, scrollTop: 1e9 })
        assert.ok(r.s <= r.e && r.e === 5000 && r.s <= 5000)
        //負 scrollTop 視為 0
        assert.deepStrictEqual(calcVisibleRange({ ...base, scrollTop: -50 }), { s: 0, e: 21 })
    })

    it('VC5 calcVisibleRange: 任一 scrollTop 之可視列皆在繪製範圍內(逐 1px 掃描 3 種列高)', function() {
        //spec: 捲到任何位置皆顯示正確之列(不得有空白)
        let bad = []
        for (let rh of [17, 24, 34]) {
            let n = 300
            let headHeight = 33
            let viewHeight = 400
            let maxTop = headHeight + n * rh - viewHeight
            for (let top = 0; top <= maxTop; top++) {
                let { s, e } = calcVisibleRange({ scrollTop: top, viewHeight, headHeight, rowHeight: rh, rowBuffer: 0, n })
                //可視之列: 列 i 佔內容座標 [headHeight + i*rh, headHeight + (i+1)*rh), 可視區 [top + headHeight, top + viewHeight)
                let first = Math.max(0, Math.floor(top / rh))
                let last = Math.min(n - 1, Math.ceil((top + viewHeight - headHeight) / rh) - 1)
                if (!(s <= first && e - 1 >= last)) {
                    bad.push({ rh, top, s, e, first, last })
                }
            }
        }
        assert.deepStrictEqual(bad.slice(0, 5), [])
    })

    it('VC6 calcColWidth: 表頭文字(+排序圖示)與儲存格文字取大者進位加內距與餘裕; kpHeadWidth 優先; min、max 夾值; 下限 10', function() {
        //spec: 欄寬依全部列之顯示文字量測一次; kpHeadWidth 優先; defHeadMinWidth、defHeadMaxWidth 限制
        assert.strictEqual(HEAD_ICON_W, 16)
        assert.strictEqual(HEAD_ICON_GAP, 2)
        assert.strictEqual(CELL_PAD_X, 20)
        assert.strictEqual(CELL_SLACK, 2)
        assert.strictEqual(COL_W_FLOOR, 10)
        //可排序: 表頭 30.2 + 18 = 48.2 > 儲存格 40 → ceil 49 + 22 = 71
        assert.strictEqual(calcColWidth({ headTextW: 30.2, cellTextW: 40, sortable: true }), 71)
        //不可排序: 表頭 30.2 < 儲存格 40 → 40 + 22 = 62
        assert.strictEqual(calcColWidth({ headTextW: 30.2, cellTextW: 40, sortable: false }), 62)
        //儲存格文字較寬: 100.01 → 101 + 22
        assert.strictEqual(calcColWidth({ headTextW: 10, cellTextW: 100.01, sortable: true }), 123)
        //kpHeadWidth 數字與數字字串
        assert.strictEqual(calcColWidth({ headTextW: 10, cellTextW: 500, sortable: true, fixed: 80 }), 80)
        assert.strictEqual(calcColWidth({ headTextW: 10, cellTextW: 500, sortable: true, fixed: '90' }), 90)
        //kpHeadWidth 無效 → 量測
        assert.strictEqual(calcColWidth({ headTextW: 10, cellTextW: 50, sortable: false, fixed: 'abc' }), 72)
        //min、max
        assert.strictEqual(calcColWidth({ headTextW: 10, cellTextW: 20, sortable: false, min: 100 }), 100)
        assert.strictEqual(calcColWidth({ headTextW: 10, cellTextW: 500, sortable: false, max: 150 }), 150)
        assert.strictEqual(calcColWidth({ headTextW: 10, cellTextW: 500, sortable: false, fixed: 300, max: 150 }), 150)
        assert.strictEqual(calcColWidth({ headTextW: 10, cellTextW: 5, sortable: false, fixed: 40, min: 60 }), 60)
        //下限
        assert.strictEqual(calcColWidth({ headTextW: 0, cellTextW: 0, sortable: false, fixed: 0 }), 10)
        assert.strictEqual(calcColWidth({ headTextW: 0, cellTextW: 0, sortable: false, fixed: -5 }), 10)
        assert.strictEqual(calcColWidth({ headTextW: 0, cellTextW: 0, sortable: false, max: 3 }), 10)
    })

    it('VC7 fitColWidths: autoFit 且合計小於容器時依比例放寬至恰等於容器(整數, 餘數給末欄); 否則原樣', function() {
        //spec: autoFitColumn 不足容器寬依比例放寬填滿、不縮到內容以下
        let ws = [100, 50, 50]
        let r = fitColWidths(ws, 400, true)
        assert.deepStrictEqual(r, [200, 100, 100])
        assert.notStrictEqual(r, ws)
        let r2 = fitColWidths([64, 91, 64], 700.6, true)
        assert.strictEqual(r2.reduce((a, b) => a + b, 0), 700)
        assert.ok(r2.every((w, i) => Number.isInteger(w) && w >= [64, 91, 64][i]))
        //不放寬: autoFit 為 false、非 true 之真值、合計已超過或等於容器
        assert.deepStrictEqual(fitColWidths(ws, 400, false), ws)
        assert.deepStrictEqual(fitColWidths(ws, 400, 1), ws)
        assert.deepStrictEqual(fitColWidths(ws, 150, true), ws)
        assert.deepStrictEqual(fitColWidths(ws, 200, true), ws)
        assert.deepStrictEqual(fitColWidths([], 400, true), [])
    })

    it('VC15 fitColWidths 之欄寬含小數: 放寬者每欄不小於原寬、皆為整數、合計恰等於容器寬; 末欄無法吸收差額時維持原寬; 欄寬皆整數者為依比例捨去、餘數給末欄', function() {
        //spec: autoFitColumn 只放寬不縮窄; 取整後小於原寬者取原寬之無條件進位, 差額由末欄吸收, 末欄小於原寬時不放寬
        assert.deepStrictEqual(fitColWidths([100.6, 90.6, 120.6], 315, true), [101, 91, 123])
        assert.deepStrictEqual(fitColWidths([10.1, 10.1, 10.1, 10.1], 41, true), [10.1, 10.1, 10.1, 10.1])
        assert.deepStrictEqual(fitColWidths([10.5, 10], 21, true), [11, 10], '末欄恰等於原寬')
        assert.deepStrictEqual(fitColWidths([10.5, 10.25], 21, true), [10.5, 10.25], '末欄小於原寬')
        let seed = 11
        let rand = () => {
            seed = (seed * 1103515245 + 12345) % 2147483648
            return seed / 2147483648
        }
        let sum = (vs) => vs.reduce((a, b) => a + b, 0)
        let cnt = { fit: 0, keep: 0, int: 0 }
        for (let t = 0; t < 3000; t++) {
            let bInt = t % 3 === 0
            let ws = Array.from({ length: 1 + Math.floor(rand() * 12) }, () => {
                let w = 10 + rand() * 200
                return bInt ? Math.floor(w) : Math.round(w * 100) / 100
            })
            let cw = Math.floor(sum(ws) + rand() * (t % 2 === 0 ? 8 : 400)) + 1
            let r = fitColWidths(ws, cw, true)
            assert.ok(r.every((w, i) => w >= ws[i]), `每欄不縮 ${JSON.stringify([ws, cw, r])}`)
            if (sum(r) === cw && r.every((w) => Number.isInteger(w))) {
                cnt.fit++
            }
            else {
                assert.deepStrictEqual(r, ws, `未放寬者維持原寬 ${JSON.stringify([ws, cw, r])}`)
                cnt.keep++
            }
            if (bInt) {
                let e = ws.map((w) => Math.floor(w * (cw / sum(ws))))
                e[e.length - 1] += cw - sum(e)
                assert.deepStrictEqual(r, e, '欄寬皆整數')
                cnt.int++
            }
        }
        assert.ok(cnt.fit > 2000 && cnt.keep > 50 && cnt.int === 1000, JSON.stringify(cnt))
    })

    it('VC16 collapseSpace: 連續之空格、tab、換行摺為一個空格, 首尾者去除; 全形空格與不換行空格不動', function() {
        //spec: 欄寬量測之文字依顯示(white-space: nowrap)之空白規則
        let cases = [
            ['', ''], [' ', ''], ['a b', 'a b'], ['a  b', 'a b'], ['a\nb', 'a b'], ['a\r\nb', 'a b'], ['a\tb', 'a b'], ['a \n\t b', 'a b'],
            [' a ', 'a'], ['\n a\n', 'a'], ['  a  b  c  ', 'a b c'], ['a\u00A0\u00A0b', 'a\u00A0\u00A0b'], ['\u3000a\u3000', '\u3000a\u3000'],
        ]
        for (let [t, e] of cases) {
            assert.strictEqual(viewCore.collapseSpace(t), e, JSON.stringify(t))
        }
    })

    it('VC9 calcColWidth: fixed、min、max 須為有限數或十進位數字字串(isenum, §7.1); Infinity、\'0x10\'、\'1e400\' 視為未給', function() {
        //spec: 計算用之數值以 isenum 判定(跨套件規格 §7.1); 非有限者不得使欄寬成為 Infinity 或 16
        let base = { headTextW: 10, cellTextW: 50, sortable: false }
        let w0 = calcColWidth(base)
        assert.strictEqual(w0, 72)
        for (let k of ['fixed', 'min', 'max']) {
            for (let v of [Infinity, -Infinity, '0x10', '1e400', 'Infinity']) {
                assert.strictEqual(calcColWidth({ ...base, [k]: v }), w0, `${k}=${String(v)}`)
            }
        }
        //十進位數字字串照用
        assert.strictEqual(calcColWidth({ ...base, fixed: ' 90 ' }), 90)
        assert.strictEqual(calcColWidth({ ...base, max: '6e1' }), 60)
    })

    it('VC10 getCellInfo 之顯示字串經 w-component-vue 之 cvCellText 轉換(原值與格式化後之值皆然)', function() {
        //spec: 儲存格之顯示字串由 w-component-vue 之 cvCellText 轉換(與 w-aggrid-vue 重複之函數, 統一由 w-component-vue 提供); 本案不用替身, 以真實之 cvCellText 為準
        let circ = { a: 1 }
        circ.self = circ
        let vals = [null, undefined, '', 'a b', 0, 1.5, true, { a: 1 }, [1, 'x'], circ, function() {}, Symbol('s')]
        for (let v of vals) {
            let e = cvCellText(v)
            assert.strictEqual(getCellInfo({ k: v }, 'k', null).text, e, `原值 ${String(e)}`)
            assert.strictEqual(getCellInfo({ k: 'raw' }, 'k', () => v).text, (v === null || v === undefined) ? 'raw' : e, `格式化後 ${String(e)}`)
        }
        //與舊本地版同值之代表案(防 getCellInfo 改以 String() 等轉換)
        assert.strictEqual(getCellInfo({ k: { a: 1 } }, 'k', null).text, '{"a":1}')
        assert.strictEqual(getCellInfo({ k: circ }, 'k', null).text, '')
        assert.strictEqual(getCellInfo({ k: null }, 'k', null).text, '')
    })

    it('VC17 getCellInfo 之原值: key 為 Object.prototype 之成員名而列無該自有欄位者視為缺值, 格式化函數收到 undefined; 自有者照取', function() {
        //spec: 儲存格之取值同 getNowData、getDisplayData(皆經 w-component-vue 之 getRowValue): 內建成員名只認列之自有欄位, 不把內建成員當成資料
        for (let k of ['constructor', 'toString', 'hasOwnProperty', '__proto__']) {
            for (let row of [{ id: 1 }, JSON.parse('{"__proto_":1}'), [1, 2]]) {
                assert.deepStrictEqual(getCellInfo(row, k, null), { value: undefined, valueFormatted: undefined, text: '' }, k)
                let got = []
                let r = getCellInfo(row, k, (...args) => {
                    got.push(args)
                    return null
                })
                assert.deepStrictEqual(r, { value: undefined, valueFormatted: null, text: '' }, `${k} 有格式化函數`)
                assert.ok(got.length === 1 && got[0][0] === undefined && got[0][1] === k && got[0][2] === row, `${k} 函數之引數`)
            }
            //自有欄位(以 JSON.parse 建立, 使 '__proto__' 亦為自有鍵)
            let own = JSON.parse(`{"${k}":"v1"}`)
            assert.strictEqual(getCellInfo(own, k, null).text, 'v1', `${k} 自有`)
            assert.strictEqual(getCellInfo(own, k, (v) => `f${v}`).text, 'fv1', `${k} 自有且格式化`)
        }
        //其餘繼承之值照取: 由類別定義之 getter
        class Row {
            get full() {
                return 'g1'
            }
        }
        assert.strictEqual(getCellInfo(new Row(), 'full', null).text, 'g1')
        //列非物件: 缺值
        for (let row of [null, undefined, 5]) {
            assert.deepStrictEqual(getCellInfo(row, 'a', null), { value: undefined, valueFormatted: undefined, text: '' }, String(row))
        }
    })

    it('VC11 getFontSig: 簽章只隨 FONT_SIG_PROPS 之 computed 值而變(每一項皆使簽章改變; 其他屬性不使之改變); 表為 kebab-case、不重複, 涵蓋本機 Chromium 實測會改變文字寬度之屬性', function() {
        //spec: 欄寬量測依 kpColStyle 之字寬簽章分別快取: 改變文字寬度之 style 不得與無樣式共用快取(欄寬依之), 只改色者須共用(欄寬同未給); 簽章表之依據見 viewCore 之 FONT_SIG_PROPS 註解
        let props = viewCore.FONT_SIG_PROPS
        assert.ok(Array.isArray(props) && props.length > 0)
        assert.strictEqual(new Set(props).size, props.length, '不重複')
        for (let p of props) {
            assert.ok(/^-?[a-z]+(-[a-z]+)*$/.test(p), `kebab-case: ${p}`)
        }
        //fake computed style: 未給之屬性讀得空字串(同瀏覽器不支援之屬性)
        let mk = (o = {}) => ({ getPropertyValue: (p) => (p in o ? o[p] : '') })
        let sig0 = viewCore.getFontSig(mk())
        assert.strictEqual(typeof sig0, 'string')
        assert.strictEqual(viewCore.getFontSig(mk()), sig0, '同值同簽章')
        //每一項改變皆使簽章改變(含其餘各項不變)
        let seen = new Set([sig0])
        for (let p of props) {
            let s = viewCore.getFontSig(mk({ [p]: '9px' }))
            assert.notStrictEqual(s, sig0, `${p} 應使簽章改變`)
            assert.ok(!seen.has(s), `${p} 之簽章與他項不同`)
            seen.add(s)
        }
        //非字寬屬性不使簽章改變(文字色、底色、對齊、裝飾、盒模型、變形、游標)
        let paint = ['color', 'background-color', 'text-align', 'text-decoration', 'padding-left', 'padding', 'border-left-width', 'width', 'min-width', 'transform', 'scale', 'rotate', 'cursor', 'opacity', 'line-height', 'height', 'display', 'white-space', 'overflow']
        for (let p of paint) {
            assert.strictEqual(viewCore.getFontSig(mk({ [p]: 'red' })), sig0, `${p} 不使簽章改變`)
        }
        //兩項值互換不同簽章(位置有別)
        let a = viewCore.getFontSig(mk({ 'font-size': '10px', 'letter-spacing': '2px' }))
        let b = viewCore.getFontSig(mk({ 'font-size': '2px', 'letter-spacing': '10px' }))
        assert.notStrictEqual(a, b)
        //相鄰兩項之值含逗號者不得因串接而相撞: font-family 'A,B' + font-size 'C' 與 font-family 'A' + font-size 'B,C' 為不同簽章(font-family 之值本身即常含逗號)
        let c1 = viewCore.getFontSig(mk({ 'font-family': 'A,B', 'font-size': 'C' }))
        let c2 = viewCore.getFontSig(mk({ 'font-family': 'A', 'font-size': 'B,C' }))
        assert.notStrictEqual(c1, c2, '值內含逗號不使相鄰兩項相撞')
        //涵蓋本機 Chromium 實測(e2e-colwidth CW8)會改變文字寬度之屬性
        let must = ['font-family', 'font-kerning', 'font-size', 'font-size-adjust', 'font-stretch', 'font-style', 'font-variant-caps', 'font-variant-emoji', 'font-variant-numeric', 'font-weight', 'letter-spacing', 'text-transform', 'word-spacing', 'writing-mode', 'zoom', '-webkit-text-security']
        for (let p of must) {
            assert.ok(props.includes(p), `缺 ${p}`)
        }
        //computed style 之 getPropertyValue 回非字串(undefined、null、數字)時以字串化比較, 不拋錯
        assert.strictEqual(typeof viewCore.getFontSig({ getPropertyValue: () => undefined }), 'string')
        assert.notStrictEqual(viewCore.getFontSig({ getPropertyValue: () => 1 }), viewCore.getFontSig({ getPropertyValue: () => 2 }))
    })

    it('VC12 vnodesText: 取各非空文字節點(trim)以換行相接; 略過註解與元件節點; 元素取其 children; 無文字回空字串; 異常輸入不拋錯', function() {
        //spec: head-tooltip slot 之內容轉為原生 title 之文字(JSDoc head-tooltip): 各非空文字節點一行, 元素結構與樣式不保留, 註解與元件節點略過
        let t = (text) => ({ text }) //Vue 2 之文字 vnode: 無 tag
        let el = (tag, children) => ({ tag, children })
        let cm = { text: 'CMT', isComment: true }
        let comp = { tag: 'vue-component-1-X', componentOptions: { children: [t('IN-COMP')] }, children: undefined }
        assert.strictEqual(viewCore.vnodesText([t('a')]), 'a')
        assert.strictEqual(viewCore.vnodesText(t(' a ')), 'a', '單一 vnode 與 trim')
        assert.strictEqual(viewCore.vnodesText([t('a'), el('div', [t('b'), el('i', [t('c')])]), t(' d ')]), 'a\nb\nc\nd', '文件順序與巢狀')
        assert.strictEqual(viewCore.vnodesText([t('   '), t(''), t('\n\t')]), '', '空白節點')
        assert.strictEqual(viewCore.vnodesText([t('x'), cm, t('y')]), 'x\ny', '註解節點(isComment)略過')
        assert.strictEqual(viewCore.vnodesText([t('x'), comp, t('y')]), 'x\ny', '元件節點略過(含其 componentOptions.children)')
        assert.strictEqual(viewCore.vnodesText([el('span', undefined), el('span', [])]), '', '無 children 之元素')
        assert.strictEqual(viewCore.vnodesText([[t('p'), [t('q')]], t('r')]), 'p\nq\nr', '巢狀陣列')
        //異常輸入
        for (let v of [undefined, null, 0, 5, true, {}, [], [null, undefined, 3, {}], () => 1, Symbol('s')]) {
            assert.strictEqual(viewCore.vnodesText(v), '', String(typeof v))
        }
        assert.strictEqual(viewCore.vnodesText('str'), 'str', '字串視為文字')
        //有 tag 之節點即使帶 text 屬性亦不當文字(元素之 text 為其 innerText 之快取者不取)
        assert.strictEqual(viewCore.vnodesText([{ tag: 'p', text: 'T', children: undefined }]), '')
        //深度上限: 極深巢狀不堆疊溢位
        let deep = t('bottom')
        for (let i = 0; i < 5000; i++) {
            deep = el('div', [deep])
        }
        assert.strictEqual(viewCore.vnodesText(deep), '', '超過深度上限者略過')
        //深度上限之界線: 根為深度 0, 陣列之元素與元素之 children 陣列各深一層(元素之 children 之各元素為 +2); 深度 200 者取、201 者略過
        let nestArr = (n, leaf) => {
            let v = leaf
            for (let i = 0; i < n; i++) {
                v = [v]
            }
            return v
        }
        assert.strictEqual(viewCore.vnodesText(nestArr(200, t('x'))), 'x', '陣列巢狀 200 層(文字節點深度 200)取之')
        assert.strictEqual(viewCore.vnodesText(nestArr(201, t('x'))), '', '陣列巢狀 201 層(深度 201)略過')
        let chain = (m, leaf) => {
            let v = leaf
            for (let i = 0; i < m; i++) {
                v = el('div', [v])
            }
            return v
        }
        assert.strictEqual(viewCore.vnodesText(chain(100, t('y'))), 'y', '元素巢狀 100 層(文字節點深度 200)取之')
        assert.strictEqual(viewCore.vnodesText(chain(101, t('y'))), '', '元素巢狀 101 層(深度 202)略過')
    })

    it('VC13 calcScaleX: 參考元素之矩形寬對版面寬之比為水平縮放比; 與 1 之差小於 1e-6 者為 1; 兩者之一非正有限數者為 null(不可量測); 矩形高對矩形寬之比大於 1e-3(祖先含旋轉)者為 1(不校正)', function() {
        //spec: 欄寬依版面寬度量測, 不受祖先元素 transform 之縮放影響(JSDoc 欄寬量測; README〈欄寬與 DOM 結構〉)
        assert.strictEqual(viewCore.calcScaleX(1000, 1000), 1, '未縮放')
        //縮放與放大(縮放比由矩形寬對版面寬之比求得, 與縮放比之數值無關)
        for (let k of [0.01, 0.2, 0.37, 0.5, 0.8, 0.999, 1.001, 1.5, 2, 2.5, 3.3, 10]) {
            let r = viewCore.calcScaleX(1000 * k, 1000)
            assert.ok(Math.abs(r - k) < 1e-12, `k=${k} 得 ${r}`)
        }
        //版面寬不為 1000 者同(比值)
        assert.ok(Math.abs(viewCore.calcScaleX(300, 600) - 0.5) < 1e-12)
        assert.ok(Math.abs(viewCore.calcScaleX(900, 600) - 1.5) < 1e-12)
        //寬度小於或等於 1 者仍為有效之正數(極小之縮放使矩形寬不足 1px, 或版面寬不足 1px; 界線只在 0)
        assert.ok(Math.abs(viewCore.calcScaleX(0.5, 1000) - 0.0005) < 1e-15, '矩形寬 0.5(縮放 0.0005)')
        assert.ok(Math.abs(viewCore.calcScaleX(1, 1000) - 0.001) < 1e-15, '矩形寬 1(縮放 0.001)')
        assert.ok(Math.abs(viewCore.calcScaleX(1000, 0.5) - 2000) < 1e-9, '版面寬 0.5')
        assert.ok(Math.abs(viewCore.calcScaleX(1000, 1) - 1000) < 1e-9, '版面寬 1')
        //與 1 之差之界線: 小於 1e-6(浮點誤差)視為 1, 其上者保留
        assert.strictEqual(viewCore.calcScaleX(1000.0005, 1000), 1, '差 5e-7 視為 1')
        assert.strictEqual(viewCore.calcScaleX(999.9995, 1000), 1, '差 -5e-7 視為 1')
        assert.ok(Math.abs(viewCore.calcScaleX(1000.005, 1000) - 1.000005) < 1e-12, '差 5e-6 保留')
        assert.ok(Math.abs(viewCore.calcScaleX(999.995, 1000) - 0.999995) < 1e-12, '差 -5e-6 保留')
        //不可量測: 祖先為 display:none 或縮放為 0(矩形寬與版面寬為 0), 或輸入非正有限數
        assert.strictEqual(viewCore.calcScaleX(0, 1000), null, '縮放為 0')
        assert.strictEqual(viewCore.calcScaleX(0, 0), null, 'display:none')
        assert.strictEqual(viewCore.calcScaleX(1000, 0), null, '版面寬為 0')
        assert.strictEqual(viewCore.calcScaleX(-5, 1000), null, '矩形寬為負')
        assert.strictEqual(viewCore.calcScaleX(1000, -1), null, '版面寬為負')
        for (let v of [NaN, Infinity, -Infinity, undefined, null]) {
            assert.strictEqual(viewCore.calcScaleX(v, 1000), null, `矩形寬 ${String(v)}`)
            assert.strictEqual(viewCore.calcScaleX(1000, v), null, `版面寬 ${String(v)}`)
        }
        //祖先含旋轉: 參考元素(版面高 0)之矩形高為 1000*|sinθ|、矩形寬為 1000*|cosθ|, 依矩形寬還原會爆量(接近 90 度)或不可量測(90 度), 一律回 1(不校正)
        for (let deg of [1, 10, 30, 45, 80, 89, 90, 91, 135, 170]) {
            let rad = deg * Math.PI / 180
            let r = viewCore.calcScaleX(1000 * Math.abs(Math.cos(rad)), 1000, 1000 * Math.sin(rad))
            assert.strictEqual(r, 1, `旋轉 ${deg} 度`)
        }
        assert.strictEqual(viewCore.calcScaleX(0, 1000, 1000), 1, '旋轉 90 度(矩形寬為 0, 矩形高 1000)不為 null')
        assert.strictEqual(viewCore.calcScaleX(500, 1000, 500 * 0.002), 1, '縮放 0.5 並旋轉(矩形高對矩形寬之比 0.002 大於 1e-3)')
        //矩形高為 0 或對矩形寬之比不超過 1e-3(縮放或鏡射下恆為 0; 旋轉不足 0.057 度者視為無旋轉)者照縮放比求
        assert.ok(Math.abs(viewCore.calcScaleX(500, 1000, 0) - 0.5) < 1e-12, '矩形高 0')
        assert.ok(Math.abs(viewCore.calcScaleX(500, 1000) - 0.5) < 1e-12, '未給矩形高')
        assert.ok(Math.abs(viewCore.calcScaleX(500, 1000, 0.4) - 0.5) < 1e-12, '矩形高 0.4 小於矩形寬 500 之 1e-3(旋轉不足 0.057 度, 視為無旋轉)')
        assert.strictEqual(viewCore.calcScaleX(500, 1000, 0.6), 1, '矩形高 0.6 大於矩形寬 500 之 1e-3 為旋轉(回 1, 不回 0.5)')
        assert.strictEqual(viewCore.calcScaleX(1000, 1000, 0.0001), 1, '矩形高極小且比值未滿 1e-3, 無縮放')
        //矩形高有值而矩形寬與版面寬皆為 0(display:none 之殘值)或版面寬非正者仍依版面寬判為不可量測
        assert.strictEqual(viewCore.calcScaleX(0, 0, 0), null, 'display:none')
        assert.strictEqual(viewCore.calcScaleX(1000, 0, 1000), null, '版面寬為 0 時不論矩形高')
        assert.strictEqual(viewCore.calcScaleX(0, 1000, 0), null, '縮放為 0(矩形高 0)')
        //矩形高非有限數者不視為旋轉(NaN、Infinity 皆不使比較成立或被 isFinite 擋下)
        for (let v of [NaN, Infinity, -Infinity, undefined, null, -5]) {
            assert.ok(Math.abs(viewCore.calcScaleX(500, 1000, v) - 0.5) < 1e-12, `矩形高 ${String(v)}`)
        }
    })

    it('VC14 unscaleWidth: 縮放比為 1 時原值(含 -0 與非有限數不改動); 否則除以縮放比還原為版面寬度; 與 calcScaleX 串接, 任一縮放下還原值同版面寬', function() {
        //spec: 未縮放者之量測值與還原前完全相同(同一值, 不經除法); 縮放者還原為版面寬度
        for (let w of [0, 7.234375, 12.28125, 463 / 64, 1e-9, 123456.789]) {
            assert.strictEqual(viewCore.unscaleWidth(w, 1), w, `w=${w}`)
        }
        assert.ok(Object.is(viewCore.unscaleWidth(-0, 1), -0), '縮放比為 1 不經運算(-0 保持)')
        assert.ok(Number.isNaN(viewCore.unscaleWidth(NaN, 1)))
        assert.strictEqual(viewCore.unscaleWidth(3.6171875, 0.5), 7.234375)
        assert.strictEqual(viewCore.unscaleWidth(14.46875, 2), 7.234375)
        assert.ok(Math.abs(viewCore.unscaleWidth(18.09375, 2.5) - 7.2375) < 1e-12)
        assert.strictEqual(viewCore.unscaleWidth(0, 0.2), 0)
        //串接: 版面寬 w 於縮放 s 下之矩形寬為 w * s, 還原得 w(縮放比由參考元素求得)
        for (let s of [0.1, 0.2, 0.37, 0.5, 0.8, 1, 1.5, 2, 2.5, 3.3]) {
            let k = viewCore.calcScaleX(1000 * s, 1000)
            for (let w of [1.40625, 4.54296875, 7.234375, 12.28125, 30.703125]) {
                let r = viewCore.unscaleWidth(w * s, k)
                assert.ok(Math.abs(r - w) < 1e-9, `s=${s} w=${w} 得 ${r}`)
            }
        }
    })

})

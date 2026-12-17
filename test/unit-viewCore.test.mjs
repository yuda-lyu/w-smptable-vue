//viewCore 之單元測試: 儲存格文字、可視範圍、欄寬
//期望值依 w-aggrid-vue 2.1.84 之 cvCellTextByParams 與本元件規格(README 之 API 一覽)逐條寫成
//cvCellText、filterRowsByAll、pickRowsByKeys 由 w-component-vue 提供(其行為由該套件之測試擁有); 本檔只驗 getCellInfo 經其轉換(VC10)
import assert from 'assert'
import cvCellText from 'w-component-vue/src/js/cvCellText.mjs'
import { HEAD_ICON_W, HEAD_ICON_GAP, CELL_PAD_X, CELL_SLACK, COL_W_FLOOR, getCellInfo, calcVisibleRange, calcColWidth, fitColWidths } from '../src/components/viewCore.mjs'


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

})

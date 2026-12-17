//範例檔(src/App*.vue)之守門: 發布流程以 w-package-tools 之 parseVueCode 解析範例產製文件頁, 解析為空殼時不拋錯(靜默產出空頁), 故於此先驗
//spec: README〈範例〉: 每個範例檔含 WSmptableVue 之模板(同 w-aggrid-vue 之範例寫法), data 為可執行之函數且回傳含 opt(keys 為非空陣列、rows 為陣列)之物件; methods 等區塊語法有效
import fs from 'fs'
import path from 'path'
import vm from 'vm'
import assert from 'assert'
import parseVueCode from 'w-package-tools/src/parseVueCode.mjs'
import cfinancial from 'wsemi/src/cfinancial.mjs'


let DIR = path.resolve('src')


function evalExpr(code, extra = {}) {
    //於隔離之 context 解析並求值(只驗語法與 data 之回傳結構, 不接觸 DOM)
    return new vm.Script(`(${code})`).runInNewContext(Object.assign({ console: { log() {} }, Object, Array, String, Number, Math, JSON, Date }, extra))
}


describe('unit-appExamples', function() {

    let files = fs.readdirSync(DIR).filter((f) => /^App.+\.vue$/.test(f)).sort()

    it('AE0 範例檔數: 11 個(App.vue 為選單, 不計)', function() {
        assert.strictEqual(files.length, 11, files.join(','))
    })

    it('AE1 千分位之範例以 window.wsemi.cfinancial 格式化(範例頁與開發頁皆載入 wsemi 之 umd)', function() {
        //spec: 範例之千分位用 wsemi 之 cfinancial, 不自寫正規式; 範例頁由 parseVueCode 抽出 data, 故以 window.wsemi 取用(同 w-leaflet-vue 等之範例)
        let cases = [['AppKpCellFormat.vue', [[35000, '35,000 USD'], [190000, '190,000 USD']]], ['AppSlotCellRender.vue', [[35000, '$ 35,000'], [190000, '$ 190,000']]]]
        let calls = 0
        let wsemi = {
            cfinancial: (v) => {
                calls++
                return cfinancial(v)
            },
        }
        for (let [f, exps] of cases) {
            let r = parseVueCode(fs.readFileSync(path.join(DIR, f), 'utf8'))
            assert.ok(r.data.indexOf('window.wsemi.cfinancial(') >= 0, `${f} 用 cfinancial`)
            assert.ok(!/replace\(\s*\/\\B/.test(r.data), `${f} 不自寫千分位之正規式`)
            let d = evalExpr(r.data, { window: { wsemi } }).call({})
            for (let [v, exp] of exps) {
                assert.strictEqual(d.opt.kpCellFormat.price(v), exp, `${f} ${v}`)
            }
        }
        assert.strictEqual(calls, 4)
        //範例頁(gExtractHtml)與開發頁(public/index.html)載入 wsemi 之 umd
        for (let fp of ['toolg/gExtractHtml.mjs', 'public/index.html']) {
            assert.ok(fs.readFileSync(path.resolve(fp), 'utf8').includes('<script src="https://yuda-lyu.github.io/wsemi/dist/wsemi.umd.js"></script>'), fp)
        }
    })

    for (let f of files) {
        it(`AE ${f}: 模板含元件, data 回傳 opt, 各區塊語法有效`, function() {
            let r = parseVueCode(fs.readFileSync(path.join(DIR, f), 'utf8'))
            assert.ok(r.tmp.indexOf('<WSmptableVue') >= 0, 'tmp 含 <WSmptableVue')
            let fn = evalExpr(r.data)
            assert.strictEqual(typeof fn, 'function')
            let d = fn.call({})
            let opts = Object.keys(d).filter((k) => d[k] && typeof d[k] === 'object' && Array.isArray(d[k].keys))
            assert.ok(opts.length >= 1, 'data 含 opt')
            for (let k of opts) {
                assert.ok(d[k].keys.length > 0 && Array.isArray(d[k].rows), `${k}.keys 與 ${k}.rows`)
            }
            for (let b of ['computed', 'methods']) {
                let o = evalExpr(r[b])
                assert.strictEqual(typeof o, 'object', b)
            }
            assert.strictEqual(typeof evalExpr(r.mounted), 'function', 'mounted')
        })
    }

})

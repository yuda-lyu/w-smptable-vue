//getLangText 之單元測試: 內建文字與 w-aggrid-vue 2.1.87 之 getLangText 相同(oracle 為已安裝之 w-aggrid-vue 原始碼)
import assert from 'assert'
import getLangText from '../src/components/getLangText.mjs'
import agGetLangText from 'w-aggrid-vue/src/components/getLangText.mjs'


let KEYS = ['noRowsToShow', 'noRowsToShowFiltered']


describe('unit-getLangText', function() {

    it('GL1 en、zh-tw、zh-cn 之兩鍵與 w-aggrid-vue 相同且非空', function() {
        //spec: 內建文字同 w-aggrid-vue(README localeText 一節)
        for (let lang of ['en', 'zh-tw', 'zh-cn']) {
            for (let key of KEYS) {
                let t = getLangText(lang, key)
                assert.strictEqual(t, agGetLangText(lang, key), `${lang} ${key}`)
                assert.ok(t.length > 0, `${lang} ${key} 非空`)
            }
        }
        assert.strictEqual(getLangText('en', 'noRowsToShow'), 'No Rows To Show')
        assert.strictEqual(getLangText('zh-tw', 'noRowsToShowFiltered'), '無符合過濾條件之資料')
    })

    it('GL2 語系不分大小寫; 未知語系或未知鍵回 def(同 w-aggrid-vue)', function() {
        assert.strictEqual(getLangText('ZH-TW', 'noRowsToShow'), '無資料可顯示')
        assert.strictEqual(getLangText('Zh-Cn', 'noRowsToShow'), agGetLangText('Zh-Cn', 'noRowsToShow'))
        assert.strictEqual(getLangText('ja', 'noRowsToShow', 'x'), 'x')
        assert.strictEqual(agGetLangText('ja', 'noRowsToShow', 'x'), 'x')
        assert.strictEqual(getLangText('en', 'export', 'd'), 'd')
        assert.strictEqual(getLangText('en', 'zz'), '')
    })

    it('GL3 鍵名為原型鏈成員時不取原型(constructor、toString、__proto__)', function() {
        for (let k of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
            assert.strictEqual(getLangText('en', k, 'd'), 'd', k)
            assert.strictEqual(getLangText(k, 'noRowsToShow', 'd'), 'd', k)
        }
        //語系為原型鏈成員, 且鍵為該成員之自有屬性時亦回 def(語系、鍵兩層各自須只取自有屬性; 只靠鍵之判斷時會取得原型之成員)
        for (let [lang, key] of [['__proto__', 'hasOwnProperty'], ['__proto__', 'toString'], ['constructor', 'name'], ['constructor', 'length']]) {
            assert.strictEqual(getLangText(lang, key, 'd'), 'd', `${lang} ${key}`)
        }
    })

    it('GL4 lang 或 key 非非空字串時回 def, 不拋錯(w-aggrid-vue 對非字串語系會拋錯, 本元件之呼叫端已保證為字串)', function() {
        for (let v of [undefined, null, 1, {}, '']) {
            assert.strictEqual(getLangText(v, 'noRowsToShow', 'd'), 'd')
            assert.strictEqual(getLangText('en', v, 'd'), 'd')
        }
    })

})

import isestr from 'wsemi/src/isestr.mjs'


//只收本元件用到之2鍵, 文字取自w-aggrid-vue之getLangText, 使兩元件同語系時顯示相同文字
let kp = {
    'en': {
        noRowsToShow: 'No Rows To Show',
        noRowsToShowFiltered: 'No Rows Match The Filter',
    },
    'zh-tw': {
        noRowsToShow: '無資料可顯示',
        noRowsToShowFiltered: '無符合過濾條件之資料',
    },
    'zh-cn': {
        noRowsToShow: '无数据可显示',
        noRowsToShowFiltered: '无符合过滤条件的数据',
    },
}


/**
 * 取得內建語系之文字
 *
 * @param {String} lang 輸入語系字串，可為'en'、'zh-tw'、'zh-cn'，不分大小寫
 * @param {String} key 輸入文字鍵，可為'noRowsToShow'、'noRowsToShowFiltered'
 * @param {String} [def=''] 輸入查無時之回傳字串，預設''
 * @returns {String} 回傳文字
 * @example
 *
 * console.log(getLangText('zh-tw', 'noRowsToShow'))
 * // => '無資料可顯示'
 *
 * console.log(getLangText('ja', 'noRowsToShow', 'x'))
 * // => 'x'
 *
 */
function getLangText(lang, key, def = '') {
    if (!isestr(lang) || !isestr(key)) {
        return def
    }
    lang = lang.toLowerCase()
    let d = Object.prototype.hasOwnProperty.call(kp, lang) ? kp[lang] : null
    if (d === null || !Object.prototype.hasOwnProperty.call(d, key)) {
        return def
    }
    return d[key]
}


export default getLangText

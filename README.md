# w-smptable-vue
A lightweight Vue2 table with virtual scrolling and sorting, its interface follows w-aggrid-vue.

![language](https://img.shields.io/badge/language-JavaScript-orange.svg) 
[![language](https://img.shields.io/badge/vue-2.x-brightgreen.svg)](https://github.com/vuejs/vue) 
[![npm version](http://img.shields.io/npm/v/w-smptable-vue.svg?style=flat)](https://npmjs.org/package/w-smptable-vue) 
[![license](https://img.shields.io/npm/l/w-smptable-vue.svg?style=flat)](https://npmjs.org/package/w-smptable-vue) 
[![npm download](https://img.shields.io/npm/dt/w-smptable-vue.svg)](https://npmjs.org/package/w-smptable-vue) 
[![npm download](https://img.shields.io/npm/dm/w-smptable-vue.svg)](https://npmjs.org/package/w-smptable-vue) 
[![jsdelivr download](https://img.shields.io/jsdelivr/npm/hm/w-smptable-vue.svg)](https://www.jsdelivr.com/package/npm/w-smptable-vue)

## 定位

以虛擬捲動呈現全部資料列並可排序之輕量Vue2表格元件

## 何時用 / 不適用

- 適用:以 `opt`(`keys` 欄位、`rows` 資料)顯示數萬至數十萬列之資料,全部列皆可捲動檢視(只繪製可視範圍之列,上下以固定高度之撐高列代替),不需分頁或「只看前 N 列」
- 適用:只用到 w-aggrid-vue 之表頭排序、`filterall` 全表過濾、`kpCellFormat` 格式化、對齊與樣式、點擊與滑鼠移入移出事件、`getDisplayData` 等方法者,接口名稱相同,可直接換用
- 適用:表頭與儲存格要自訂渲染(`head-render`、`cell-render` slot),表頭固定於頂端(sticky)
- 不適用:要欄位過濾器(num、text、time)、儲存格編輯、核選方塊、列拖曳、固定欄、置頂或置底列、欄合併、貼上文字、Excel 下載與上傳者,請用 w-aggrid-vue
- 不適用:要現成的資料名稱與說明欄、新增與刪除列、Excel 上傳下載按鈕之編輯表格,請用 w-table-vue
- 不適用:只要把 JSON 以巢狀表格展示者,請用 w-jsonview-table

## API 一覽

<!-- wpt:api:start files=components/WSmptableVue.vue -->

| 名稱 | 參數 | 說明 |
| --- | --- | --- |
| WSmptableVue | [opt], opt.keys, opt.rows, [opt.kpHead], [opt.defHeadMinWidth], [opt.defHeadMaxWidth], [opt.kpHeadWidth], [opt.kpCellExtraWidth], [opt.defHeadAlignH], [opt.kpHeadAlignH], [opt.defHeadSort], [opt.kpHeadSort], [opt.defHeadSortMethod], [opt.kpHeadSortMethod], [opt.defHeadSortingOrder], [opt.kpHeadSortingOrder], [opt.sortInit], [opt.sortChange], [opt.kpHeadHide], [opt.kpRowStyle], [opt.kpColStyle], [opt.defCellAlignH], [opt.kpCellAlignH], [opt.kpCellFormat], [opt.rowClick], [opt.rowDbClick], [opt.rowMouseEnter], [opt.rowMouseLeave], [opt.cellClick], [opt.cellDbClick], [opt.cellMouseEnter], [opt.cellMouseLeave], [opt.autoFitColumn], [opt.rowHeight], [opt.rowBuffer], [opt.language], [opt.localeText], [opt.showOverlayWhenFilteredEmpty], [opt.debug], [opt.logDetail], [opt.funLog], [height], [filterall] | 以虛擬捲動呈現全部資料列並可排序之輕量Vue2表格元件，接口名稱與w-aggrid-vue一致(僅收本元件實作之鍵)，只繪製可視範圍之列，上下以固定高度之撐高列代替未顯示之列 |

<!-- wpt:api:end -->

## Example
To view some examples for more understanding, visit examples:

> **all examples:** [web](https://yuda-lyu.github.io/w-smptable-vue/examples/app.html) [[source code](https://github.com/yuda-lyu/w-smptable-vue/blob/master/docs/examples/app.html)]

## Installation

### Using npm(ES6 module):
```alias
npm i w-smptable-vue
```

依賴 wsemi 與 w-component-vue(列於 `dependencies`,隨本套件安裝);vue 2 由使用端提供.

### In a browser(UMD module):

Add script for vue.
```alias
<script src="https://cdn.jsdelivr.net/npm/vue@2.x/dist/vue.min.js"></script>
```

Add script for w-smptable-vue, the dependencies have been bundled into the umd file(css included), only vue is required.
```alias
<script src="https://yuda-lyu.github.io/w-smptable-vue/dist/w-smptable-vue.umd.js"></script>
```

## 用法

單一元件,以 `opt` 傳入欄位與資料(取自 `src/AppSimpleData.vue`):

```vue
<template>
    <WSmptableVue style="width:620px;" :opt="opt"></WSmptableVue>
</template>

<script>
import WSmptableVue from 'w-smptable-vue'

export default {
    components: { WSmptableVue },
    data: function() {
        return {
            opt: {
                keys: ['make', 'model', 'price'],
                kpHead: { make: '廠牌', model: '型號', price: '價格' },
                rows: [
                    { make: 'Toyota', model: 'Celica', price: 35000 },
                    { make: 'Ford', model: 'Mondeo', price: 32000 },
                    { make: 'Porsche', model: 'Boxter', price: 72000 },
                ],
            },
        }
    },
}
</script>
```

以 UMD 於瀏覽器使用,並以 `cell-render` slot 自訂儲存格(`props` 為 `{ value, valueFormatted, key, row }`;`head-render` 為 `{ value, key }`;`head-tooltip` 為 `{ value, key, order }`,其文字設為表頭之 `title`):

```html
<div id="app">
    <w-smptable-vue style="width:620px;" :opt="opt" :height="200" :filterall="kw">
        <template v-slot:cell-render="props">
            <b v-if="props.key === 'price'">{{ props.valueFormatted }}</b>
            <span v-else>{{ props.value }}</span>
        </template>
    </w-smptable-vue>
</div>
<script>
    Vue.component('w-smptable-vue', window['w-smptable-vue'])
    new Vue({
        el: '#app',
        data: {
            kw: '',
            opt: {
                keys: ['make', 'model', 'price'],
                kpCellFormat: { price: function(v) { return '$ ' + v } },
                sortInit: { key: 'price', order: 'desc' },
                rows: [
                    { make: 'Toyota', model: 'Celica', price: 35000 },
                    { make: 'Ford', model: 'Mondeo', price: 32000 },
                    { make: 'Porsche', model: 'Boxter', price: 72000 },
                ],
            },
        },
    })
</script>
```

### 大量資料

- 列高固定(`opt.rowHeight`,預設 34 px),元件只繪製可視範圍上下各 `opt.rowBuffer`(預設 10)列;欄寬於資料改變時依全部列之顯示文字量測一次後固定,捲動時不重量.
- 欄寬之量測需逐列取文字(以 10 萬列實測,一次資料替換約 0.1 至 0.3 秒);有給 `opt.kpHeadWidth`(有限數)之欄不取各列文字也不量測,可免此成本.
- 數十萬列之資料可先以 `Object.freeze(rows)` 傳入,免去 Vue 2 對每列建立響應式觀察之時間;改資料時以新陣列取代 `opt.rows`.
- 就地修改某列之值(`rows` 未凍結時):可視儲存格之文字隨之更新,但欄寬、排序與過濾不重算;要重算時以新陣列取代 `opt.rows`,或增減其元素(`push`、`splice`).
- 瀏覽器對單一元素之高度有上限(Chromium 實測為 33,554,428 px),列高 34 px 時約可呈現 98 萬列,超過之列捲不到;更多列請縮小列高或先於資料端分批.總高超過上限時,元件於版面計算後提示一次(資料之列數或列高改變時再提示).

### 欄寬與 DOM 結構

- 未給 `opt.kpHeadWidth` 之欄,欄寬依該欄全部列之顯示文字(有 `kpCellFormat` 者用其結果)量測,於套用 `opt` 時量一次後固定:寬 = `ceil(max(表頭文字寬 + 排序圖示, 儲存格最大文字寬))` + 左右內距 20 + 餘裕 2(可排序之欄表頭文字寬含排序圖示 16 與間距 2),再受 `defHeadMinWidth`、`defHeadMaxWidth` 限制,下限 10 px.
- `opt.kpColStyle` 之樣式同樣套用於量測:量測用之儲存格以 Vue 處理 `style` 之同一路徑建出(寫法同顯示用之 `style`:camelCase 或 kebab-case、`!important`、`--x` 自訂屬性、供應商前綴皆照用),故字級、字距、字重、字型、大小寫轉換等改變文字寬度之樣式計入欄寬,儲存格不截字;只改文字色、底色、底線者與未給相同(不另量測).`kpColStyle` 之函數於量測時每欄多呼叫一次.
- 判定樣式是否改變文字寬度,以量測用儲存格之 computed 值比對下列屬性(取自 CSS Fonts 4 之 `font` 簡寫與其 longhand、CSS Text 3 與 4 之間距與轉換、CSS Writing Modes,及 Chromium 之 `zoom`、`-webkit-text-security`;並以本機 Chromium 逐一對全部 computed 屬性設值實測,單獨改變文字寬度者皆在表內):`font-family`、`font-size`、`font-size-adjust`、`font-style`、`font-weight`、`font-stretch`、`font-optical-sizing`、`font-variation-settings`、`font-feature-settings`、`font-kerning`、`font-language-override`、`font-palette`、`font-synthesis-*`、`font-variant-*`、`letter-spacing`、`word-spacing`、`text-transform`、`text-rendering`、`tab-size`、`text-autospace`、`text-spacing-trim`、`writing-mode`、`text-orientation`、`zoom`、`-webkit-text-security`、`text-size-adjust`(完整清單見 `viewCore.mjs` 之 `FONT_SIG_PROPS`).
- 限制(量測不計入,須自行以 `kpCellExtraWidth` 或 `kpHeadWidth` 補足):①儲存格之盒模型(`padding`、`border`、`margin`、`width`、`min-width`、`max-width`)與 `display` 等不屬文字寬度者(`zoom` 放大之文字寬度計入,其使內距一併放大之部分不計入);②`cell-render` slot 於文字外另繪之內容;③`transform`、`scale`、`rotate` 不改變版面寬度,量測時略過;④`kpColStyle` 函數之回傳值於量測後才改變、網頁字型(web font)於量測後才載入,皆不重新量測,須重新給予 `opt`;⑤量測用之儲存格以 Vue 之 vnode 建立(`vm.__patch__`),不可用時該欄改以無樣式量測並提示一次;⑥全部列以逐字寬度加總取最大值,與瀏覽器對整段文字之量法可有小於 1 px 之差(欄寬已留 2 px 餘裕).
- 祖先元素之 `transform` 縮放(例如縮放過場中之對話框內才掛載表格):`getBoundingClientRect` 之值含祖先元素之縮放,元件以量測表內版面寬固定(1000 px)之參考元素 `div.wst-measure-ref` 求水平縮放比,將逐字量得之寬還原為版面寬度後快取,故欄寬同無縮放(各字之還原值與無縮放者之差約在 0.01 px 內,欄寬至多差 1 px,已留 2 px 餘裕,儲存格不截字);縮放比於量測當下讀取,其後縮放改變不影響已快取之字寬.與儲存格自身之 `zoom`(改變文字寬度,計入)、`transform`(不改變版面寬度,略過)各自處理、互不抵銷;祖先元素之 CSS `zoom`(於 Chromium 實測)同樣以參考元素求得比值而還原.限制:①只處理縮放(含鏡射)與 CSS `zoom`,祖先之旋轉、斜切不校正:祖先含旋轉時(參考元素之矩形高不為 0,含接近或等於 90 度)不做還原,量得之寬同未校正(逐字量得外接框之寬,欄寬有限但不準確,約為無旋轉者之 1 至 2 倍;旋轉並縮放者之縮放部分亦不還原),不會爆量或塌陷;旋轉 180 度(等同 `scale(-1)`)與未達約 0.06 度之旋轉仍校正;斜切(`skewX`)只還原其縮放部分,斜切造成之外接框誤差不校正;②祖先為 `display: none` 或縮放為 0 時量不到寬度,此次不寫入字寬快取、文字寬度以 0 計(欄寬只剩內距與排序圖示),祖先可見後須重新給予 `opt`(例如 `opt = Object.assign({}, opt)`)才會重新量測,元件不自動重新量測.
- `opt.kpCellExtraWidth`:各欄之儲存格額外寬度(px),非負有限數或十進位數字字串,預設 0,無效時用 0(`opt.debug` 為 `true` 時提示,不含值).加於該欄儲存格之最大文字寬之後再計欄寬(`ceil(max(表頭文字寬 + 排序圖示, 儲存格最大文字寬 + 額外寬度)) + 22`);不加於表頭文字寬,有給有效 `kpHeadWidth` 之欄(該欄不量測)與無資料列時不加.例:`cell-render` slot 於數字左側另繪 40 px 之長條,給 `kpCellExtraWidth: { cnt: 40 }`.
- DOM 結構:量測用之表為元件根元素內之 `div.wst-measure > table.wst-table`,位於捲動容器 `.wst-scroller` 之外,`aria-hidden="true"`、不可見(置於畫面外)、含 1 個 `th` 與 1 個 `td`(`div.wst-measure` 內另有 1 個絕對定位、寬 1000 px、高 0 之參考元素 `div.wst-measure-ref`,用於求祖先之縮放比,見上);它與顯示中之表同為 `table.wst-table`,故①宿主以 `.wst-table` 設之字型樣式(例如 `.wst-table td { font-size: 14px }`)同時作用於量測與顯示,欄寬隨之;②**宿主、測試與自動化取表頭時,以 `.wst-scroller thead th` 取得顯示中之表頭**,不用 `thead th` 或 `.wst-table th`(會多取到量測用之 1 個 `th`),取儲存格以 `.wst-scroller tbody td`.
- `head-tooltip` slot 之文字設為表頭按鈕(不可排序之欄為表頭文字)之原生 `title`(見〈與 w-aggrid-vue 之差異〉),不影響上述欄寬與結構.

### 高度

- `height` 為非負數字(或數字字串)時單位為 px;字串須為有效之 CSS 高度(瀏覽器之 `CSS.supports('height', 值)`),例如 `'300px'`、`'50vh'`、`'calc(100vh - 120px)'`;其餘(`'abc'`、`'-5px'`、負數)用預設 300.
- 百分比相對於元件之根元素.要填滿有定高之外層時,元件之 `style` 給 `height:100%`,`height` 給 `'100%'`:

```html
<div style="height:500px;">
    <w-smptable-vue style="height:100%;" :opt="opt" :height="'100%'"></w-smptable-vue>
</div>
```

- `'auto'`、`'fit-content'`、元件根元素無定高時之 `'100%'` 使表格隨列數增高,虛擬捲動失效(全部列皆繪製).版面計算後,捲動容器之高等於表格之高且高於視窗時,元件提示一次(每次套用 `opt`).

### 提示與診斷

- `opt` 之無效值(型別不符、非有限數等)改用預設值,只在 `opt.debug` 恰為 `true` 時提示:經 wsemi `getOptReader`,有 `opt.funLog` 時以 `(msg, { fn, reason, key })` 呼叫,否則寫 `console.warn`;同一鍵每個行程只提示一次.`height` 之無效值亦同.訊息只含固定詞彙,不含使用端之值與其鍵名.
- 診斷訊息(使用端函數拋錯、總高超過瀏覽器上限、容器高未受限)不須 `debug`,經 wsemi `getDiag` 輸出固定詞彙與欄位之鍵名,不輸出使用端之值、錯誤訊息原文與堆疊;`opt.logDetail` 為 `true` 時改輸出細節(遮罩後);有 `opt.funLog` 時以 `(label, safe, detail)` 呼叫而不寫 console.同一個 `funLog` 收以上兩種形狀.
- `debug`、`logDetail`、`funLog` 只讀 `opt` 之自有屬性,於每次套用 `opt` 時讀取一次.

## 與 w-aggrid-vue 之差異

- 只收本元件實作之鍵(見 API 一覽);w-aggrid-vue 之其他鍵(過濾器、編輯、核選、拖曳、固定欄、置頂置底列、欄合併、上傳下載等)與 `cell-tooltip` slot 不支援,給予時忽略.
- `head-tooltip` slot 之名稱與 slot props 之 `value`、`key` 同 w-aggrid-vue,另給 `order`(該欄目前之排序方向 `'asc'`、`'desc'`,未排序為 `null`);差異:本元件取 slot 內容之文字(各非空文字節點一行,以換行相接,元素與樣式不保留)設為表頭按鈕之原生 `title`,不顯示 HTML 提示框;文字為空時不設 `title`;排序改變時重新取得;slot 拋錯時不設 `title` 並於 console 提示一次(固定詞彙,不含錯誤文字).
- 新增之鍵:`kpCellExtraWidth`、`rowHeight`、`rowBuffer`、`defHeadSortingOrder`、`kpHeadSortingOrder`、`sortInit`、`sortChange`、`debug`.
- opt 之無效值只在 `debug` 為 true 時提示.
- 只讀 `opt` 與各 per-key 物件(`kpHead`、`kpHeadWidth`、`sortInit` 等)之自有屬性,原型鏈上之鍵視為未給;類別實例、陣列等非一般物件之 per-key 物件整個取預設;正規化後之各 per-key 表以自有鍵寫入(鍵名為 `__proto__` 亦然).
- 欄寬之數值(`kpHeadWidth`、`defHeadMinWidth`、`defHeadMaxWidth`)須為有限數或十進位數字字串,`Infinity`、`'0x10'` 等視為未給.
- 未給 `kpHeadWidth` 之欄依全部列之文字量測寬度(w-aggrid-vue 預設 200 px);`autoFitColumn` 只放寬不縮窄,合計超過容器寬時橫向捲動.
- 對齊之無效值退回預設:`defHeadAlignH`、`defCellAlignH` 無效時為 `'center'`,`kpHeadAlignH`、`kpCellAlignH` 之項無效時為對應之 `def*AlignH`.
- 滑鼠移入、移出事件依列與欄之索引判斷是否換了列或儲存格.
- `filterall` 改變時捲回頂端.
- 未給 `opt` 時亦轉為 shown;未就緒時各方法回 `[]`,不拋錯.
- `kpHeadSortMethod` 之比較函數所收之第 3、4 引數(nodeA、nodeB)只含 `data`.
- `height` 另收有效之 CSS 高度字串(見〈高度〉).
- `getNowData`、`getDisplayData` 之各列以自有鍵寫入,列之原型仍為 `Object.prototype`.`keys` 含 `'__proto__'` 時:列具該自有鍵者其值保留;列不具該自有鍵者依 lodash `get` 之規則取得列之原型(一般物件為 `Object.prototype`),結果之該鍵仍為自有鍵、值為該原型,儲存格顯示 `{}`.w-aggrid-vue 2.1.87 之同名方法以一般指派寫入,該鍵不成為自有鍵,值為物件或 `null` 時改設列之原型.`constructor`、`toString` 等其他 `Object.prototype` 之成員名,列不具該自有鍵者同樣取得繼承之值(函數).故 `keys` 宜避免 `Object.prototype` 之成員名.

## 與 w-aggrid-vue 重複之函數(由 w-component-vue 提供)

下列 4 個函數原與 w-aggrid-vue 各有一份,現統一由 w-component-vue 提供(`w-component-vue/src/js/<名>.mjs`),本元件以深層匯入取用,不另有本地實作;UMD 檔已內含.w-aggrid-vue 2.1.87 仍用其本地之同名函數、尚未改接,兩者於少數輸入之結果不同,例:`cvCellText` 對函數、Symbol 與 `toJSON` 回傳 `undefined` 之物件,本元件為空字串,w-aggrid-vue 2.1.87 為 `undefined`.

| 函數 | 本元件之用途 |
| --- | --- |
| `cvCellText` | 儲存格之顯示字串(含 `kpCellFormat` 之回傳值) |
| `filterRowsByAll` | `filterall` 之全表過濾 |
| `autoComparator` | `defHeadSortMethod`、`kpHeadSortMethod` 為 `'auto'` 時之比較 |
| `pickRowsByKeys` | `getNowData`、`getDisplayData` 依欄位提取各列 |

## Documentation
To view documentation or get support, visit [docs](https://yuda-lyu.github.io/w-smptable-vue/module-WSmptableVue.html).

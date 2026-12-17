# w-smptable-vue 現況

本套件為以虛擬捲動呈現全部資料列並可排序之輕量Vue2表格元件.

## 功能與狀態

| 功能 | 狀態 | 規則 | 測試 |
|---|---|---|---|
| 虛擬捲動(只繪製可視範圍上下各 rowBuffer 列,上下撐高列) | 完成 | R1 | e2e-virtual EV1～EV6、unit-viewCore VC4 |
| 欄寬依全部列文字量測一次後固定;kpHeadWidth、min、max(isenum 判定)、autoFitColumn | 完成 | R2 | e2e-virtual EV1、EV4、EV5,unit-viewCore VC6、VC7、VC9,unit-normalizeOpt NO17 |
| 欄寬量測套用該欄 `kpColStyle`(Vue 自身之 vnode/patch 建量測 td、依 `FONT_SIG_PROPS` 簽章分別快取、transform 類取消;建立失敗退為無樣式並提示一次;Gitea 344 之 1.1) | 完成 | R15 | e2e-colwidth CW1～CW8、CW15～CW18,unit-viewCore VC11,unit-diagSites DS3 |
| `opt.kpCellExtraWidth`(各欄儲存格額外寬度,只加於儲存格最大文字寬;無效取 0;Gitea 344 之 1.2) | 完成 | R16 | unit-normalizeOpt NO29,e2e-colwidth CW9～CW14 |
| `head-tooltip` slot(props `{ value, key, order }`,文字設為表頭之原生 `title`;拋錯提示一次;Gitea 344 之 1.3) | 完成 | R17 | e2e-headtitle HT1～HT7,unit-viewCore VC12 |
| README〈欄寬與 DOM 結構〉(量測表同為 `table.wst-table`,取表頭用 `.wst-scroller thead th`;Gitea 344 之 1.4) | 完成 | R15、R16 | e2e-colwidth CW15、CW16 |
| 欄寬量測不受祖先元素 `transform` 縮放影響(量測表內版面寬固定之參考元素 `div.wst-measure-ref` 求水平縮放比,逐字寬還原為版面寬度;祖先 CSS `zoom` 同;不可量測時不寫入字寬快取;與 1.1 同一條 `fillChars` 路徑;祖先含旋轉者不校正〔縮放比回 1,欄寬有限不爆量〕;Gitea 344 之補充) | 完成 | R18 | e2e-xform XF1～XF11,unit-viewCore VC13、VC14 |
| 表頭固定於頂端(sticky)與下框線 | 完成 | R3 | e2e-thead ET1 |
| 表頭排序(預設比較、自訂比較、auto〔w-component-vue 之 autoComparator〕、排序循環、sortInit、sortChange、穩定序) | 完成 | R4 | e2e-sort ES1～ES5、unit-sortCore(SC4、SC5 為 auto 之接線) |
| filterall 全表過濾(w-component-vue 之 filterRowsByAll,同 w-aggrid-vue) | 完成 | R5 | e2e-empty EM2、e2e-compat |
| head-render、cell-render slot;kpCellFormat | 完成 | R6 | e2e-slots SL1～SL4 |
| 點擊、雙擊、滑鼠移入移出事件 | 完成 | R7 | e2e-events EE1～EE4 |
| 空資料與過濾為 0 筆之文字(language、localeText、showOverlayWhenFilteredEmpty) | 完成 | R8 | e2e-empty EM1～EM3、unit-getLangText |
| getNowData、getDisplayData、getDisplayDataKeys(各列以 w-component-vue 之 pickRowsByKeys 自深拷貝提取,`'__proto__'` 自有鍵保留;列不具該自有鍵者結果之該鍵為列之原型) | 完成 | R9 | e2e-empty EM4、EM5、e2e-compat |
| 與 w-aggrid-vue 重複之 4 個函數(cvCellText、pickRowsByKeys、autoComparator、filterRowsByAll)取自 w-component-vue `src/js`,無本地實作;w-component-vue 列於 dependencies | 完成 | R14 | unit-sharedFuncs SF0～SF4、unit-viewCore VC10、unit-sortCore SC4、SC5、e2e-empty EM5 |
| opt 之檢測(getOptReader;一般物件、只讀自有屬性、每鍵只讀一次;無效值只在 debug 為 true 時提示、去重由 getOptReader) | 完成 | R10 | unit-normalizeOpt NO1～NO28、unit-diagSites、e2e-console EC1～EC4 |
| 診斷輸出(每次套用以快照建一次 getDiag;logDetail、funLog 只取自有) | 完成 | R10 | e2e-console EC3～EC5、EC9、EC10 |
| 與 w-aggrid-vue 之結果相同(同一份 opt;oracle 為 devDependencies 之版本,現為 2.1.87) | 完成 | R11 | e2e-compat EC-A1～EC-A4 |
| 範例(src/App*.vue;千分位用 wsemi cfinancial) | 完成 | R12 | unit-appExamples AE1 |
| 對齊(表頭、儲存格)、kpRowStyle、kpColStyle | 完成 | R13 | e2e-style ST1、ST2 |
| height(px、CSS.supports 之字串、無效時 300 並提示);容器高未受限之提示;總高超限之提示 | 完成 | R13 | e2e-style ST3、e2e-console EC6～EC8 |

## 已知缺口與待辦

- 元素高度上限(Chromium 33,554,428 px)使列高 34 px 時約 98 萬列以上捲不到:已提示一次,未以分段捲動等方式解決.
- `height` 之無效值提示之鍵寫為 `opt.height`(getOptReader 之訊息格式只有 `opt.` 前綴;height 實為 prop).
- 與 w-aggrid-vue 重複之 4 個函數已統一由 w-component-vue 提供(R14;回饋 4、6 已處置);w-component-vue 之 `filterRowsByAll` 跨欄串接命中、`autoComparator` 對混合型別非遞移(Gitea 1296)未處理,待 w-component-vue 修正後升版.
- w-aggrid-vue 2.1.87 尚未改接 w-component-vue:`cvCellText`、`pickRowsByKeys` 為本地函數,全表過濾(filterall)與 `'auto'` 之比較寫在元件內.與本套件之差異:getNowData、getDisplayData 之 `'__proto__'` 鍵(其不成為自有鍵),`cvCellText` 對函數、Symbol、`toJSON` 回傳 `undefined` 之物件(其為 `undefined`、本套件為 `''`);見 README〈與 w-aggrid-vue 之差異〉〈與 w-aggrid-vue 重複之函數〉.
- w-component-vue 之 `pickRowsByKeys` 對不具自有 `'__proto__'` 鍵之列,結果之該鍵為列之原型(`Object.prototype`),已列回饋,待 w-component-vue 裁定.
- 未支援 w-aggrid-vue 之過濾器、編輯、核選、拖曳、固定欄、置頂置底列、欄合併、貼上、上傳下載、`cell-tooltip` slot、getApi(`head-tooltip` 已支援,見 R17;差異:本元件取其文字設為原生 `title`,不顯示 HTML 提示框).
- 欄寬量測之限制(R15,README 載明):儲存格盒模型(padding、border、margin、width)與 `display`、`cell-render` 於文字外另繪之內容(以 `kpCellExtraWidth` 補)、量測後才改變之 `kpColStyle` 回傳值與才載入之網頁字型皆不計入,不重新量測;`kpColStyle` 之函數於量測時每欄多呼叫一次.
- `head-tooltip` 之原生 `title` 不保留元素與樣式、只取非空文字節點(各一行);若要 HTML 提示框須另案.
- 祖先元素帶 `transform` 縮放或 CSS `zoom` 時之字寬量測已校正(R18);限制:只處理縮放(含鏡射)與 CSS `zoom`;祖先含旋轉者不校正(縮放比回 1,量得之外接框寬原樣快取,欄寬為無旋轉者之約 1 至 2 倍,不爆量亦不塌陷,與修前相同;旋轉 180 度即 `scale(-1)` 與未達約 0.06 度者仍校正),`skewX` 只還原其縮放部分;縮放比於量測當下讀取,其後縮放改變不影響已快取之字寬.
- 祖先為 `display: none` 或縮放為 0 時掛載:量不到寬度,此次不寫入字寬快取(修前會把 0 寫入快取而永久沿用,靜默錯誤),文字寬度以 0 計(欄寬只剩內距與排序圖示);祖先可見後須重新給予 `opt` 才會重新量測,元件**不自動重新量測**(待辦候選:於量測表由不可見轉為可見時自動重新量測,或提示;須另案裁示).

## 最近一次驗證

- 2026-12-17(Gitea 344 之 1.5:祖先元素帶 `transform` 縮放時之字寬量測,R18):全套 `npm test` 同指令(parallel)連跑 5 次(各 `155 passing`、0 failing、0 pending)與 `--no-parallel` 1 次(`155 passing (1m)`);另於複本目錄(src、dist、test 與必要相依之實體複本)平行與非平行各 1 次皆 155 passing;e2e-xform 單檔連跑 20 次各 11 passing;eslint(變更檔 10 個)0 problems.修前版(1.5 開工時之工作樹)疊上最終測試:XF1～XF10、VC13、VC14 共 12 案紅;外審後新增之旋轉防護(XF11、VC13 之旋轉案)對外審前版(無防護)2 案紅(VC13、XF11).mutcheck 機械變異(`viewCore.mjs` 之 `calcScaleX`/`unscaleWidth`)53 個:殺 51、存活 2(皆等價,證據見規則帳本 R18);dist 手工變異(`.vue` 之改動點)24 個:殺 20、存活 4(x/1 恆等、不可達之防禦、貼 1 之快取等價、讀取次序等價).既有欄寬不變:無祖先變形之 168 個預設逐欄欄寬 0 處不同(含旋轉、`skewX`、`skewY` 之 18 組亦與修前相同);有祖先縮放者修前最大差 288 px、修後 ≤ 1 px.dist umd 116,460 bytes、map 162,765 bytes.
- 2026-12-17(Gitea 344 之 1.1～1.4):全套 `npm test` 同指令(parallel)連跑 5 次(各 `142 passing`、0 failing、0 pending)與 `--no-parallel` 1 次(`142 passing (1m)`);另於複本目錄(src、dist、test 與必要相依之實體複本)平行與非平行各 1 次皆 142 passing;e2e-colwidth 單檔連跑 5 次各 18 passing、e2e-headtitle 單檔連跑 5 次各 7 passing;eslint(變更檔)0 problems;依賴 w-component-vue 2.5.107、wsemi 1.9.116(devDependencies:w-aggrid-vue 2.1.87、w-package-tools 1.1.41、w-package-tools-e2e 1.0.90);dist umd 115,678 bytes,umd 與 `.map` 不含建置機之絕對路徑.mutcheck 機械變異(viewCore、normalizeOpt)90 個:首跑殺 80、存活 10(皆補案後重跑全殺);dist 手工變異 35 個(`.vue` 之改動點,mutcheck 不產生):殺 33、存活 2(D06 等價、D20 不可達之防禦),細節見規則帳本 R15～R17 與經驗檔.
- `npm test` 不含建置:e2e 與 unit-diagSites 讀 `dist/w-smptable-vue.umd.js`,須先 `node toolg/gDistRollupComps.mjs`.

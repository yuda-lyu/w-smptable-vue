# w-smptable-vue 現況

本套件為以虛擬捲動呈現全部資料列並可排序之輕量Vue2表格元件.

## 功能與狀態

| 功能 | 狀態 | 規則 | 測試 |
|---|---|---|---|
| 虛擬捲動(只繪製可視範圍上下各 rowBuffer 列,上下撐高列) | 完成 | R1 | e2e-virtual EV1～EV6、unit-viewCore VC4 |
| 欄寬依全部列文字量測一次後固定;kpHeadWidth、min、max(isenum 判定)、autoFitColumn | 完成 | R2 | e2e-virtual EV1、EV4、EV5,unit-viewCore VC6、VC7、VC9,unit-normalizeOpt NO17 |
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
- 未支援 w-aggrid-vue 之過濾器、編輯、核選、拖曳、固定欄、置頂置底列、欄合併、貼上、上傳下載、tooltip slot、getApi.

## 最近一次驗證

- 2026-12-17:全套 `npm test`(parallel)連跑 3 次與 `--no-parallel` 1 次皆 114 passing、0 failing;eslint 0 problems;依賴 w-component-vue 2.5.107、wsemi 1.9.116(devDependencies:w-aggrid-vue 2.1.87、w-package-tools 1.1.41、w-package-tools-e2e 1.0.90);dist umd 112,753 bytes,umd 與 `.map` 不含建置機之絕對路徑;mutcheck 之機械變異 0 個(改動只有匯入與刪除),自訂變異 10 個全殺,dist 手工變異 9 個全殺,細節見規則帳本〈變異〉;`npm pack --dry-run` 68 檔,不含 `tmp/`、`test/_tmp/`、`CLAUDE*.md`.- `npm test` 不含建置:e2e 與 unit-diagSites 讀 `dist/w-smptable-vue.umd.js`,須先 `node toolg/gDistRollupComps.mjs`.

# w-smptable-vue 規則帳本

以規則為單位記載程式碼須長成什麼樣、由哪些測試釘住.測試一律 `npm test`(mocha parallel);單檔以原型根為工作目錄 `node node_modules/mocha/bin/mocha.js --no-parallel test/<檔> --timeout 180000`.

## R1 虛擬捲動

- 只繪製 `[s, e)` 之列:`s = max(0, floor(scrollTop / rowHeight) - rowBuffer)`,`e = min(n, ceil((scrollTop + clientHeight - headHeight) / rowHeight) + rowBuffer)`(`viewCore.calcVisibleRange`);上下撐高列高度為 `s * rowHeight` 與 `(n - e) * rowHeight`.
- 捲動以 requestAnimationFrame 節流;換排序、filterall 改變、rows 改變時捲回頂端.
- 測試:e2e-virtual EV1(5,000 列)、EV2(100,000 列)、EV3(rowHeight 24)、EV6(rowBuffer 0 與 3 之繪製範圍恰為可視列上下各 rowBuffer 列);unit-viewCore VC4.

## R2 欄寬

- 寬 = ceil(max(表頭文字寬 + 排序圖示, 儲存格最大文字寬)) + 內距與餘裕;`kpHeadWidth` 優先;`defHeadMinWidth`、`defHeadMaxWidth` 夾值;下限 10.依全部列(有 kpCellFormat 者用其結果)量測一次後固定;有效 kpHeadWidth 之欄不量測儲存格文字.
- 三個寬度鍵以 wsemi `isenum` 判定(有限數或十進位數字字串):`normalizeOpt` 讀取時(`rd.num`/`isenum`)與 `viewCore.calcColWidth`(fixed、min、max)兩處皆是;`Infinity`、`'0x10'`、`'1e400'` 視為未給.`measureWidths` 之 `isnum(c.fixedW)` 刻意不套(其值已經正規化,只為有限數或 null,兩判定等價).盤點:Grep `isnum\(|isenum\(` 於 `src/components`.
- `autoFitColumn`:合計不足容器寬時依比例放寬至恰等於容器寬(整數,餘數給末欄),不縮窄.
- 測試:e2e-virtual EV1、EV4、EV5;unit-viewCore VC6、VC7、VC9;unit-normalizeOpt NO17.

## R3 表頭

- `thead th` 為 sticky,下框線 `#e0e4e9`,捲動後表頭帶之像素不變.
- 測試:e2e-thead ET1.

## R4 排序

- 點擊循環依 `kpHeadSortingOrder` > `defHeadSortingOrder` > `['asc','desc',null]`;比較函數簽名 `(valueA, valueB, nodeA, nodeB, isInverted)`,nodeA、nodeB 為 `{ data: row }`;`'auto'` 為 w-component-vue 之 `autoComparator`(R14);`null` 同 ag-grid-community 31.3.4 之預設比較;相同者維持原序;比較拋錯視為相同並提示一次.
- 測試:e2e-sort ES1～ES5;unit-sortCore SC1～SC10 與 oracle 版本(ag-grid-community 31.3.4)之檢查(SC4、SC5 為 `'auto'` 之接線);e2e-compat EC-A1～EC-A3.

## R5 filterall

- 以 w-component-vue 之 `filterRowsByAll`(R14):各列全部值(lodash values,含 keys 以外之鍵)依序串接,以 wsemi `binstr` 判斷是否含整串(區分大小寫,不分割).
- 測試:e2e-empty EM2;e2e-compat EC-A1、EC-A4.

## R6 slot 與格式化

- `cell-render` 之 props 為 `{ value, valueFormatted, key, row }`(valueFormatted 僅於該欄有 kpCellFormat 時給予);`head-render` 為 `{ value, key }`.
- `kpCellFormat(value, key, row, null)` 回傳 null、undefined 時維持原值;拋錯時顯示原值並提示一次;排序與過濾依原值.
- 測試:e2e-slots SL1～SL4;e2e-console EC5.

## R7 事件

- click、dblclick:先 cell 後 row,傳 `(key, row)`,row 為原物件;點表頭不觸發;有 click 類回呼時列游標為 pointer.
- mouseenter、mouseleave:先 leave 後 enter、先 cell 後 row;row 之 key 為最初移入之欄;四個回呼皆傳深拷貝.
- 測試:e2e-events EE1～EE4.

## R8 空資料文字

- rows 為空顯示 `noRowsToShow`;rows 非空而 filterall 使顯示 0 列且 `showOverlayWhenFilteredEmpty` 為 true 時顯示 `noRowsToShowFiltered`;先查 `localeText`(只取自有屬性),再查 `language` 之內建字典(未知語系用 en),文字同 w-aggrid-vue.
- 測試:e2e-empty EM1～EM3;unit-getLangText GL1～GL4.

## R9 方法

- `getNowData()`:過濾後、未排序之列,只含 keys;`getDisplayData()`:依排序與顯示欄;`getDisplayDataKeys()`:顯示欄之 keys(扣除 kpHeadHide).
- 兩方法之各列以 w-component-vue 之 `pickRowsByKeys` 自深拷貝提取(R14):以自有鍵寫入、結果之原型為 `Object.prototype`;鍵名為 `'__proto__'` 時,列具該自有鍵者值保留,列不具者依 lodash `get` 取得列之原型、結果之該鍵為自有鍵且值為該原型(2026-12-17 起;原載「鍵遺失」為改前之本地版,值為物件或 null 時另改設原型).改結果之列不影響來源與另一方法之結果.`constructor`、`toString` 等其他 `Object.prototype` 之成員名,列不具該自有鍵者結果為繼承之函數(改前相同;w-component-vue 之取值規則,本套件未另設測試,2026-12-17 實算).
- 測試:e2e-empty EM4、EM5(`__proto__` 鍵之兩種列、keys 以外之鍵與缺鍵、深拷貝;以改前 dist 實跑為紅);e2e-compat.

## R10 opt 檢測與診斷

- opt 未給為 none;opt 非一般物件(原型須為 `Object.prototype` 或 null)、keys 非非空陣列、rows 非陣列時為 invalid,表格不更新;其餘鍵無效取預設.
- 讀取一律經 wsemi `getOptReader('w-smptable-vue', opt, { keys: OPT_KEYS })`;per-key 對照表(kpHead、kpRowStyle、localeText、sortInit 等)各自再以 getOptReader 讀.每鍵只讀一次(含回呼)、只讀自有屬性:繼承之鍵(含原型污染)視為未給;類別實例之 opt 或 per-key 物件之各鍵取預設.
- 無效值之提示(輸入參數之檢測機制 K3):只在 opt 自有之 `debug` 為 true 時(非布林視為 false)經 getOptReader 之出口輸出——有 funLog 時為 `funLog(msg, { fn, reason, key })`,否則 `console.warn(msg)`;訊息為 getOptReader 之格式 `[w-smptable-vue] invalid opt.<鍵>: must be <種類>`,後綴 `, using default <值>`、`, using the default` 或 `, ignored`,不含使用端之值;per-key 之鍵寫為 `<鍵>[<key>]`.去重由 getOptReader 負責(同一行程每鍵每種一次),本套件不另設去重表.opt 本身無效時讀不到 debug,不提示.
- 元件之 `height`(prop)之無效值沿用同一次讀取之 `warn('height', DESC_HEIGHT, '300')`,同出口、同去重;訊息之鍵為 `opt.height`(getOptReader 之格式只有 `opt.` 前綴).
- 診斷(使用端函數拋錯、總高超限、容器高未受限):每次套用以本次讀取之快照 `r.diagOpt`(自有之 logDetail、funLog)建一次 `getDiag(r.diagOpt, { safeKeys: ['colKey'] })`;funLog 收 `(label, safe, detail)`;logDetail 為 true 時 console 帶細節.
- 結果物件以自有屬性寫入(鍵為 `__proto__` 亦然,`Object.defineProperty`).
- 盤點:Grep `getOptReader\(` 於 `src/components/normalizeOpt.mjs` 應為 5 處呼叫;Grep `getDiag\(` 於 `src` 應為 1 處呼叫(applyNorm);Grep `console\.` 於 `src/components` 為 4 處,皆在 JSDoc 註解內(`WSmptableVue.vue` 之 `opt.debug` 說明、`getLangText.mjs` 之 2 個範例、`normalizeOpt.mjs` 之函數說明),程式碼中為 0 以 unit-diagSites DS2 之 AST 掃描為準(原載「應為 0」為文字搜尋之誤記,2026-12-17 實跑更正).
- 測試:unit-normalizeOpt NO1～NO28(NO12 每鍵只讀一次、NO14 一般物件與繼承之鍵、NO15 未開 debug 不提示、NO16 每種恰一則且再套用不重複、NO18 sortInit 只讀自有、NO19 per-key 每鍵一次、NO20 per-key 表之屬性描述、NO21 讀取鍵即拋錯之 Proxy、NO22 入口預讀之順序、NO23～NO28 對齊、排序方法、`warn`、有效值不提示、rowHeight 與 rowBuffer 之界線、sortInit 之 key 與 order);unit-diagSites DS0～DS3(掃描器自測、站點數、tag 與描述為常數);e2e-console EC1～EC10.

## R11 與 w-aggrid-vue 之相容

- 同一份 opt 給兩元件,三方法之結果、各欄 asc/desc/不排序之列序、filterall 之結果皆相同.
- 測試:e2e-compat EC-A1～EC-A4(oracle 為 devDependencies 之 w-aggrid-vue).

## R12 範例

- `src/App*.vue` 各範例可由 w-package-tools `parseVueCode` 解析,data 回傳含 keys、rows 之 opt.
- 千分位之範例以 `window.wsemi.cfinancial` 格式化(AppKpCellFormat、AppSlotCellRender),不自寫正規式;範例頁(`toolg/gExtractHtml.mjs` 之 head)與開發頁(`public/index.html`)皆載入 wsemi 之 umd(同姊妹 Vue 元件套件之寫法).
- 測試:unit-appExamples(AE1 千分位).

## R13 對齊、樣式與高度

- 表頭內容(排序鈕或靜態標籤)依 `kpHeadAlignH` > `defHeadAlignH` > `'center'` 於格內對齊;儲存格文字依 `kpCellAlignH` > `defCellAlignH` > `'center'`.
- `kpRowStyle` 各 key 之函數收該列該 key 之值,回傳物件依序合併為該列之 style(畫面可見,不被儲存格之底色蓋住);列高固定為 rowHeight.`kpColStyle` 各 key 之函數(無引數)回傳之 style 合併於該欄各儲存格.捲動後重用之列依新列重算.
- `height`:非負有限數(`isenum`)為 px;非空字串且 `CSS.supports('height', h)` 為真者照用為 CSS 高度;未給為 300px;其他值為 300px 並於 debug 時提示一次(R10).百分比相對於元件之根元素,須宿主給元件定高.
- 容器高未受限(版面計算後 `scrollHeight - clientHeight <= 1`、`clientHeight - 表格高 <= 1` 且 `clientHeight > window.innerHeight`)時虛擬捲動失效,提示 `LABEL_UNBOUNDED` 一次;每次套用 opt 重置.不由 height 之字串推論.
- 總高(列數 × 列高)超過 Chromium 元素高度上限 33,554,428 px 時提示 `LABEL_TOTAL_H` 一次;以 `{ rows, 列數, 列高 }` 為簽名,簽名不變不重複.
- 兩種狀態提示經 R10 之 getDiag,為模組常數之固定訊息.
- 測試:e2e-style ST1～ST3;e2e-console EC6～EC8;unit-normalizeOpt NO5、NO6、NO11(鍵之正規化).

## R14 與 w-aggrid-vue 重複之 4 個函數(擁有者 w-component-vue)

- 原載(2026-12-16):「`cvCellText`、`pickRowsByKeys`、`autoComparator`、`filterRowsByAll` 與其測試維持原狀(主責裁示,待跨套件抽提之裁定,見回饋 6);README 不宣稱 pickRowsByKeys 以自有屬性寫入.」→ 改為(2026-12-17,依使用者 2026-12-16 裁示「統一至 w-component-vue,由 w-component-vue 提供,使 w-smptable-vue 須依賴 w-component-vue」;w-component-vue 已提供,Gitea 1279):
- 4 個函數之擁有者為 w-component-vue,檔為 `w-component-vue/src/js/<名>.mjs`(每檔一函數、`export default`、不經其主入口);本套件以深層 default 匯入取用,`src` 內不得有本地實作或再匯出.w-component-vue 列於 `dependencies`(`^` 範圍).
- 站點全集(4 處匯入):`viewCore.mjs` 之 `cvCellText`(`getCellInfo` 內 2 處呼叫)、`sortCore.mjs` 之 `autoComparator`(`getComparator('auto')` 回傳之)、`WSmptableVue.vue` 之 `filterRowsByAll`(過濾 1 處)與 `pickRowsByKeys`(`getNowData`、`getDisplayData` 各 1 處).
- 盤點:Grep `w-component-vue/src/js/` 於 `src` 應為 4 處(上列);Grep `(function|let|const|var)\s+(cvCellText|pickRowsByKeys|autoComparator|filterRowsByAll)\b` 於 `src` 應為 0(同指令於改前之 src 為 4,指令有鑑別力;2026-12-17 實跑).
- 各函數本身之行為由 w-component-vue 之測試擁有,本套件不另設其專屬單元測試;本套件只測接線與經公開行為驗到者.與改前本地版對 1,815 組一般輸入對拍無差異(對拍工具先以 3 種變異自測有鑑別力),唯 `pickRowsByKeys` 之 `'__proto__'` 鍵不同(R9):列具該自有鍵者改為保留,列不具者結果多一個值為列之原型之自有鍵.
- w-aggrid-vue 2.1.87 仍用其本地之同名函數(未改接 w-component-vue).`cvCellText` 對函數、Symbol、`toJSON` 回傳 `undefined` 之物件,本套件為 `''`、w-aggrid-vue 2.1.87 為 `undefined`(2026-12-17 以兩者之原始碼對 16 組輸入實算,3 組不同);README〈與 w-aggrid-vue 重複之函數〉載明.
- 已知未處理(Gitea 1296,屬 w-component-vue):`filterRowsByAll` 之跨欄串接命中、`autoComparator` 對混合型別之比較非遞移.
- 測試:unit-sharedFuncs SF0～SF4(掃描器自測、匯入站點、無本地實作與再匯出、呼叫站點、依賴宣告與已安裝版);unit-viewCore VC10;unit-sortCore SC4、SC5;e2e-empty EM2、EM4、EM5;e2e-compat EC-A1～EC-A4.

## 變異

- 2026-12-16(opt 改經 getOptReader 之輪):主控 mutcheck 對改動行(normalizeOpt 全檔、viewCore 之 isenum 3 行)產生 436 個機械變異,首輪殺 407;存活 29 中 25 個補案後被殺(unit-normalizeOpt NO20～NO28:結果屬性之描述子、invalid 時 cfg 為 null、列舉拋錯、入口預讀之順序、對齊首項、函數值照用、warn 出口、rowHeight 界線、sortInit 首項),4 個判為等價(rd 之預設值 null → undefined:其後之 getOptReader 與 ownKeys/ownNames 對兩者處置相同;sortInit 之 rd 回傳值未被使用),以對 310 組輸入之對拍證明且對拍工具有鑑別力自測.
- 元件(.vue)之改動點 mutcheck 不產生變異,以手工變異 19 個(對建置後 dist 之壓縮碼以唯一錨點置換,跑 e2e-console、e2e-style)皆被殺:height 之 CSS.supports 與非負、hintHeight 於載入與變更時、提示之預設值、diag 取快照、未受限之三個條件與每次套用一次及其重置、總高之去重與簽名(列數、列高)、上限常數、ref="table"、safeKeys、hintState.
- 2026-12-17(4 個函數改由 w-component-vue 提供之輪):mutcheck 之機械模式對改動行為 0 個變異(改動只有匯入與刪除,無可變異之語法點;`[mutcheck] killed 0/0`),改以自訂變異 10 個皆被殺:viewCore 之顯示字串改為 `String`、改匯入他模組、改為本地包裝(VC2、VC10、SF1);sortCore 之 `'auto'` 改回預設比較、改為本地包裝、再匯出(SC4、SC5、SF2);元件之 pickRowsByKeys 改匯入他模組、filterRowsByAll 改為本地包裝、getNowData 不經 pickRowsByKeys(SF1、SF3).元件之改動點另以 dist 手工變異 9 個皆被殺(EM2、EM4、EM5);其中 3 個曾存活而補案:getNowData 不經 pickRowsByKeys(EM4 之列恰只有 keys 之鍵;補 EM5 之 keys 以外之鍵與缺鍵)、兩方法不深拷貝(外審指出後加入;補 EM5 之改結果不影響來源與另一方法).
- 本套件庫無 commit 時,mutcheck 於 `./tmp` 之一次性沙箱庫執行(基準 commit 為改前 src),見經驗檔.
- 前一輪:45 個變異(viewCore 7、sortCore 7、normalizeOpt 10、getLangText 1、元件 20)皆被測試殺死;無判為等價者(sort 穩定性下之 `return 0` 與原碼不可區分,已改用可觀察之 `b.i - a.i`).
- 曾存活而補測試者:getLangText 之 `kp[lang] || null`(補 GL3 之 `__proto__`、`constructor` 語系)、元件之可視高度減半(補 EV6 之 rowBuffer 繪製範圍)、移入移出之回呼未深拷貝(補 EE3 之 4 個回呼)、回呼改讀 opt 而非快照(補 NO12 之回呼讀取次數、NO14 之繼承回呼).
- 元件之變異須先重建 dist(e2e 之宿主頁載入 dist);`npm test` 不含建置,dist 不存在時 e2e 之 before 即拋錯並指示建置指令.

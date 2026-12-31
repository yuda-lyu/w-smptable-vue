# 規則帳本:資料

本檔為 `rulebook.md` 之分冊(2026-12-30 起,只搬移),總說明與索引見該檔.內文之「本檔」「上節」「下表」等為拆分前之說法,所引之條號與節依索引找到所在之檔.

## R4 排序

- 點擊循環依 `kpHeadSortingOrder` > `defHeadSortingOrder` > `['asc','desc',null]`;比較函數簽名 `(valueA, valueB, nodeA, nodeB, isInverted)`,nodeA、nodeB 為 `{ data: row }`;`'auto'` 為 w-component-vue 之 `autoComparator`(R14);相同者維持原序.
- `null`(預設比較):一欄內全為數字或全為字串(可含 null、undefined)者同 ag-grid-community 31.3.4 之預設比較.混有不同型別者(2026-12-30 起)取與輸入次序無關之全序,升冪為 null 與 undefined、數字(布林、日期、BigInt 與可轉為數字之字串)、其餘字串(依字元碼)、無法比較者(NaN、Symbol、無法轉為原始值之物件);ag-grid 之逐對比較於此非遞移,結果隨輸入次序而變,故不沿用.`toNumber` 只在為函數時呼叫.
- 比較結果之判定(含轉為數字)在 try 內:自訂比較拋錯、回傳無法轉為數字者,預設比較遇 Symbol 或無法轉為原始值之物件者,皆視為相同、每份 opt 提示一次,`sortChange` 照發.
- `sortInit.key` 依文字比對 `keys`(同各 per-key 物件,R10):數字與其文字視為同一欄,結果取 `keys` 內之值;兩者同在 `keys` 時取型別亦同者.
- `kpHeadSort` 為 false 只使表頭不可點擊,`kpHeadHide` 只使欄不顯示,兩者仍可為 `sortInit` 之依據(README 載明).
- 測試:e2e-sort ES1～ES6;unit-normalizeOpt NO33;unit-sortCore SC1～SC15 與 oracle 版本(ag-grid-community 31.3.4)之檢查(SC4、SC5 為 `'auto'` 之接線,SC10 為字面鍵名,SC11～SC13 為混合型別與無法比較之值);e2e-recalc RC10、RC12;e2e-compat EC-A1～EC-A3(各欄為單一型別).

## R5 filterall

- 以 w-component-vue 之 `filterRowsByAll`(R14)逐欄比對 `opt.keys` 各欄(含隱藏之欄)之顯示文字:任一欄含整串者保留(區分大小寫,不分割),不跨欄比對,keys 以外之鍵不比對、不讀取.範圍與文字同 w-aggrid-vue 2.1.109(2026-12-30 裁定;先前依序為各值串接、列之全部值逐一比對).
- 比對之文字與畫面同由 `getCellText`(`getCellInfo` 之 `text`)取得:有 `kpCellFormat` 者為其結果(回傳 `null`、`undefined` 者為原值),物件與陣列為其 JSON 文字.函數拋錯者該欄用原值,提示同顯示時(每份 opt 一次),不中斷過濾.
- prop 收字串與數字,數字以其文字比對;`null`、`undefined` 為未給;其他型別視為未給並於 debug 時提示一次(R10).判定集中於 `filterText`.
- 讀取列之某欄即拋錯者,該列之該欄視為空文字,其餘欄與其他列照常比對;由 `filterRowsByAll` 之 `onError` 回報,經 `logErrOnce` 每份 opt 提示一次,附欄位 key(`colKey`)與原錯誤.本套件不另包 `try/catch`(晚於 1.0.21;先前維持全部列).
- 盤點:Grep `filterRowsByAll\(` 於 `src` 應為 1 處(`filterRows`),其第三引數為 `{ keys: cfg.keys, getText, onError }`.
- 測試:e2e-empty EM2、EM6(比對範圍與文字)、EM7(格式化函數拋錯)、EM8(鍵名含 `.`);e2e-recalc RC2、RC2b、RC3、RC3b;e2e-compat EC-A1、EC-A4、EC-A5.

## R6 slot 與格式化

- `cell-render` 之 props 為 `{ value, valueFormatted, key, row }`(valueFormatted 僅於該欄有 kpCellFormat 時給予);`head-render` 為 `{ value, key }`.
- `kpCellFormat(value, key, row, null)` 回傳 null、undefined 時維持原值;拋錯時顯示原值並提示一次;過濾依其結果(R5),排序依原值.
- `head-tooltip` slot:見 R17(props 為 `{ value, key, order }`,文字設為表頭之原生 `title`).
- 測試:e2e-slots SL1～SL4;e2e-console EC5;e2e-headtitle HT1～HT7(R17).

## R8 空資料文字

- rows 為空顯示 `noRowsToShow`;rows 非空而 filterall 使顯示 0 列且 `showOverlayWhenFilteredEmpty` 為 true 時顯示 `noRowsToShowFiltered`;先查 `localeText`(只取自有屬性),再查 `language` 之內建字典(未知語系用 en),文字同 w-aggrid-vue.
- 測試:e2e-empty EM1～EM3;unit-getLangText GL1～GL4.

## R9 方法

- `getNowData()`:過濾後、未排序之列,只含 keys;`getDisplayData()`:依排序與顯示欄;`getDisplayDataKeys()`:顯示欄之 keys(扣除 kpHeadHide).
- 兩方法之各列以 w-component-vue 之 `pickRowsByKeys` 自深拷貝提取(R14):以自有鍵寫入、結果之原型為 `Object.prototype`;鍵名為 `'__proto__'`、`constructor`、`toString` 等 `Object.prototype` 之成員名時,列具該自有鍵者值保留,列不具者為 `''`(同其他缺鍵;w-component-vue 2.5.127 起,先前為列之原型或繼承之函數).改結果之列不影響來源與另一方法之結果.
- 依欄位 key 取列值一律經 w-component-vue 之 `getRowValue`(R14),故儲存格、`cell-render` 之 slot props、欄寬量測、排序、過濾、`kpRowStyle` 與兩方法對上列成員名之取值一致:列不具該自有鍵者為缺值(`undefined`,顯示 `''`).`src` 不匯入 lodash 之 `get`(2026-12-30 裁定;先前顯示、排序、`kpRowStyle` 用之而取得繼承之值).
- 欄位 key 為字面鍵名(晚於 1.0.21,隨 w-component-vue 2.5.128 起之 `getRowValue`、`filterRowsByAll`、`pickRowsByKeys`):含 `.`、`[` 者取列之同名欄位,列無該欄位即為缺值,不解析為路徑;以上各處與 `kpCellFormat` 所收之值皆同.
- 測試:e2e-empty EM4、EM5(`__proto__` 鍵之兩種列、keys 以外之鍵與缺鍵、深拷貝、畫面;以改前 dist 實跑為紅)、EM8(鍵名含 `.`:顯示、`kpCellFormat`、`kpRowStyle`、排序、過濾、三個方法);unit-viewCore VC17;unit-sortCore SC15;e2e-recalc RC14;e2e-compat EC-A6.

## R14 與 w-aggrid-vue 共用之 5 個函數(擁有者 w-component-vue)

- 原載(2026-12-16):「`cvCellText`、`pickRowsByKeys`、`autoComparator`、`filterRowsByAll` 與其測試維持原狀(主責裁示,待跨套件抽提之裁定,見回饋 6);README 不宣稱 pickRowsByKeys 以自有屬性寫入.」→ 改為(2026-12-17,依使用者 2026-12-16 裁示「統一至 w-component-vue,由 w-component-vue 提供,使 w-smptable-vue 須依賴 w-component-vue」;w-component-vue 已提供,Gitea 1279):
- 5 個函數(上列 4 個與 2026-12-30 加入之 `getRowValue`)之擁有者為 w-component-vue,檔為 `w-component-vue/src/js/<名>.mjs`(每檔一函數、`export default`、不經其主入口);本套件以深層 default 匯入取用,`src` 內不得有本地實作或再匯出.w-component-vue 列於 `dependencies`(`^` 範圍).
- 站點全集(7 處匯入):`viewCore.mjs` 之 `cvCellText`(`getCellInfo` 內 2 處呼叫)與 `getRowValue`(`getCellInfo` 1 處)、`sortCore.mjs` 之 `autoComparator`(`getComparator('auto')` 回傳之)與 `getRowValue`(`sortRows` 1 處)、`WSmptableVue.vue` 之 `filterRowsByAll`(過濾 1 處)、`getRowValue`(`kpRowStyle` 1 處)與 `pickRowsByKeys`(`getNowData`、`getDisplayData` 各 1 處).
- 盤點:Grep `w-component-vue/src/js/` 於 `src` 應為 7 處(上列);Grep `lodash-es/get` 於 `src` 應為 0(改前為 3);Grep `(function|let|const|var)\s+(cvCellText|getRowValue|pickRowsByKeys|autoComparator|filterRowsByAll)\b` 於 `src` 應為 0(改為由 w-component-vue 提供之前為 4,指令有鑑別力).
- 各函數本身之行為由 w-component-vue 之測試擁有,本套件不另設其專屬單元測試;本套件只測接線與經公開行為驗到者.與改前本地版對 1,815 組一般輸入對拍無差異(對拍工具先以 3 種變異自測有鑑別力),唯 `pickRowsByKeys` 之 `'__proto__'` 鍵不同(R9):列具該自有鍵者改為保留(此對拍為 2026-12-17 之版本;其後 w-component-vue 之變更見下).
- w-component-vue 2.5.127 之現況(2026-12-30 核):`filterRowsByAll` 逐欄比對(R5)、`autoComparator` 對混合型別為全序、`pickRowsByKeys` 對 `Object.prototype` 之成員名只認自有欄位(R9);原列為已知未處理之 Gitea 1296 兩項已由其修正.
- w-component-vue 2.5.129 之現況(2027-01-01 核):`getRowValue`、`pickRowsByKeys`、`filterRowsByAll` 之欄位 key 皆為字面鍵名,列為原始值時一律 `undefined`;`filterRowsByAll`、`pickRowsByKeys` 收 `onError`(讀取拋錯之欄視為空文字、`''`,每次呼叫至多回報一次).本套件用前者之 `onError`(R5);兩方法先深拷貝全列,拋錯發生於拷貝時,故不給後者.
- w-aggrid-vue 2.1.109 之 `cvCellText`、`autoComparator`、`filterRowsByAll` 亦由 w-component-vue 匯入;`pickRowsByKeys`、`getRowValue` 仍為其本地者,對 `Object.prototype` 之成員名之結果與本套件相同(EC-A6),README〈由 w-component-vue 提供之函數〉載明.
- 測試:unit-sharedFuncs SF0～SF5(掃描器自測、匯入站點與不匯入 lodash 之 `get`、無本地實作與再匯出、呼叫站點、依賴宣告與已安裝版、`filterRows` 交給 `filterRowsByAll` 之各引數);unit-viewCore VC10、VC17;unit-sortCore SC4、SC5、SC15;e2e-empty EM2、EM4～EM8;e2e-recalc RC3、RC14;e2e-compat EC-A1～EC-A6.

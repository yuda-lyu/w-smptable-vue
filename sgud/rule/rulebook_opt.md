# 規則帳本:設定與事件

本檔為 `rulebook.md` 之分冊(2026-12-30 起,只搬移),總說明與索引見該檔.內文之「本檔」「上節」「下表」等為拆分前之說法,所引之條號與節依索引找到所在之檔.

## R7 事件

- click、dblclick:先 cell 後 row,傳 `(key, row)`,row 為原物件;點表頭不觸發;有 click 類回呼時列游標為 pointer.
- mouseenter、mouseleave:先 leave 後 enter、先 cell 後 row;row 之 key 為最初移入之欄;四個回呼皆傳深拷貝.
- 離開事件由移入當時之 opt 之回呼接收,帶移入當時之列;停留中重新給予 opt、改變 `filterall`、排序時亦送出.
- 使用端之 9 種事件回呼一律經 `callFun` 呼叫:拋錯時提示一次(每種每份 opt),不中斷元件流程與同一動作之其他回呼.本元件無右鍵類回呼.
- 重建時先一次換齊 `filtered`、`view`、`n`、`rev` 與繪製範圍,最後才送離開事件(`setView`);回呼內同步更換 opt、銷毀元件、讀取方法皆得一致之狀態.
- 滑鼠移入之底色蓋過 `kpRowStyle` 之列底色(README 載明).
- 盤點:Grep `callFun\(` 於 `src/components/WSmptableVue.vue` 應為 7 處(`sortChange` 1、點擊與雙擊 4、`enterHover` 與 `leaveHover` 各 1);Grep `cfg\.(sortChange|(cell|row)(Click|DbClick|MouseEnter|MouseLeave))\(` 於 `src` 應為 0;另由 unit-diagSites DS3 以語法樹釘住 9 個名稱.
- 測試:e2e-events EE1～EE4;e2e-callbacks CB1～CB6;e2e-recalc RC12.

## R10 opt 檢測與診斷

- opt 未給(`null`、`undefined`)為 none:由有效改為未給時清空為初始之空白表格(欄、列、排序、快取皆還原,`genTableState`);[空白]指無欄、無列,顯示 `noRowsToShow` 之文字.opt 非一般物件(原型須為 `Object.prototype` 或 null)、keys 不合、rows 非陣列時為 invalid,表格不更新;其餘鍵無效取預設.
- keys 須為非空陣列且各項為字串(可為空字串)或數字,重複者照收;含其他型別(如 Symbol)者整份 opt 無效並提示.陣列之判定須 `Array.isArray` 與 wsemi `isarr` 皆成立(以 `Symbol.toStringTag` 偽裝者不收、不拋錯);`isSortingOrder`、`sortRows`、`vnodesText` 只用 `Array.isArray`.
- 讀取一律經 wsemi `getOptReader('w-smptable-vue', opt, { keys: OPT_KEYS, names: PROP_NAMES })`;per-key 對照表(kpHead、kpRowStyle、localeText、sortInit 等)各自再以 getOptReader 讀,一律給 `nested: true`(其鍵為欄位 key 等資料,欄位 key 為 `debug`、`funLog` 者不當成診斷選項);`sortInit.key` 依文字比對 `keys`(R4);13 種 per-key 項處置一致:值為 `null`、`undefined` 視為未給(不提示),不合者退回對應之 `def*` 或預設並提示(`kpHeadSortMethod` 須為函數或非空字串,否則用 `defHeadSortMethod`).每鍵只讀一次(含回呼)、只讀自有屬性:繼承之鍵(含原型污染)視為未給;類別實例之 opt 或 per-key 物件之各鍵取預設.
- 無效值之提示(輸入參數之檢測機制 K3):只在 opt 自有之 `debug` 為 true 時(非布林視為 false)經 getOptReader 之出口輸出——有 funLog 時為 `funLog(msg, { fn, reason, key })`,否則 `console.warn(msg)`;訊息為 getOptReader 之格式 `[w-smptable-vue] invalid opt.<鍵>: must be <種類>`,後綴 `, using default <值>`、`, using the default` 或 `, ignored`,不含使用端之值;per-key 之鍵寫為 `<鍵>[<key>]`.去重由 getOptReader 負責(同一行程每鍵每種一次),本套件不另設去重表.opt 本身無效時讀不到 debug,不提示.
- 元件之 `height`、`filterall`(prop)之無效值沿用同一次讀取之 `warn('height', DESC_HEIGHT, '300')`、`warn('filterall', DESC_FILTERALL, '\'\'')`,同出口、同去重;兩者非 `opt` 之鍵,以 `names`(`PROP_NAMES`)使訊息寫為 `invalid height: …`、`invalid filterall: …`,funLog 所收之 `key` 為 `height`、`filterall`.
- 診斷(使用端函數拋錯、總高超限、容器高未受限):每次套用以本次讀取之快照 `r.diagOpt`(自有之 logDetail、funLog)建一次 `getDiag(r.diagOpt, { safeKeys: ['colKey'] })`;funLog 收 `(label, safe, detail)`;logDetail 為 true 時 console 帶細節.
- 結果物件以自有屬性寫入(鍵為 `__proto__` 亦然),用 wsemi `setOwnKey`,不自寫.
- 盤點:Grep `Object\.defineProperty` 於 `src` 應為 0;Grep `getOptReader\(` 於 `src/components/normalizeOpt.mjs` 應為 5 處呼叫,其中 1 處帶 `names: PROP_NAMES`、其餘 4 處帶 `nested: true`(unit-diagSites DS2 釘住);Grep `getDiag\(` 於 `src` 應為 1 處呼叫(applyNorm);Grep `console\.` 於 `src/components` 為 4 處,皆在 JSDoc 註解內(`WSmptableVue.vue` 之 `opt.debug` 說明、`getLangText.mjs` 之 2 個範例、`normalizeOpt.mjs` 之函數說明),程式碼中為 0 以 unit-diagSites DS2 之 AST 掃描為準(原載「應為 0」為文字搜尋之誤記,2026-12-17 實跑更正).
- 測試:unit-normalizeOpt NO1～NO34(NO33 `sortInit.key` 依文字比對、NO34 欄位 key 為 `debug`、`funLog`、NO30 keys 之各項、NO31 `kpHeadSortMethod` 與 `kpHeadSort` 之退回、NO32 各 per-key 項之 `null`、`undefined`;NO29 為 `kpCellExtraWidth`,見 R16;NO12 每鍵只讀一次、NO14 一般物件與繼承之鍵、NO15 未開 debug 不提示、NO16 每種恰一則且再套用不重複、NO18 sortInit 只讀自有、NO19 per-key 每鍵一次、NO20 per-key 表之屬性描述、NO21 讀取鍵即拋錯之 Proxy、NO22 入口預讀之順序、NO23～NO28 對齊、排序方法、`warn`、有效值不提示、rowHeight 與 rowBuffer 之界線、sortInit 之 key 與 order);unit-diagSites DS0～DS3(掃描器自測、站點數、tag 與描述為常數;DS3 之 `rd.warn` 為 15 處〔其中 per-key 為 13 種〕、`logErrOnce` 為 10 處、`warnOpt` 為 2 處、`callFun` 之名稱為 9 種〔R7〕、`hintOnce` 為 1 處〔R15〕);e2e-console EC1～EC10;e2e-recalc RC1、RC2、RC2b、RC13(提示附欄位與原錯誤).

## R11 與 w-aggrid-vue 之相容

- 同一份 opt 給兩元件,三方法之結果、各欄 asc/desc/不排序之列序、filterall 之結果(字串與數字)、keys 含 `Object.prototype` 之成員名時之儲存格文字與方法結果皆相同(2.1.109 起);例外(README〈與 w-aggrid-vue 之差異〉載明):同一欄混有不同型別時之預設排序(R4).
- 測試:e2e-compat EC-A1～EC-A6(oracle 為 devDependencies 之 w-aggrid-vue).

## R12 範例

- `src/App*.vue` 各範例可由 w-package-tools `parseVueCode` 解析,data 回傳含 keys、rows 之 opt.
- 千分位之範例以 `window.wsemi.cfinancial` 格式化(AppKpCellFormat、AppSlotCellRender),不自寫正規式;範例頁(`toolg/gExtractHtml.mjs` 之 head)與開發頁(`public/index.html`)皆載入 wsemi 之 umd(同姊妹 Vue 元件套件之寫法).
- 測試:unit-appExamples(AE1 千分位).

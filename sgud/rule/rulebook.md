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
- 儲存格量測套用該欄 `kpColStyle`(R15)、儲存格最大文字寬另加 `kpCellExtraWidth`(R16):公式與限制見 R15、R16 與 README〈欄寬與 DOM 結構〉;祖先元素 `transform` 縮放下之逐字寬還原為版面寬度見 R18.
- 測試:e2e-virtual EV1、EV4、EV5;unit-viewCore VC6、VC7、VC9;unit-normalizeOpt NO17;e2e-colwidth CW1～CW16(R15、R16).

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
- `head-tooltip` slot:見 R17(props 為 `{ value, key, order }`,文字設為表頭之原生 `title`).
- 測試:e2e-slots SL1～SL4;e2e-console EC5;e2e-headtitle HT1～HT7(R17).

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
- 測試:unit-normalizeOpt NO1～NO29(NO29 為 `kpCellExtraWidth`,見 R16;NO12 每鍵只讀一次、NO14 一般物件與繼承之鍵、NO15 未開 debug 不提示、NO16 每種恰一則且再套用不重複、NO18 sortInit 只讀自有、NO19 per-key 每鍵一次、NO20 per-key 表之屬性描述、NO21 讀取鍵即拋錯之 Proxy、NO22 入口預讀之順序、NO23～NO28 對齊、排序方法、`warn`、有效值不提示、rowHeight 與 rowBuffer 之界線、sortInit 之 key 與 order);unit-diagSites DS0～DS3(掃描器自測、站點數、tag 與描述為常數;DS3 之 `rd.warn` 為 13 處〔其中 per-key 為 11 種〕、`logErrOnce` 為 7 處、`hintOnce` 為 1 處〔R15〕);e2e-console EC1～EC10.

## R11 與 w-aggrid-vue 之相容

- 同一份 opt 給兩元件,三方法之結果、各欄 asc/desc/不排序之列序、filterall 之結果皆相同.
- 測試:e2e-compat EC-A1～EC-A4(oracle 為 devDependencies 之 w-aggrid-vue).

## R12 範例

- `src/App*.vue` 各範例可由 w-package-tools `parseVueCode` 解析,data 回傳含 keys、rows 之 opt.
- 千分位之範例以 `window.wsemi.cfinancial` 格式化(AppKpCellFormat、AppSlotCellRender),不自寫正規式;範例頁(`toolg/gExtractHtml.mjs` 之 head)與開發頁(`public/index.html`)皆載入 wsemi 之 umd(同姊妹 Vue 元件套件之寫法).
- 測試:unit-appExamples(AE1 千分位).

## R13 對齊、樣式與高度

- 表頭內容(排序鈕或靜態標籤)依 `kpHeadAlignH` > `defHeadAlignH` > `'center'` 於格內對齊;儲存格文字依 `kpCellAlignH` > `defCellAlignH` > `'center'`.
- `kpRowStyle` 各 key 之函數收該列該 key 之值,回傳物件依序合併為該列之 style(畫面可見,不被儲存格之底色蓋住);列高固定為 rowHeight.`kpColStyle` 各 key 之函數(無引數)回傳之 style 合併於該欄各儲存格,量測欄寬時亦套用(R15).捲動後重用之列依新列重算.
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

## R15 欄寬量測套用 `kpColStyle`(Gitea 344 之 1.1)

- 儲存格文字寬之量測須套用該欄之 `kpColStyle`(顯示與量測用同一個 `getColStyle(c)`):以 Vue 自身之 vnode 與 patch 建出帶該 `style` 之 `<td>`(`vo.__patch__(undefined, vo.$createElement('td', { style }, [...]))`,與顯示之 `:style` 同一個 `updateStyle` 處理),置入量測表 `tr[ref=mtr]`,量完即移除;**不自行正規化 style**(camelCase、kebab-case、`!important`、`--x`、供應商前綴皆由 Vue 處理).
- 依字寬簽章分別快取:`getFontSig(getComputedStyle(量測 td 本身))`(`viewCore.FONT_SIG_PROPS` 共 35 個 kebab-case 屬性之 computed 值,以 `\u0000` 串接)與無樣式之量測 td(`host.parentNode`)比對;簽章取自 td 而非其內層 `div.wst-cell`:`zoom` 為非繼承之屬性,內層之 computed 值恆為 1,取內層則帶 `zoom` 之欄被判為同於無樣式而忽略其放大(外審指出,CW18 釘住);相同(如只改色)者共用無樣式之快取與元素,不同者各以簽章為鍵之快取(`st.cw.sig`).清單依據:CSS Fonts 4(`font` 簡寫與其 longhand)、CSS Text 3 與 4(間距、轉換)、CSS Writing Modes,及 Chromium 之 `zoom`、`-webkit-text-security`、`text-size-adjust`;並以本機 Chromium 對全部 computed 屬性逐一設值實測,單獨改變文字寬度者皆在表內(e2e-colwidth CW8、unit-viewCore VC11 之必含清單 16 項).
- `transform`、`scale`、`rotate` 不改變版面寬度而量測取 `getBoundingClientRect`(含變形),故於量測用 td 以 `style.setProperty(p, 'none')`(不帶 priority)取代其內嵌宣告,含帶 `!important` 者(CW5).
- `kpColStyle` 函數於量測時每欄多呼叫一次(經 `getColStyle`,拋錯同顯示:提示一次、樣式忽略);回傳空物件、null 或非物件者以無樣式量測.vnode 建立失敗(`__patch__` 不可用或拋錯)時該欄以無樣式量測,並以 `hintOnce('[w-smptable-vue] opt.kpColStyle is not applied when measuring column width', { colKey })` 提示一次(不含錯誤文字).
- 限制(量測不計入,README〈欄寬與 DOM 結構〉載明):儲存格盒模型(padding、border、margin、width、min/max-width)與 `display`;`cell-render` slot 於文字外另繪之內容(用 `kpCellExtraWidth`,R16);量測後才改變之 `kpColStyle` 回傳值與才載入之網頁字型;與瀏覽器對整段文字之量法可有小於 1 px 之差(欄寬已留 2 px 餘裕).
- 已知不修(外審 #4):`kpColStyle` 回傳之物件若列舉(`ownKeys`)會拋錯(如惡意 Proxy),`mountMeasureBox` 之 `Object.keys` 在 try 之外而拋出;顯示用之 Vue `:style` 處理同樣會拋,只加固量測亦無法使表格可用,故不處理.`zoom` 放大文字寬度而計入(CW18),其使儲存格內距一併放大之部分不計入(同盒模型之限制).
- 不變:`opt` 套用為同步契約,`await vm.$nextTick()` 後欄寬已定(量測不依賴下一個 tick;以 Vue 之反應式 `:style` 加 `$nextTick` 量測會使 `await $nextTick()` 看到舊欄寬,e2e-colwidth CW6 釘住);未給 `kpColStyle` 或只改色者之欄寬與改前逐欄相同(只改色者 CW3 釘住;未給者以改前改後同一宿主頁、同一組預設逐欄對拍,見經驗檔).
- 測試:e2e-colwidth CW1(字級、字距、字重、字型、font 簡寫、大小寫轉換套用於量測,欄寬 = 顯示文字寬 + 內距、不截字;量測後量測列只留無樣式之一格)、CW2(kebab-case、`!important`、`--x`、供應商前綴)、CW3(只改色、底色、底線者共用字寬快取,影響字寬者另有快取)、CW4(函數拋錯與非物件之回傳視為未給)、CW5(於影響字寬之樣式上再加 transform、scale、rotate,量測取消變形,欄寬同只有字寬樣式者;變形須與影響字寬之樣式併用,量測才改用帶樣式之量測元素)、CW6(同步契約;重新量測後量測列只留一格)、CW7(`__patch__` 不可用之退路與提示一次)、CW8(簽章涵蓋本機 Chromium 全部 computed 屬性中單獨改變文字寬度者)、CW15、CW16(量測表同為 `table.wst-table` 之 DOM 結構與宿主樣式同時作用於量測與顯示,README〈欄寬與 DOM 結構〉之守門)、CW17(同簽章之各欄共用一份快取且含各欄之字元;空物件不建量測 td;每個有樣式之欄恰建一次)、CW18(`zoom` 之欄依放大後之文字寬量測);unit-viewCore VC11(getFontSig);unit-diagSites DS3(`hintOnce` 為 1 處、字面常數).
- 盤點:Grep `getColStyle` 於 `src/components/WSmptableVue.vue` 應為 3 處(定義 1、呼叫 2:`mountMeasureBox` 與顯示);Grep `__patch__` 於 `src` 應為 1 處(`mountMeasureBox`);Grep `getFontSig` 於 `src/components/WSmptableVue.vue` 應為 1 處匯入與 2 處呼叫(`measureChars`),定義於 `viewCore.mjs`(2026-12-17 實跑).

## R16 `opt.kpCellExtraWidth`(Gitea 344 之 1.2)

- 各欄儲存格額外寬度(px),對照表 `{ [key]: 非負有限數或十進位數字字串 }`;以 `isenum(v, { min: 0 })` 判定:接受 `0`、`'12'`、`' 12 '`、`'.5'`、`'1e2'`、`'-0'`;拒絕 `-1`、`''`、`'0x10'`、`Infinity`、`'1e400'`、`NaN`、非數字.預設 0;無效取 0.
- 無效值之提示經 R10 之 getOptReader:`rd.warn('kpCellExtraWidth[<key>]', 'a non-negative number', '0')`,訊息 `[w-smptable-vue] invalid opt.kpCellExtraWidth[<key>]: must be a non-negative number, using default 0`,不含使用端之值;`null`、`undefined` 視為未給(不提示).對照表本身非一般物件取預設 `{}` 並提示一次;只讀自有屬性.
- 只加於**儲存格最大文字寬**:`ceil(max(表頭文字寬 + 排序圖示, 儲存格最大文字寬 + extra)) + 20 + 2`;不加於表頭文字寬;有有效 `kpHeadWidth` 之欄(不量測)不加;rows 為空不加(`measureWidths` 內 `ts.length > 0` 才加).
- 與 `defHeadMaxWidth`、`defHeadMinWidth` 之夾值順序不變(先加再夾);不改 `kpHeadWidth` 之優先.
- 測試:unit-normalizeOpt NO11、NO16、NO20、NO22、NO26、NO29(NO29:未給、有效值、23 種無效值各恰一則固定訊息且不含值、null 與 undefined 靜默、非物件、拋錯存取器、未開 debug 靜默);e2e-colwidth CW9(+30 精確、`'12'` 精確、0.999 → +1、0.001 → +0;未給或 0 者同無額外寬)、CW10(只加於儲存格文字寬、不加於表頭寬)、CW11(`cell-render` 於文字外另繪 40 px 長條,以額外寬補足而不截斷)、CW12(無效值取 0、opt 整體非一般物件亦同)、CW13(有 `kpHeadWidth` 之欄與無資料列不加)、CW14(`opt.debug` 時無效值經診斷出口提示一次、固定詞彙不含值,有效值不提示).

## R17 `head-tooltip` slot(Gitea 344 之 1.3)

- 介面名稱同 w-aggrid-vue 之 `head-tooltip` slot(w-aggrid-vue 2.1.87 之 slot props 為 `{ value, key }`;`kpHeadTooltip` 之 opt 鍵已於其內移除、改以 slot);**不設 `opt.kpHeadTitle`**.本套件 props 為 `{ value, key, order }`(`order` 為該欄目前排序 `'asc'`、`'desc'`,未排序為 `null`).
- 取 slot 回傳之 vnode 內各非空文字節點(trim 後),以換行相接,元素與樣式不保留,設為表頭按鈕(可排序之欄)或靜態標籤(不可排序之欄)之原生 `title`;文字為空時不設 `title`.不顯示 HTML 提示框(與 w-aggrid-vue 之差異,README 載明).`viewCore.vnodesText` 略過註解節點與元件節點,遞迴深度上限 200.
- 排序改變時重新取得(模板內以 `getHeadTitle(c)` 呼叫,響應 `st` 之排序狀態).
- slot 拋錯:`logErrOnce('[w-smptable-vue] head-tooltip slot threw, no title is shown', err, { colKey })`(每次套用一次,只送 `colKey` 與 `errType`,console 路徑不含錯誤文字;錯誤文字只經 `funLog` 之細節通道),不設 `title`.
- 不影響欄寬與量測表之結構(量測表內不含 `title`;e2e-headtitle HT7).
- 測試:e2e-headtitle HT1～HT7(HT1 預設循環之 order 與文字、HT2 不可排序與自訂循環與 sortInit、HT3 空與空白與無 slot、HT4 多節點、HT5 拋錯、HT6 與 `head-render` 並用、HT7 欄寬不變);unit-viewCore VC12;unit-diagSites DS3(`logErrOnce` 為 7 處).
- 盤點:Grep `head-tooltip` 於 `src/components/WSmptableVue.vue`:`$scopedSlots['head-tooltip']` 讀取 1 處(`getHeadTitle`)、模板 `:title="getHeadTitle(c)"` 2 處(2026-12-17 實跑).

## R18 欄寬量測不受祖先 `transform` 縮放影響(Gitea 344 補充)

- 成因:逐字寬度取自 `span.getBoundingClientRect().width`(`fillChars`),其值含祖先元素之 `transform` 縮放(如縮放過場中之對話框,`transform: scale(0.2 → 1)`);掛載當下取得過小之字寬並永久快取於 `$_st.cw`,欄寬因而偏小.版面尺寸(`offsetHeight`、`clientWidth`、`offsetWidth`)不受 transform 影響,故只有 `fillChars` 須校正.
- 作法(校正比值,同一條路徑):量測表 `.wst-measure` 內、量測 td **之外**置一參考元素 `div.wst-measure-ref`(CSS `position: absolute; left: 0; top: 0; width: 1000px; height: 0`);`fillChars` 於寫入快取前以 `getScaleX()` 取水平縮放比 `k = calcScaleX(ref.getBoundingClientRect().width, ref.offsetWidth)`,每字之寬寫入 `unscaleWidth(rect 寬, k)`(`viewCore.mjs`).th、td、無樣式與依簽章分別快取之量測皆經 `measureChars`/`mountMeasureBox` 之同一個 `fillChars`,無第二條路徑(R15).
  - `calcScaleX(rectW, layoutW, rectH = 0)`:版面寬非正有限數回 `null`;**旋轉偵測**:參考元素版面高為 0,純縮放、鏡射、CSS `zoom` 下其矩形高恆為 0,矩形高不為 0 代表祖先含旋轉(旋轉 θ 時矩形寬 = `1000·|cosθ|`、矩形高 = `1000·|sinθ|`,依矩形寬還原使欄寬在 θ → 90 度時爆量〔89 度為無旋轉者之約 70 倍〕、等於 90 度時矩形寬為 0 而塌陷),`rectH > 1e-3 · rectW`(含 `rectW` 為 0 而 `rectH` 為正者)回 `1`(不校正,量得之寬同未校正,欄寬有限且為無旋轉者之約 1 至 2 倍);矩形寬非正有限數回 `null`;`|k − 1| < 1e-6` 回 `1`;否則回 `rectW / layoutW`.`unscaleWidth(w, k)`:`k === 1` 回原值(未縮放者之快取值與修前逐位元相同,不經除法),否則 `w / k`.
  - `null`(祖先 `display: none` 或縮放為 0,矩形與版面寬皆為 0)時**不寫入字寬快取**(修前會將 0 寫入快取而欄寬只剩內距);祖先可見後重新給予 `opt` 即重新量測.元件不自動重新量測(已知缺口,見狀態).
  - 參考元素置於量測 td 之外:td 自身之 `zoom`(`kpColStyle`,改變文字寬度,計入,R15)不被參考元素之比值抵銷;td 自身之 `transform`、`scale`、`rotate` 仍由 R15 之 `setProperty(p, 'none')` 取消.祖先之 CSS `zoom`(Chromium)亦以同一比值還原;祖先 `zoom: 0.5` 加 `transform: scale(2)` 之比值為 1(二者抵消為真實之顯示尺寸 = 版面尺寸).
- 不取之作法:①整數 `offsetWidth` 逐字加總(取整誤差累加);②canvas `measureText`(第二條路徑,且無法複製 `font-variant-numeric`、`zoom`、`text-transform` 等之處理);③縮放改變時清除快取(掛載當下即錯,其後未必有事件);④於量測容器施反向縮放(s = 3.3 時較差且較複雜);⑤將還原值取整到 1/64(實測 111 個字元中 4 個被錯誤吸附,較不取整更差).
- 精度(Chromium 159 headless shell 實測):變形後之矩形寬有至多約 1/128 px 之雜訊(位於 `left: -99999px` 之浮點精度與 1/256 之量化);還原後每字與無縮放者之差約在 0.01 px 內;縮放 0.0001、0.0003、0.0005、0.001、0.002、0.005、0.01、0.02、0.05、0.1、0.15、0.2、0.3、0.5、3、5、10 下之欄寬與無縮放者至多差 1 px(`CELL_SLACK` 2 px 餘裕使儲存格不截字).
- 限制(README〈欄寬與 DOM 結構〉載明):只處理縮放(含鏡射)與 CSS `zoom`;祖先含旋轉者不校正(縮放比回 1,量得之外接框寬原樣快取,欄寬有限但不準確,Chromium 實測為無旋轉者之 1 至 2.1 倍;旋轉並縮放者之縮放部分亦不還原;旋轉 180 度即 `scale(-1)`、旋轉未達約 0.06 度〔矩形高對矩形寬之比 ≤ 1e-3〕者仍校正);斜切 `skewX` 不使矩形高不為 0,只還原其縮放部分(斜切之外接框誤差不校正,與修前相同),`skewY` 不影響寬度;參考元素之版面寬以 `offsetWidth`(整數)讀取,其 CSS 寬度須為整數 px(預設 1000 px;小數 px 之寬使縮放比有約 1/寬之相對誤差,宿主不應覆寫);縮放比於量測當下讀取,其後縮放改變不影響已快取之字寬;`$refs.mref` 不存在時 `getScaleX` 回 1(不可達之防禦:參考元素為模板之靜態節點,與量測 host 同在,host 存在才會走到;方向同修前之未校正).
- 測試:e2e-xform XF1(靜態縮放 0.2、0.37、0.5、0.8、1.5、2.5 下之欄寬 = 由顯示中之 DOM 獨立算出之預期 ±1,且 = 無縮放 ±1;極小縮放 0.0005、0.001、0.01〔參考元素矩形寬 ≤ 1 px 者〕只比對無縮放 ±1)、XF2(非等比與鏡射縮放加 `af=1`)、XF3(`cs=font` 之字寬樣式〔字級、字距、字重、字型、大小寫〕與 `cs=xform`〔量測用儲存格自身之 `transform`、`scale`、`rotate`,不改變版面寬度,仍被取消〕各與祖先縮放並用,欄寬同無祖先縮放者)、XF4(儲存格自身之 `zoom`〔`cs=zoom`,改變文字寬度,不被參考元素之比值抵銷〕加祖先縮放 0.5、0.25、2 等於只有 zoom,不同於只有祖先縮放者)、XF5(過場中途〔paused 動畫之縮放 0.4〕掛載,後以縮放 1 重新給 opt 與新開頁相同)、XF6(實際 200 ms 之 CSS 縮放動畫〔`fill-mode: both`〕,以 initScript 記錄首次量測時祖先縮放 < 0.9 且該動畫存在〔驗掛載當下祖先為縮放狀態,不主張動畫時鐘已大於 0〕,動畫 `finished` 後之欄寬同無縮放)、XF7(`scale(0)` 與 `display: none`:快取皆空;顯示後重新給 opt 同無縮放)、XF8(祖先 CSS `zoom` 0.5、2、1.3 與 `zoom: 0.5` 加 `scale(2)`:`getScaleX()` = 比值,欄寬同無縮放、儲存格不截字)、XF9(`.wst-measure-ref` 恰一個、版面寬 1000、高 0、絕對定位、`table.wst-table` 仍只有一個、不在捲動容器內)、XF10(縮放比由參考元素之矩形寬對其 `offsetWidth` 之比求得,兩者皆於量測當下讀取:宿主以 inline style 將參考元素寬改為 400 px,祖先 `scale(0.5)` 下量測新字元之欄寬同無縮放)、XF11(外審 #1 之補案:祖先 `rotate` 10、45、80、89、90、91、135 度:`getScaleX()` 為 1、欄寬為無旋轉者之 0.9 至 3 倍內、重新量測亦同;`rotate(30deg) scale(0.5)` 為 1;`rotate(180deg)` 與 `scale(0.5) rotate(0.01deg)` 欄寬同無祖先變形);unit-viewCore VC13(calcScaleX:縮放列表、寬度小於等於 1 之有效值、1e-6 界線、各種非正有限數、旋轉 1～170 度與 90 度〔矩形寬為 0〕回 1、矩形高對矩形寬之比 1e-3 之界線、矩形高非有限數不視為旋轉)、VC14(unscaleWidth:`k === 1` 原值含 -0 與 NaN、0.5、2、2.5、與 calcScaleX 串接).
- 對拍(2026-12-17,`tmp` 腳本,修前版 = Gitea 344 之 1.1～1.4 完成時之工作樹):無祖先 transform 之 168 組宿主預設(各 `p` 預設 × 欄 slot × `af`、`n`/`w` 變體、`cs=*` 各組、`css=big`、`xw`、`ht`,及祖先帶 `transform: none`、translate、opacity、relative 定位者)欄寬、表頭、基準寬度與全部字寬快取(th、td、sig)逐項相同(0 差異);帶祖先縮放者(0.2、0.5、1.5、暫停之 0.4,含與不含 `cs=font`)修前與無縮放之差達 288 px,修後 ≤ 1 px;對拍腳本先以修前對修前自測決定性.
- 盤點(2026-12-17 實跑):Grep `[a-z\]]\.getBoundingClientRect\(\)` 於 `src` 應為 2 處(皆在 `WSmptableVue.vue`:`fillChars` 之逐字寬 1、`getScaleX` 之參考元素 1;其餘出現者為註解);Grep `getScaleX` 於 `src` 應為 2 處(定義 1、`fillChars` 呼叫 1);Grep `(calcScaleX|unscaleWidth)\(` 於 `WSmptableVue.vue` 應為 2 處(各 1 個使用);Grep `^function (calcScaleX|unscaleWidth)\(` 於 `viewCore.mjs` 應為 2 處;Grep `wst-measure-ref` 於 `WSmptableVue.vue` 應為 2 行(模板 1、CSS 1).指令有鑑別力:修前之 src 無 `getScaleX`、`calcScaleX`、`unscaleWidth`、`wst-measure-ref`(各為 0).旋轉防護(外審 #1 後)之盤點:Grep `rectH` 於 `viewCore.mjs` 應為 3 行(JSDoc 參數、函數參數、判定各 1)、Grep `rc\.height` 於 `WSmptableVue.vue` 應為 1 處(傳入矩形高);外審當時之版本二者皆為 0,上列 5 組指令於防護加入後複跑,命中數不變(2、2、2、2、2).

## 變異

- 2026-12-16(opt 改經 getOptReader 之輪):主控 mutcheck 對改動行(normalizeOpt 全檔、viewCore 之 isenum 3 行)產生 436 個機械變異,首輪殺 407;存活 29 中 25 個補案後被殺(unit-normalizeOpt NO20～NO28:結果屬性之描述子、invalid 時 cfg 為 null、列舉拋錯、入口預讀之順序、對齊首項、函數值照用、warn 出口、rowHeight 界線、sortInit 首項),4 個判為等價(rd 之預設值 null → undefined:其後之 getOptReader 與 ownKeys/ownNames 對兩者處置相同;sortInit 之 rd 回傳值未被使用),以對 310 組輸入之對拍證明且對拍工具有鑑別力自測.
- 元件(.vue)之改動點 mutcheck 不產生變異,以手工變異 19 個(對建置後 dist 之壓縮碼以唯一錨點置換,跑 e2e-console、e2e-style)皆被殺:height 之 CSS.supports 與非負、hintHeight 於載入與變更時、提示之預設值、diag 取快照、未受限之三個條件與每次套用一次及其重置、總高之去重與簽名(列數、列高)、上限常數、ref="table"、safeKeys、hintState.
- 2026-12-17(4 個函數改由 w-component-vue 提供之輪):mutcheck 之機械模式對改動行為 0 個變異(改動只有匯入與刪除,無可變異之語法點;`[mutcheck] killed 0/0`),改以自訂變異 10 個皆被殺:viewCore 之顯示字串改為 `String`、改匯入他模組、改為本地包裝(VC2、VC10、SF1);sortCore 之 `'auto'` 改回預設比較、改為本地包裝、再匯出(SC4、SC5、SF2);元件之 pickRowsByKeys 改匯入他模組、filterRowsByAll 改為本地包裝、getNowData 不經 pickRowsByKeys(SF1、SF3).元件之改動點另以 dist 手工變異 9 個皆被殺(EM2、EM4、EM5);其中 3 個曾存活而補案:getNowData 不經 pickRowsByKeys(EM4 之列恰只有 keys 之鍵;補 EM5 之 keys 以外之鍵與缺鍵)、兩方法不深拷貝(外審指出後加入;補 EM5 之改結果不影響來源與另一方法).
- 2026-12-17(Gitea 344 之 1.1～1.4 之輪):主控 mutcheck 機械模式對改動行(viewCore、normalizeOpt;`.vue` 不產生變異)90 個變異,首跑殺 80、存活 10(皆 viewCore:`getFontSig` 之 join 分隔符、`vnodesText` 之深度界線與巢狀元素之取法),補 VC11、VC12 後重跑 10/10 殺.元件之改動點以 dist 手工變異 35 個(對壓縮碼以唯一錨點置換,逐項跑全套,以 sha256 回驗還原):殺 33,存活 2——D06(額外寬逐格加與加於最大值數學等價)、D20(量測元素 `firstChild` 判定之防禦,Vue 依 children 建立必有 `firstChild`,不可達).首跑曾存活而補案者:同簽章共用快取(D14)與空物件不建量測元素(D15)補 CW17、量測元素量後移除(D25)補 CW1、CW6 之 `measureRowCells`、取消 transform、scale、rotate(D21～D23)補 CW5(須併用字寬樣式才會用到量測元素)、簽章取自量測 td 本身(D40;外審發現 `zoom` 之缺陷)補 CW18.
- 2026-12-17(Gitea 344 補充之輪,R18):主控 mutcheck 機械模式對 `viewCore.mjs` 之 `calcScaleX`、`unscaleWidth`(第 77～106 行)36 個變異,首跑殺 32、存活 4:M006、M011(矩形寬與版面寬之判定 `> 0` 改 `> 1`,即寬度小於等於 1 之案)補 VC13 後被殺;M024(`|k − 1| < 1e-6` 之 `<` 改 `<=`)等價——k 在 [0.5, 2] 時 k − 1 為精確差、恆為 2^-53 之整數倍,而 1e-6 之雙精度值非其整數倍,兩者不可能恰相等(`node -p "(1e-6 / 2**-53) % 1"` 得非 0);M034(`k === 1` 改 `k === 0`)等價——IEEE 754 除以 1 為恆等(`Object.is(w / 1, w)` 對 0、-0、NaN、±Infinity、次正規數與一般值皆真).補案後 `--rerun` 殺 34/36.`.vue` 之改動點以 dist 手工變異 18 個(對壓縮碼之唯一錨點置換,逐一跑 e2e-xform,以 sha256 回驗還原):殺 14,存活 4 為 D03(同 M034)、D09(`$refs.mref` 不存在時之防禦,不可達)、D11(不將近 1 者歸 1;e2e 層之差異小於相對 1e-6、不改變欄寬,單元層同一行之變異由 VC13 殺)、D18(取縮放比與 `appendChild` 之先後互換);首輪存活而補案者:D08(`offsetWidth` 改常數 1000,補 XF10)、D17(`e>0` 改 `e>1`,補 XF1 之極小縮放).
- 2026-12-17(Gitea 344 補充之輪外審 #1 後,旋轉防護,R18):主控 mutcheck 對 `viewCore.mjs` 之 `calcScaleX`、`unscaleWidth`(第 78～111 行)53 個機械變異,首跑殺 51、存活 2(M041 為 `|k − 1| < 1e-6` 之 `<` 改 `<=`、M051 為 `k === 1` 改 `k === 0`,皆等價,證據同上之 M024、M034,指令複跑結果同:`(1e-6 / 2**-53) % 1` 得 0.7409915924072266、`Object.is(w / 1, w)` 對 8 值皆真);旋轉判定新增之 11 個變異(M021～M031:整式取反、比較與界線、常數 1e-3 改 1.001 與 -0.999、`&&` 改 `||`、`isFinite` 取反與參數改 undefined、回傳值改 2、0、undefined)皆由 VC13 殺.`.vue` 之改動點以 dist 手工變異 24 個(最終 dist,sha256 `fa9a80c6…774d`,逐一跑 e2e-xform 11 案,以 sha256 回驗還原):殺 20,存活 4(D03、D09、D11、D18,判定同前,另跑 42 案仍存活);新增之 D19～D24(不傳矩形高、改傳矩形寬、旋轉時回 null、移除旋轉判定、比值改 0.5、版面寬非正時回 1)皆被殺,其中 D19、D21、D22、D23 由 XF11 殺,D20 由 XF1 等殺,D24 由 XF7 殺.曾缺之測試:旋轉(外審指出;補 XF11 與 VC13 之旋轉案).
- 本套件庫無 commit 時,mutcheck 於 `./tmp` 之一次性沙箱庫執行(基準 commit 為改前 src),見經驗檔.
- 前一輪:45 個變異(viewCore 7、sortCore 7、normalizeOpt 10、getLangText 1、元件 20)皆被測試殺死;無判為等價者(sort 穩定性下之 `return 0` 與原碼不可區分,已改用可觀察之 `b.i - a.i`).
- 曾存活而補測試者:getLangText 之 `kp[lang] || null`(補 GL3 之 `__proto__`、`constructor` 語系)、元件之可視高度減半(補 EV6 之 rowBuffer 繪製範圍)、移入移出之回呼未深拷貝(補 EE3 之 4 個回呼)、回呼改讀 opt 而非快照(補 NO12 之回呼讀取次數、NO14 之繼承回呼).
- 元件之變異須先重建 dist(e2e 之宿主頁載入 dist);`npm test` 不含建置,dist 不存在時 e2e 之 before 即拋錯並指示建置指令.

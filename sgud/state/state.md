# w-smptable-vue 現況

本套件為以虛擬捲動呈現全部資料列並可排序之輕量Vue2表格元件.

## 功能與狀態

| 功能 | 狀態 | 規則 | 測試 |
|---|---|---|---|
| 虛擬捲動(只繪製可視範圍上下各 rowBuffer 列,上下撐高列) | 完成 | R1 | e2e-virtual EV1～EV6、unit-viewCore VC4 |
| 欄位 key 一律為字面鍵名(含 `.` 者取列之同名欄位,不解析為巢狀路徑),儲存格、`kpCellFormat`、`kpRowStyle`、排序、過濾與三個方法一致;晚於 1.0.21 | 完成 | R9、R14 | e2e-empty EM8、unit-sortCore SC10 |
| 欄寬依全部列文字(依顯示之空白規則)量測一次後固定;kpHeadWidth、min、max(isenum 判定)、autoFitColumn(每欄不縮) | 完成 | R2 | e2e-virtual EV1、EV4、EV5,unit-viewCore VC6、VC7、VC9、VC15、VC16,unit-normalizeOpt NO17,e2e-recalc RC7、RC11 |
| 網頁字型載入完成後重新量測欄寬;字寬快取於每次套用 opt 換新 | 完成 | R2 | e2e-recalc RC5、RC5b、RC6 |
| 欄寬量測套用該欄 `kpColStyle`(Vue 自身之 vnode/patch 建量測 td、依 `FONT_SIG_PROPS` 簽章分別快取、transform 類取消;建立失敗退為無樣式並提示一次;Gitea 344 之 1.1) | 完成 | R15 | e2e-colwidth CW1～CW8、CW15～CW18,unit-viewCore VC11,unit-diagSites DS3 |
| `opt.kpCellExtraWidth`(各欄儲存格額外寬度,只加於儲存格最大文字寬;無效取 0;Gitea 344 之 1.2) | 完成 | R16 | unit-normalizeOpt NO29,e2e-colwidth CW9～CW14 |
| `head-tooltip` slot(props `{ value, key, order }`,文字設為表頭之原生 `title`;拋錯提示一次;Gitea 344 之 1.3) | 完成 | R17 | e2e-headtitle HT1～HT7,unit-viewCore VC12 |
| README〈欄寬與 DOM 結構〉(量測表同為 `table.wst-table`,取表頭用 `.wst-scroller thead th`;Gitea 344 之 1.4) | 完成 | R15、R16 | e2e-colwidth CW15、CW16 |
| 欄寬量測不受祖先元素 `transform` 縮放影響(量測表內版面寬固定之參考元素 `div.wst-measure-ref` 求水平縮放比,逐字寬還原為版面寬度;祖先 CSS `zoom` 同;不可量測時不寫入字寬快取;與 1.1 同一條 `fillChars` 路徑;祖先含旋轉者不校正〔縮放比回 1,欄寬有限不爆量〕;Gitea 344 之補充) | 完成 | R18 | e2e-xform XF1～XF11,unit-viewCore VC13、VC14 |
| 表頭固定於頂端(sticky)與下框線 | 完成 | R3 | e2e-thead ET1 |
| 表頭排序(預設比較〔混合型別時為與輸入次序無關之全序〕、自訂比較、auto〔w-component-vue 之 autoComparator〕、排序循環、sortInit、sortChange、穩定序;無法比較者視為相同並提示一次) | 完成 | R4 | e2e-sort ES1～ES6、unit-normalizeOpt NO33、unit-sortCore SC1～SC15(SC4、SC5 為 auto 之接線)、e2e-recalc RC10 |
| filterall 全表過濾(w-component-vue 之 filterRowsByAll;逐欄比對 `opt.keys` 各欄〔含隱藏欄〕之顯示文字,有 `kpCellFormat` 者為其結果,拋錯者用原值並提示一次;收字串與數字;讀取拋錯之欄視為空文字,其餘欄與其他列照常比對,提示一次並附欄位 key) | 完成 | R5 | e2e-empty EM2、EM6、EM7、e2e-recalc RC2、RC2b、RC3、RC3b、e2e-compat EC-A5 |
| head-render、cell-render slot;kpCellFormat | 完成 | R6 | e2e-slots SL1～SL4 |
| 點擊、雙擊、滑鼠移入移出事件(回呼拋錯不中斷;離開事件由移入當時之回呼接收;回呼內可換 opt 或銷毀) | 完成 | R7 | e2e-events EE1～EE4、e2e-callbacks CB1～CB6 |
| 空資料與過濾為 0 筆之文字(language、localeText、showOverlayWhenFilteredEmpty) | 完成 | R8 | e2e-empty EM1～EM3、unit-getLangText |
| getNowData、getDisplayData、getDisplayDataKeys(各列以 w-component-vue 之 pickRowsByKeys 自深拷貝提取,`'__proto__'` 自有鍵保留;列不具該鍵者為 `''`) | 完成 | R9 | e2e-empty EM4、EM5、e2e-compat |
| 取自 w-component-vue `src/js` 之 5 個函數(cvCellText、getRowValue、pickRowsByKeys、autoComparator、filterRowsByAll),無本地實作;w-component-vue 列於 dependencies | 完成 | R14 | unit-sharedFuncs SF0～SF5、unit-viewCore VC10、VC17、unit-sortCore SC4、SC5、SC15、e2e-empty EM5～EM7 |
| 儲存格、排序、`kpRowStyle` 依欄位 key 取列值(getRowValue),與 getNowData、getDisplayData 一致;keys 含 `Object.prototype` 之成員名而列不具該鍵者為空 | 完成 | R6、R9、R14 | unit-viewCore VC17、unit-sortCore SC15、e2e-empty EM5、e2e-recalc RC14、e2e-compat EC-A6 |
| opt 之檢測(getOptReader;一般物件、只讀自有屬性、每鍵只讀一次;無效值只在 debug 為 true 時提示、去重由 getOptReader;keys 各項限字串與數字;opt 改為未給時清空) | 完成 | R10 | unit-normalizeOpt NO1～NO34、unit-diagSites、e2e-console EC1～EC4、e2e-recalc RC1 |
| 診斷輸出(每次套用以快照建一次 getDiag;logDetail、funLog 只取自有) | 完成 | R10 | e2e-console EC3～EC5、EC9、EC10、e2e-recalc RC13 |
| 與 w-aggrid-vue 之結果相同(同一份 opt;例外見 R11;oracle 為 devDependencies 之版本,現為 2.1.109) | 完成 | R11 | e2e-compat EC-A1～EC-A6 |
| 範例(src/App*.vue;千分位用 wsemi cfinancial) | 完成 | R12 | unit-appExamples AE1 |
| 對齊(表頭、儲存格)、kpRowStyle(任一函數拋錯時整列不套樣式;晚於 1.0.22)、kpColStyle | 完成 | R13 | e2e-style ST1、ST2、ST4、unit-sharedFuncs SF6 |
| height(px、CSS.supports 之字串、無效時 300 並提示);容器高未受限之提示;總高超限之提示(以實得高度判定) | 完成 | R13 | e2e-style ST3、e2e-console EC6～EC8、e2e-recalc RC8、RC8b、RC9 |

## 已知缺口與待辦

- 元素高度上限(Chromium 實測表格至多 33,554,432 px)使列高 34 px 時約 98 萬列以上捲不到:已提示一次,未以分段捲動等方式解決.
- filterall 對給有 `kpCellFormat` 之欄逐列呼叫其函數(1 萬列、10 欄、皆不命中時約 17 毫秒,改前約 2 毫秒;該函數耗時者依其耗時增加).
- 列之欄位讀取拋錯時,只有 filterall 有處置(該欄視為空文字並提示,R5);顯示、排序與兩個取列之方法(先深拷貝全列)對此類列未另設保護.
- 未支援 w-aggrid-vue 之過濾器、編輯、核選、拖曳、固定欄、置頂置底列、欄合併、貼上、上傳下載、`cell-tooltip` slot、getApi(`head-tooltip` 已支援,見 R17;差異:本元件取其文字設為原生 `title`,不顯示 HTML 提示框).
- 欄寬量測之限制(R15,README 載明):儲存格盒模型(padding、border、margin、width)與 `display`、`cell-render` 於文字外另繪之內容(以 `kpCellExtraWidth` 補)、量測後才改變之 `kpColStyle` 回傳值皆不計入,不重新量測;以 `FontFace` 載入後才加入 `document.fonts` 之字型瀏覽器不發載入完成事件,亦不重新量測.
- `head-tooltip` 之原生 `title` 不保留元素與樣式、只取非空文字節點(各一行);若要 HTML 提示框須另案.
- 祖先元素帶 `transform` 縮放或 CSS `zoom` 時之字寬量測已校正(R18);限制:只處理縮放(含鏡射)與 CSS `zoom`;祖先含旋轉者不校正(縮放比回 1,量得之外接框寬原樣快取,欄寬為無旋轉者之約 1 至 2 倍,不爆量亦不塌陷,與修前相同;旋轉 180 度即 `scale(-1)` 與未達約 0.06 度者仍校正),`skewX` 只還原其縮放部分;縮放比於量測當下讀取,其後縮放改變不影響已快取之字寬.
- 祖先為 `display: none` 或縮放為 0 時掛載:量不到寬度,此次不寫入字寬快取(修前會把 0 寫入快取而永久沿用,靜默錯誤),文字寬度以 0 計(欄寬只剩內距與排序圖示);祖先可見後須重新給予 `opt` 才會重新量測,元件**不自動重新量測**(待辦候選:於量測表由不可見轉為可見時自動重新量測,或提示;須另案裁示).

## 最近一次驗證

- 2027-01-02(ag2116:`kpRowStyle` 任一函數拋錯時整列不套樣式;R13;晚於 1.0.22):全套 `npm test`(parallel)`201 passing`、0 failing、0 pending;eslint(本輪改動之檔)0 problems.改前產物:e2e-style ST4 轉紅;另以 2 版改壞皆轉紅.變異檢查(unit-sharedFuncs)13 個:殺 12、1 個等價(規則帳本〈變異〉).相依:w-component-vue 2.5.130、wsemi 1.9.137.`dist` 未重建,仍為改前之內容.
- 2027-01-01(ag2014:欄位取值與選項提示統一;R4、R5、R6、R10、R14;晚於 1.0.21):全套 `npm test`(parallel)`199 passing`、0 failing、0 pending;eslint(`src`、`test`、`toolg`)0 problems.改前版:unit 7 案、e2e 5 案轉紅;另以 11 版逐項改回舊寫法,皆轉紅.變異檢查(只用單元檔)76 個:殺 74(其中 8 個補 SF5 後轉殺)、2 個等價(規則帳本〈變異〉).相依:w-component-vue 2.5.129、wsemi 1.9.135(devDependencies:w-aggrid-vue 2.1.109、w-package-tools-e2e 1.0.107).`dist` 未重建,仍為改前之內容.
- 2026-12-30(st1822 第二輪:過濾範圍與取值統一;R5、R6、R9、R14;晚於 1.0.20):全套 `npm test`(parallel)`194 passing`、0 failing、0 pending;eslint 0 problems.改前版:unit 4 案、e2e 8 案轉紅;7 項逐項改回皆轉紅.變異檢查:兩輪合計無未跑者,存活者皆已處置(規則帳本〈變異〉).新舊對拍 78 頁、1,869 步,只有 keys 含 `__proto__` 而列不具該欄位之 1 頁不同(刻意;工具先以 4 種植入差異驗過).相依:w-component-vue 2.5.127、wsemi 1.9.132(devDependencies:w-aggrid-vue 2.1.109).`dist` 未重建,仍為改前之內容.
- 2026-12-30(st1822 首輪:外審 29 條之修正;R2、R4、R5、R7、R10、R13、R15;晚於 1.0.20):全套 `npm test`(parallel)`186 passing`、0 failing、0 pending;其前一次 EC-A2 於整機 CPU 滿載時等待逾時(185 passing),單跑即過,未放寬時限.改前版:e2e 20 案、unit 12 案轉紅,其後新增或增補之 5 案亦紅;24 項修正逐一改回皆轉紅.有效輸入之新舊對拍 78 頁、1,869 步無差異(對拍工具先以 3 種植入差異驗過).eslint 0 problems.相依:w-component-vue 2.5.127、wsemi 1.9.131(devDependencies:w-aggrid-vue 2.1.108).`dist` 未重建,仍為改前之內容.變異檢查見規則帳本〈變異〉.
- 2026-12-17(Gitea 344 之 1.5:祖先元素帶 `transform` 縮放時之字寬量測,R18):全套 `npm test` 同指令(parallel)連跑 5 次(各 `155 passing`、0 failing、0 pending)與 `--no-parallel` 1 次(`155 passing (1m)`);另於複本目錄(src、dist、test 與必要相依之實體複本)平行與非平行各 1 次皆 155 passing;e2e-xform 單檔連跑 20 次各 11 passing;eslint(變更檔 10 個)0 problems.修前版(1.5 開工時之工作樹)疊上最終測試:XF1～XF10、VC13、VC14 共 12 案紅;外審後新增之旋轉防護(XF11、VC13 之旋轉案)對外審前版(無防護)2 案紅(VC13、XF11).mutcheck 機械變異(`viewCore.mjs` 之 `calcScaleX`/`unscaleWidth`)53 個:殺 51、存活 2(皆等價,證據見規則帳本 R18);dist 手工變異(`.vue` 之改動點)24 個:殺 20、存活 4(x/1 恆等、不可達之防禦、貼 1 之快取等價、讀取次序等價).既有欄寬不變:無祖先變形之 168 個預設逐欄欄寬 0 處不同(含旋轉、`skewX`、`skewY` 之 18 組亦與修前相同);有祖先縮放者修前最大差 288 px、修後 ≤ 1 px.dist umd 116,460 bytes、map 162,765 bytes.
- 2026-12-17(Gitea 344 之 1.1～1.4):全套 `npm test` 同指令(parallel)連跑 5 次(各 `142 passing`、0 failing、0 pending)與 `--no-parallel` 1 次(`142 passing (1m)`);另於複本目錄(src、dist、test 與必要相依之實體複本)平行與非平行各 1 次皆 142 passing;e2e-colwidth 單檔連跑 5 次各 18 passing、e2e-headtitle 單檔連跑 5 次各 7 passing;eslint(變更檔)0 problems;依賴 w-component-vue 2.5.107、wsemi 1.9.116(devDependencies:w-aggrid-vue 2.1.87、w-package-tools 1.1.41、w-package-tools-e2e 1.0.90);dist umd 115,678 bytes,umd 與 `.map` 不含建置機之絕對路徑.mutcheck 機械變異(viewCore、normalizeOpt)90 個:首跑殺 80、存活 10(皆補案後重跑全殺);dist 手工變異 35 個(`.vue` 之改動點,mutcheck 不產生):殺 33、存活 2(D06 等價、D20 不可達之防禦),細節見規則帳本 R15～R17 與經驗檔.
- `npm test` 不含建置:e2e 與 unit-diagSites 自現行 `src` 當場打包(`test/tools/srcDist.mjs`),不讀也不改 `dist/`;要驗現成之產物者以環境變數 `E2E_DIST_DIR` 指定其夾.

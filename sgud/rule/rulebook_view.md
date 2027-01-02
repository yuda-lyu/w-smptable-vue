# 規則帳本:畫面

本檔為 `rulebook.md` 之分冊(2026-12-30 起,只搬移),總說明與索引見該檔.內文之「本檔」「上節」「下表」等為拆分前之說法,所引之條號與節依索引找到所在之檔.

## R1 虛擬捲動

- 只繪製 `[s, e)` 之列:`s = max(0, floor(scrollTop / rowHeight) - rowBuffer)`,`e = min(n, ceil((scrollTop + clientHeight - headHeight) / rowHeight) + rowBuffer)`(`viewCore.calcVisibleRange`);上下撐高列高度為 `s * rowHeight` 與 `(n - e) * rowHeight`.
- 捲動以 requestAnimationFrame 節流;換排序、filterall 改變、rows 改變時捲回頂端.
- 測試:e2e-virtual EV1(5,000 列)、EV2(100,000 列)、EV3(rowHeight 24)、EV6(rowBuffer 0 與 3 之繪製範圍恰為可視列上下各 rowBuffer 列);unit-viewCore VC4.

## R3 表頭

- `thead th` 為 sticky,下框線 `#e0e4e9`,捲動後表頭帶之像素不變.
- 測試:e2e-thead ET1.

## R13 對齊、樣式與高度

- 表頭內容(排序鈕或靜態標籤)依 `kpHeadAlignH` > `defHeadAlignH` > `'center'` 於格內對齊;儲存格文字依 `kpCellAlignH` > `defCellAlignH` > `'center'`.
- `kpRowStyle` 各 key 之函數收該列該 key 之值,回傳物件依序合併為該列之 style(畫面可見,不被儲存格之底色蓋住);列高固定為 rowHeight.任一函數拋錯時該列不採用任何 key 之結果(可點擊之游標與列高不受影響),其餘各列照常,提示一次(同 w-aggrid-vue;晚於 1.0.22).`kpColStyle` 各 key 之函數(無引數)回傳之 style 合併於該欄各儲存格,量測欄寬時亦套用(R15).捲動後重用之列依新列重算.
- `height`:非負有限數(`isenum`)為 px;非空字串且 `CSS.supports('height', h)` 為真者照用為 CSS 高度;未給為 300px;其他值為 300px 並於 debug 時提示一次(R10).百分比相對於元件之根元素,須宿主給元件定高.
- 容器高未受限(版面計算後 `scrollHeight - clientHeight <= 1`、`clientHeight - 表格高 <= 1` 且 `clientHeight > window.innerHeight`)時虛擬捲動失效,提示 `LABEL_UNBOUNDED` 一次;每次套用 opt 重置.不由 height 之字串推論.
- 總高超過瀏覽器之元素高度上限時提示 `LABEL_TOTAL_H` 一次;判準為版面計算後表格之實得高小於所設高(表頭高 + 列數 × 列高)1 px 以上,不與固定數字比對(Chromium 161 實測表格至多 33,554,432 px).`kpRowStyle` 使列不佔版面者與列高小數之捨去不計;表格不佔版面(祖先 `display: none`、全部欄隱藏)時不判定.`rows` 之參照、長度與列高皆不變時不重複提示;只存旗標與最近一份 `rows`,不留舊資料之參照.
- 兩種狀態提示經 R10 之 getDiag,為模組常數之固定訊息.
- 測試:e2e-style ST1～ST4;unit-sharedFuncs SF6(`kpRowStyle` 之合併與拋錯);e2e-console EC6～EC8;e2e-recalc RC8、RC8b(提示之界線)、RC9;unit-normalizeOpt NO5、NO6、NO11(鍵之正規化).

## R17 `head-tooltip` slot(Gitea 344 之 1.3)

- 介面名稱同 w-aggrid-vue 之 `head-tooltip` slot(w-aggrid-vue 2.1.109 之 slot props 為 `{ value, key }`;`kpHeadTooltip` 之 opt 鍵已於其內移除、改以 slot);**不設 `opt.kpHeadTitle`**.本套件 props 為 `{ value, key, order }`(`order` 為該欄目前排序 `'asc'`、`'desc'`,未排序為 `null`).
- 取 slot 回傳之 vnode 內各非空文字節點(trim 後),以換行相接,元素與樣式不保留,設為表頭按鈕(可排序之欄)或靜態標籤(不可排序之欄)之原生 `title`;文字為空時不設 `title`.不顯示 HTML 提示框(與 w-aggrid-vue 之差異,README 載明).`viewCore.vnodesText` 略過註解節點與元件節點,遞迴深度上限 200.
- 排序改變時重新取得(模板內以 `getHeadTitle(c)` 呼叫,響應 `st` 之排序狀態).
- slot 拋錯:`logErrOnce('[w-smptable-vue] head-tooltip slot threw, no title is shown', err, { colKey })`(每次套用一次,只送 `colKey` 與 `errType`,console 路徑不含錯誤文字;錯誤文字只經 `funLog` 之細節通道),不設 `title`.
- 不影響欄寬與量測表之結構(量測表內不含 `title`;e2e-headtitle HT7).
- 測試:e2e-headtitle HT1～HT7(HT1 預設循環之 order 與文字、HT2 不可排序與自訂循環與 sortInit、HT3 空與空白與無 slot、HT4 多節點、HT5 拋錯、HT6 與 `head-render` 並用、HT7 欄寬不變);unit-viewCore VC12;unit-diagSites DS3(`logErrOnce` 之站點數,R10).
- 盤點:Grep `head-tooltip` 於 `src/components/WSmptableVue.vue`:`$scopedSlots['head-tooltip']` 讀取 1 處(`getHeadTitle`)、模板 `:title="getHeadTitle(c)"` 2 處(2026-12-17 實跑).

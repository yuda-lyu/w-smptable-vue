# w-smptable-vue 規則帳本

以規則為單位記載程式碼須長成什麼樣、由哪些測試釘住.測試一律 `npm test`(mocha parallel);單檔以原型根為工作目錄 `node node_modules/mocha/bin/mocha.js --no-parallel test/<檔> --timeout 180000`.

## 分冊索引

2026-12-30 起依類型分冊(只搬移,條號、節號、標題與內容不變).他處所引之「rulebook.md 之某條」依下表找到所在之檔.新增時編號續用、寫入所屬分冊,並更新本表.

| 檔 | 內容 | 條號或節 |
|---|---|---|
| `rulebook.md`(本檔) | 測試之執行方式 | — |
| `rulebook_view.md` | 虛擬捲動、表頭、對齊與樣式與高度、head-tooltip | R1、R3、R13、R17 |
| `rulebook_width.md` | 欄寬之計算、量測套用 kpColStyle、額外寬度、祖先縮放 | R2、R15、R16、R18 |
| `rulebook_data.md` | 排序、filterall、slot 與格式化、空資料文字、方法、由 w-component-vue 提供之函數 | R4、R5、R6、R8、R9、R14 |
| `rulebook_opt.md` | 事件、opt 檢測與診斷、與 w-aggrid-vue 之相容、範例 | R7、R10、R11、R12 |
| `rulebook_mutation.md` | 各輪變異檢查之範圍、結果與等價證據 | 變異 |

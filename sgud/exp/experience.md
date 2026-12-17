# 累積經驗

本檔為執行工作時特有之累積經驗,留給後續之嘗試、執行與判斷,由agent自行編列、擴充與維護.過長時抽出舊者為`experience_<年月日>.md`,並於本檔註明何時抽出.

## 2026-12-16 opt 改經 getOptReader(K3)

- 無效值之提示只在 `opt.debug` 為 true 時輸出,未給 debug 之 e2e 須斷言 0 則;開 debug 而未給 funLog 時走 `console.warn`,共用之 `assertNoErrors` 會把它當失敗,e2e-console 改以「只允許本套件之固定訊息」之斷言.
- getOptReader 之去重表為模組層、同一行程共用:單元測試每案開頭以 `getOptReader.resetWarned()` 清表;「再套用不重複」之斷言須緊接第一次讀取,中間不得再清表.
- 單元測試複製含拋錯存取器之 opt 時用 `Object.defineProperties({}, Object.getOwnPropertyDescriptors(opt))`;`Object.assign` 會呼叫存取器而拋錯.
- 捲動容器之父層為元件根元素(無高),`height: '100%'` 相對於元件根;宿主須給元件定高(元件 style `height:100%` 且父層定高).容器高是否受限以版面計算後之幾何判定,不以 height 之字串推論.
- e2e 之錯誤堆疊含頁面網址(含查詢字串):以查詢字串帶 CANARY 之案,只在 warning 類輸出檢查 CANARY,診斷之細節(堆疊)本就含網址.
- e2e 宿主頁載入 `dist`,`npm test` 不建置:改元件後先 `node toolg/gDistRollupComps.mjs`;以改前 dist 證明 e2e 先紅時,換入改前 dist、跑完換回並核 sha256.
- 本套件庫尚無 commit,主控之 mutcheck 須 `--base` 為 commit:另於 `./tmp` 建一次性沙箱庫(基準為改前 src)、沙箱之 `node_modules` 以目錄連結指回本套件,清理前先拆連結.
- 搜尋其他套件之先例用 Grep 工具指定套件根,不以 Bash `grep -r` 掃整個開源根目錄(曾逾時被中止).

## 2026-12-17 4 個函數改由 w-component-vue 提供

- 改動只有匯入與刪除時,mutcheck 之機械模式為 0 個變異且不建輸出夾;改以 `--custom` 自訂變異(改匯入他模組、改為本地包裝、再匯出、改回預設比較、不經提取),沙箱另須含 `toolg/`、`public/`(unit-appExamples 之 AE1 讀之,缺則基準紅).
- 依 keys 提取之方法(getNowData、getDisplayData):宿主資料須含 keys 以外之鍵與缺鍵,深拷貝以改寫結果之列驗;EM4 之列恰只有 keys 之鍵,「不經提取」之 dist 變異曾存活.
- 宿主頁之 opt 置於 Vue 之 data 而被觀察:來源列之自有 `__proto__` 鍵成為存取器,以 `Reflect.get(row, '__proto__')` 經 getter 取值(同 `row['__proto__']`,後者 eslint `no-proto` 不允許);方法回傳之結果列以 `Object.getOwnPropertyDescriptor` 取值.判定皆在 `page.evaluate` 內算完再傳回(含 `__proto__` 之物件經序列化即失真);宿主頁以 `JSON.parse` 建立具自有 `__proto__` 鍵之列.
- 只改 src 之 JSDoc 時,重建之 umd 與 `.map` 位元組相同(sha256 不變),dist 之手工變異結果仍適用.

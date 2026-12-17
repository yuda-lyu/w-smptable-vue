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

## 2026-12-17 欄寬量測套用 kpColStyle、kpCellExtraWidth、head-tooltip(Gitea 344)

- **量測套用樣式之作法選擇**(三法對同一組預設逐欄量得之欄寬相同,取捨在同步契約):A 以 Vue 反應式 `:style` 綁於量測 td、等 `$nextTick` 再量——`opt` 改變後 `await vm.$nextTick()` 看到舊欄寬(e2e-colwidth CW6 釘住);B 自寫 style 正規化(camelCase 轉 kebab、`!important`、`--x`、前綴)——另維護一份 Vue 已有之邏輯;C(採用)以 `vm.__patch__(undefined, vm.$createElement('td', { style }, …))` 同步建出,與顯示同走 Vue 之 `updateStyle`.n = 100000 列之 `opt` 套用中位數 C 約 410～510 ms、B 約 400～460 ms,皆在量測雜訊內,速度不是選擇之依據(定稿後複測同條件之中位數:C 288～366 ms、B 302～430 ms、改前 305～377 ms,各組之最小至最大約 280～940 ms).
- 以 `__patch__` 建量測 td 時,**元件自身之重繪也呼叫同一個 `vm.__patch__`**(`oldVnode` 非 undefined):測「建立失敗之退路」時只能令 `oldVnode === undefined` 之呼叫失敗,把整個 `__patch__` 設為 undefined 會使顯示表格停在舊 DOM、斷言全錯.
- 字寬簽章之屬性清單不憑文件抄寫:於 Chromium 逐一對全部 computed 屬性設候選值、比對文字寬度,單獨改變者皆須在清單內(CW8 為此檢查;unit-viewCore VC11 另釘住必含之 16 項、kebab-case 與無重複).`transform`、`scale`、`rotate` 不改版面寬度但 `getBoundingClientRect` 含變形,量測 td 以 `style.setProperty(p, 'none')` 取代其內嵌宣告(不帶 priority 即取代同屬性之宣告,含帶 `!important` 者,2026-12-17 實測;原寫 `'important'` 為多餘,經變異驗證時發現其不被任何測試鑑別而移除).
- 整段文字之寬(DOM 量得)與逐字寬度加總可差小於 1 px:對小數之額外寬度斷言「相對於元件自己未加時之欄寬」(0.999 → +1、0.001 → +0),不以 DOM 整段文字寬為 oracle;整數額外寬度可精確斷言.
- slot 內 `{{ s.order }}` 為 `null` 時 Vue 繪為空字串:宿主以 `String(s.order)` 才見 `'null'`;`head-tooltip` 之 `order` 於未排序時為 `null`.
- funLog 之第 3 引數(detail)含錯誤訊息,是設計上之「只給 funLog」之通道;斷言「提示不含錯誤文字」時只看 label 與 safe(console 路徑亦不含),不要掃 detail.
- 診斷站點之釘住:`logErrOnce` 之 label 為模組常數、同一份設定每 label 一次,新增站點須同步 unit-diagSites DS3 之站點數(`rd.warn` 13、`logErrOnce` 7、`hintOnce` 1).
- 先紅後綠於 `./tmp` 之 HEAD 副本執行(不用 stash 或 checkout):副本之 `node_modules` 只放 `vue` 與 `w-aggrid-vue`,其餘套件靠向上解析至本專案之 `node_modules`;新測試與宿主頁以腳本覆蓋進副本,並核對副本之 src、dist 與 HEAD 相同(去除 CR 後).
- **字寬簽章取自量測 td 本身,不取其內層 `div.wst-cell`**:`zoom` 為非繼承之屬性,td 設 `zoom: 2` 時內層 div 與其內行內元素之 computed `zoom` 恆為 1(2026-12-17 本機 Chromium 159 實測:內層文字寬仍為 2 倍),取內層即把帶 `zoom` 之欄判為同於無樣式而忽略放大;此缺陷由外審(Console 免費池之 DeepSeek)指出,CW8 只驗清單含 `zoom` 而未驗欄寬,故未發現.簽章比對須兩端取同一層(量測 td 對無樣式之量測 td).
- **transform 類之取消須與影響字寬之樣式併用才會被用到**:量測 td 只在簽章不同於無樣式者時才用於量字寬,只有 `transform`、`scale`、`rotate` 之欄簽章相同、改用無樣式之量測元素,取消與否都不影響欄寬,測試(與變異驗證)看不出取消是否存在;CW5 之預設改為「字寬樣式 + 變形」,並以只有字寬樣式者(cs=font)為參照.
- 手工變異(對 dist 之壓縮碼置換)首輪存活者要逐一分辨:判為等價須有理由(D06 逐格加與加於最大值數學等價、D20 之防禦不可達),其餘為測試缺口(量測 td 量後未移除、同簽章未共用快取、空物件仍建量測 td、取消 transform 類),補案後重跑.重建 dist 後壓縮碼之錨點會變,須先以 `--list` 驗錨點仍恰出現一次.
- 外審(免費模型)之結論須逐條對原始碼與實測核對:8 條中屬實 6(zoom〔中〕、量測 td 未移除無測試〔中〕、同簽章快取無測試、`Object.keys(style)` 於 try 之外〔判已知不修〕、測試之精確比對、規則帳本引註〔皆低〕)、部分屬實 1(JSDoc 措辭)、誤報 1(以為 Vue 元素 vnode 之 children 可為字串,實則 `$createElement` 一律正規化為陣列).
- 以最終測試對跑草案與原型,可分出「實作無關之斷言」與「實作特有之斷言」:2026-12-17 對 A(只做 1.1 之反應式 `:style` 原型)與 B(草案)跑最終 e2e-colwidth,A 通過 8/18、B 通過 12/18;實作無關之差異為 CW5(變形)、CW6(同步契約,僅 A)、CW18(zoom);CW7、CW8、CW17 依賴本實作之 `__patch__` 退路、`FONT_SIG_PROPS` 匯出名與 `$_st.cw.sig`,不能據以判他案有缺陷.

## 2026-12-17 欄寬量測不受祖先 transform 縮放影響(Gitea 344 補充,R18)

- **成因與校正位置**:逐字寬取自 `getBoundingClientRect().width`(只有 `fillChars` 如此),含祖先 `transform` 之縮放;版面尺寸(`offsetWidth`、`offsetHeight`、`clientWidth`)不含變形,故不需動.作法為量測表內置版面寬固定之參考元素,以其矩形寬對 `offsetWidth` 之比還原每字之寬,仍走同一個 `fillChars`(th、td、無樣式與依簽章之快取共用),不另設路徑.
- **參考元素須放在量測 td 之外**:放於量測 td 內時,td 自身之 `zoom`(`kpColStyle`,改變文字寬度)會被參考元素之比值抵銷,欄寬變回未放大者;置於 `.wst-measure` 之下、`table` 之前,td 之 `zoom` 仍計入、td 自身之 `transform` 仍由 R15 之 `setProperty(p, 'none')` 取消.CSS `zoom`(祖先)與 `transform`(祖先)須分別驗:`zoom` 影響 `getBoundingClientRect` 與 `offsetWidth` 之關係(offsetWidth 為版面值,矩形含 zoom),祖先 `zoom: 0.5` 加 `transform: scale(2)` 之比值為 1,兩者並存時依其積(XF8),以防兩者互相抵銷而巧合通過.
- **精度實測**(本機 Chromium 159 headless shell):除以比值後每字與無縮放者之差約在 0.01 px 內;縮放 0.0001～10 之十數個值(含極小之 0.0005,參考元素矩形寬小於 1 px)欄寬與無縮放者至多差 1 px;`left: -99999px` 之浮點精度與 1/256 量化是雜訊來源.曾試「還原值取整到 1/64」,111 個字元中 4 個被錯誤吸附而較不取整更差;曾試「於量測容器施反向縮放」,縮放 3.3 時較差且更複雜;canvas `measureText` 屬第二條路徑且無法複製 `font-variant-numeric`、`zoom`、`text-transform` 之處理,三者皆不採用.
- **`null` 不寫入快取**:祖先 `display: none` 或縮放為 0 時,參考元素之矩形與版面寬皆為 0;修前將 0 寫入字寬快取而永遠沿用(靜默錯誤,欄寬只剩內距),修後 `calcScaleX` 回 `null`、`fillChars` 不寫入,祖先可見後重新給 `opt` 即正確.元件本身不自動重新量測(已知缺口,見狀態).
- **Vue 2.6 以上於每次 patch 重寫其管理之元素之靜態 `style`**:測試以宿主頁之 inline style 模擬祖先縮放,若包裝元素由模板建立,重新給 `opt` 後被重設(XF7 之復原案、XF5 之第二階段因而與預期相反);改於 `new Vue` 之前以原生 DOM 建立包裝並把掛載點移入(`test/pages/table.html` 之 `xs` 參數).
- **「過場中掛載」之決定性與證明**:以 `animation: xfk 1000s linear -250s paused both` 固定縮放為 0.4(XF5);實際 200 ms 過場之案(XF6)以 `addInitScript` 包裝 `getBoundingClientRect`,記錄元件第一次量測當下祖先之縮放比並斷言小於 0.9,否則過場可能於量測前結束而成為空測.
- **「修前」之定義與取得**:本輪為接續輪,工作樹已含 Gitea 344 之 1.1～1.4;修前版 = 本輪起點之工作樹(動工前複製於 `./tmp/<案名>/pre/`),修前紅於其複本(新測試與宿主頁覆蓋進複本,`node_modules` 以目錄連結連回專案;結案前須先以 `fs.rmdirSync` 拆連結再遞迴刪除).新測試之修前紅:XF1～XF10、VC13、VC14 共 12 案,其餘 9 案(VC2～VC12 中既有者)綠.
- **對拍(無祖先 transform 時欄寬不變)**:宿主頁分別載入修前與修後之 dist,逐組預設取各顯示欄之欄寬、表頭文字與全部字寬快取(th、td、sig)逐項比對;須含「祖先帶 `transform: none`、translate、opacity、relative 定位」之組,證明只要祖先不縮放,結果與修前逐位元相同(`k === 1` 時 `unscaleWidth` 回原值,不經除法);並含祖先縮放之組(修前與修後須不同、修後對無縮放 ≤ 1 px),以防「全部相同」之假象;對拍腳本先以修前對修前自測決定性.
- **首次建置之低級錯誤**:`fillChars` 為 `methods` 內之方法,新增之 `vo.getScaleX()` 前漏 `let vo = this`,首次建置後 e2e 立即以 `ReferenceError` 全紅(測試有鑑別力);於 `.vue` 方法內使用 `vo` 之前先宣告.
- 變異驗證:`viewCore.mjs` 之 `calcScaleX`、`unscaleWidth` 36 個機械變異首跑殺 32、存活 4,補 VC13 之寬度小於等於 1 之案後殺 34,餘 2 個等價(`|k − 1| < 1e-6` 之 `<` 與 `<=` 於浮點不可能相等;`k === 1` 之捷徑於除以 1 為恆等);`.vue` 之 18 個 dist 手工變異殺 14,存活 4 為等價或不可達之防禦(明細於報告之 dist 變異表);首輪另有 2 個因測試缺口而存活者:參考元素之版面寬讀取(補 XF10:宿主將參考元素寬改為 400 px)、矩形寬判定之界線(補 XF1 之極小縮放 0.0005、0.001、0.01).
- **外審發現之旋轉失效模式(外審 #1,探測證實後加防護)**:參考元素只量矩形寬,祖先含旋轉 θ 時其矩形寬為 `1000·|cosθ|`,依其還原之縮放比成了 `|cosθ|`:89 度時欄寬爆到無旋轉者之約 70 倍、90 度時矩形寬為 0 → `null` → 不寫快取 → 欄寬只剩內距(40 px);而修前之行為(未校正,逐字量外接框)至多為約 2 倍.即「新增之校正在未涵蓋之輸入上比不校正更糟」,不能以「文件已寫旋轉不校正」帶過;作法為利用參考元素版面高為 0:純縮放、鏡射、`zoom` 下其矩形高恆為 0,矩形高不為 0 即旋轉,此時回 1(同修前),與修前逐項相同(對拍 R 組 0 差異).只改一個函數與一個呼叫點,仍是同一條 `fillChars` 路徑.`skewX`(矩形高仍為 0)不被偵測,其外接框誤差與修前相同(有界,不爆量).**探測順序**:先以探測腳本把可疑輸入(旋轉 10、45、80、89、90、91、135、180 度、`skewX`、`skewY`、旋轉並縮放)全量一次(`tmp` 之 probe-rot),再決定防護位置與測試之界線;測試之「有界」界線取 0.9～3 倍(修前之爆量為 70 倍、塌陷為 0.6 倍,二者皆被擋;45 度之爆量只有約 2.3 倍,故另以縮放比 `=== 1` 之斷言殺之).
- **瀏覽器回報之 computed 矩陣有精度限制**:祖先旋轉之前提斷言(`DOMMatrix(getComputedStyle(el).transform).b`)只有約 6 位有效數字,以 1e-9 比對旋轉角會假紅,取 1e-5.
- **動畫測試之前提與主張要對齊**:`animation-fill-mode: both` 使動畫開始前之縮放即為 `from` 之值,「首次量測時縮放 < 0.9」不能主張「過場時鐘已大於 0」;XF6 改為驗「掛載當下祖先為縮放狀態且該動畫存在、動畫 `finished` 後欄寬正確」,標題照實寫(外審 #3).

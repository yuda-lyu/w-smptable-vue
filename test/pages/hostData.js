//hostData, e2e 宿主頁與測試端共用之確定性合成資料(單一定義): 宿主頁以 <script> 載入(window.hostData), 測試端以 require 載入
(function(root) {

    //genRows, 各列之 id、ip、name 逐列相異(看值即知來自哪一列); cnt、note 有重複(驗穩定排序); note 有 null; 最末列之 note 為最長文字(驗欄寬依全部列量測)
    function genRows(n) {
        let rs = new Array(n)
        for (let i = 0; i < n; i++) {
            rs[i] = {
                id: i,
                ip: '10.' + ((i >> 16) & 255) + '.' + ((i >> 8) & 255) + '.' + (i & 255),
                cnt: (i * 7919) % 1000,
                name: 'u' + String(i).padStart(6, '0'),
                note: i === n - 1 ? 'LONGEST-' + 'W'.repeat(24) : (i % 10 === 3 ? null : 'n' + ((i * 31) % 97)),
            }
        }
        return rs
    }

    let KEYS = ['id', 'ip', 'cnt', 'name', 'note']
    let HEADS = { id: '序號', ip: 'IP', cnt: '次數', name: '名稱', note: '備註' }

    let hostData = { genRows, KEYS, HEADS }
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = hostData
    }
    else {
        root.hostData = hostData
    }

})(typeof window !== 'undefined' ? window : this)

<template>
    <div
        class="CompCssWSmptableVue"
        :state="state"
    >

        <div
            ref="scroller"
            class="wst-scroller"
            :style="scrollerStyle"
            @scroll="onScroll"
            @mouseover="onMouseOver"
            @mouseleave="leaveTable"
            @click="onClick"
            @dblclick="onDbClick"
        >

            <table
                ref="table"
                class="wst-table"
                :style="tableStyle"
            >

                <colgroup>
                    <col
                        :key="'c' + c.ci"
                        :style="`width:${c.w}px;`"
                        v-for="c in cols"
                    >
                </colgroup>

                <thead ref="thead">
                    <tr>
                        <th
                            :key="'h' + c.ci"
                            :style="`text-align:${c.headAlign};`"
                            :aria-sort="getAriaSort(c)"
                            v-for="c in cols"
                        >
                            <button
                                type="button"
                                :class="['wst-hbtn', getSortState(c) !== '' ? 'on' : '']"
                                :title="getHeadTitle(c)"
                                @click="onClickHead(c)"
                                v-if="c.sortable"
                            >
                                <span class="wst-htext"><WstVNodes :vnodes="renderHead(c)" v-if="hasSlot('head-render')"></WstVNodes><template v-else>{{ c.head }}</template></span>
                                <span class="wst-sa">
                                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" v-if="getSortState(c) === 'desc'"><path d="M3.5 6 8 10.5 12.5 6"></path></svg>
                                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" v-else-if="getSortState(c) === 'asc'"><path d="M3.5 10 8 5.5 12.5 10"></path></svg>
                                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" v-else><path d="M5 6.5 8 3.5 11 6.5M5 9.5 8 12.5 11 9.5"></path></svg>
                                </span>
                            </button>
                            <span
                                class="wst-hbtn wst-hbtn-static"
                                :title="getHeadTitle(c)"
                                v-else
                            >
                                <span class="wst-htext"><WstVNodes :vnodes="renderHead(c)" v-if="hasSlot('head-render')"></WstVNodes><template v-else>{{ c.head }}</template></span>
                            </span>
                        </th>
                    </tr>
                </thead>

                <tbody>

                    <tr
                        class="wst-sp"
                        :style="`height:${padTop}px;`"
                        v-if="padTop > 0 && cols.length > 0"
                    >
                        <td :colspan="cols.length"></td>
                    </tr>

                    <tr
                        :key="'r' + (rs + j)"
                        class="wst-row"
                        :data-ri="rs + j"
                        :style="getRowStyle(r)"
                        v-for="(r, j) in visRows"
                    >
                        <td
                            :key="'d' + c.ci"
                            :data-ci="c.ci"
                            :style="cellStyles[k]"
                            v-for="(c, k) in cols"
                        >
                            <div
                                class="wst-cell"
                                :style="cellBoxStyle"
                            ><WstVNodes :vnodes="renderCell(r, c)" v-if="hasSlot('cell-render')"></WstVNodes><template v-else>{{ getCellText(r, c) }}</template></div>
                        </td>
                    </tr>

                    <tr
                        class="wst-sp"
                        :style="`height:${padBottom}px;`"
                        v-if="padBottom > 0 && cols.length > 0"
                    >
                        <td :colspan="cols.length"></td>
                    </tr>

                </tbody>

            </table>

            <div
                class="wst-empty"
                :style="`top:${headH}px;`"
                v-if="emptyText !== null"
            >{{ emptyText }}</div>

        </div>

        <div
            ref="measure"
            class="wst-measure"
            aria-hidden="true"
        >
            <div class="wst-measure-ref" ref="mref"></div>
            <table class="wst-table">
                <thead>
                    <tr>
                        <th><span class="wst-hbtn wst-hbtn-static"><span class="wst-htext" ref="mth"></span></span></th>
                    </tr>
                </thead>
                <tbody>
                    <tr ref="mtr">
                        <td><div class="wst-cell" ref="mtd"></div></td>
                    </tr>
                </tbody>
            </table>
        </div>

    </div>
</template>

<script>
import merge from 'lodash-es/merge.js'
import cloneDeep from 'lodash-es/cloneDeep.js'
import isundefined from 'wsemi/src/isundefined.mjs'
import isstr from 'wsemi/src/isstr.mjs'
import isestr from 'wsemi/src/isestr.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import isfun from 'wsemi/src/isfun.mjs'
import isobj from 'wsemi/src/isobj.mjs'
import isnum from 'wsemi/src/isnum.mjs'
import cdbl from 'wsemi/src/cdbl.mjs'
import getDiag from 'wsemi/src/getDiag.mjs'
import getLangText from './getLangText.mjs'
import { DEF_ROW_HEIGHT, normalizeOpt } from './normalizeOpt.mjs'
import filterRowsByAll from 'w-component-vue/src/js/filterRowsByAll.mjs'
import getRowValue from 'w-component-vue/src/js/getRowValue.mjs'
import pickRowsByKeys from 'w-component-vue/src/js/pickRowsByKeys.mjs'
import { sortRows, getNextOrder } from './sortCore.mjs'
import { getCellInfo, calcVisibleRange, calcColWidth, fitColWidths, getFontSig, calcScaleX, unscaleWidth, vnodesText, collapseSpace } from './viewCore.mjs'


//診斷輸出: 本檔一切console輸出皆經單一出口st.diag(wsemi getDiag, 跨套件規格〈診斷輸出與遮罩〉D1), 不直接呼叫console
//st.diag於每次套用opt時, 以normalizeOpt同一次讀取之快照(opt.logDetail、opt.funLog, 只讀自有屬性)建立一次, 其後之輸出不再讀opt
//預設只輸出固定詞彙、鍵名(結構)或錯誤之摘要, 不輸出使用端給予之值、錯誤訊息原文與堆疊(D2); 細節(遮罩後)只隨opt.logDetail、opt.funLog交出
//opt之無效值之提示不經此出口: 由normalizeOpt經wsemi getOptReader之出口於opt.debug為true時輸出(跨套件規格〈輸入參數之檢測機制〉K3)
//safeKeys: colKey(欄位key); 鍵名為結構, 非資料值
const DIAG_CFG = { safeKeys: ['colKey'] }


//height之預設(px)與無效時提示之種類描述
const DEF_HEIGHT = 300
const DESC_HEIGHT = 'a non-negative number or a valid CSS height'

//filterall無效時提示之種類描述
const DESC_FILTERALL = 'a string or a number'

//ROW_H_SLACK, 列高含小數時, 瀏覽器將各列之高捨去至其版面單位(1/64實體px)所生之差之上限(px), 供總高之比較; 以頁面縮放25%計
const ROW_H_SLACK = 0.07

//狀態訊息(固定詞彙, 不含值; 不屬〈輸入參數之檢測機制〉V19之輸入無效訊息)
const LABEL_TOTAL_H = '[w-smptable-vue] the total height of rows exceeds the browser limit, the rows beyond it can not be scrolled to'
const LABEL_UNBOUNDED = '[w-smptable-vue] the table height is not limited, all rows are rendered without virtual scrolling'


//heightCss, 元件height之CSS值: 非負數字(可為數字字串)為px, 須先於CSS判斷(例如'300'於CSS無效); 其餘字串須通過CSS.supports('height', h); 其餘用預設300px
//回傳{ css, ok }, ok為false代表給了而無效(須提示); null、undefined視為未給, 不提示
function heightCss(h) {
    if (isenum(h, { min: 0 })) {
        return { css: `${cdbl(h)}px`, ok: true }
    }
    if (isestr(h) && typeof CSS !== 'undefined' && isfun(CSS.supports) && CSS.supports('height', h)) {
        return { css: h, ok: true }
    }
    return { css: `${DEF_HEIGHT}px`, ok: h === undefined || h === null }
}


//filterText, 元件filterall之比對文字: 字串原樣, 數字取其文字, 其餘為''(不過濾)
//回傳{ text, ok }, ok為false代表給了而無效(須提示); null、undefined視為未給, 不提示
function filterText(v) {
    if (isstr(v)) {
        return { text: v, ok: true }
    }
    if (isnum(v)) {
        return { text: String(v), ok: true }
    }
    return { text: '', ok: v === undefined || v === null }
}


//genCharCache, 各字元寬度快取(th為表頭, td為無樣式之儲存格, sig為依字寬簽章分別之各份, 見measureChars)
function genCharCache() {
    return { th: new Map(), td: new Map(), sig: new Map() }
}


//genTableState, 隨opt而定之狀態之初值, 供建立元件時與opt改為未給時共用
function genTableState() {
    return {
        cfg: null,
        cols: [],
        filtered: [],
        view: [],
        baseWidths: [],
        cw: genCharCache(),
        lastSortInitSig: null,
        lastRows: null,
        lastRowsLen: -1,
        lastKeysSig: '',
        hintedTotalH: false, //目前之資料是否已提示總高超過上限
        hintedUnbounded: false, //本次套用是否已提示容器高未受限
    }
}


//WstVNodes, 將slot函數回傳之vnodes放入模板之函數式元件
let WstVNodes = {
    functional: true,
    props: {
        vnodes: {
            type: [Array, Object, String],
        },
    },
    render(h, ctx) {
        return ctx.props.vnodes
    },
}


//kpRowStyle之列游標
let STYLE_POINTER = { cursor: 'pointer' }


/**
 * 以虛擬捲動呈現全部資料列並可排序之輕量Vue2表格元件，接口名稱與w-aggrid-vue一致(僅收本元件實作之鍵)，只繪製可視範圍之列，上下以固定高度之撐高列代替未顯示之列
 *
 * @vue-prop {Object} opt 輸入資料設定物件，未給(null、undefined)時表格為空白，由有效之設定改為未給時清空(欄、列與排序狀態皆清除)；有給予但非一般物件(原型為Object.prototype或null)時表格不更新(維持現況)；只讀其自有屬性(含各per-key物件)；各鍵給了而無效時改用預設，只在opt.debug為true時提示(見opt.debug)
 * @vue-prop {Array} opt.keys 輸入資料各欄位keys，須為非空陣列，各項須為字串(可為空字串)或數字，否則表格不更新(opt.debug為true時提示)；各項為字面鍵名，含'.'者(如'a.b')取列之'a.b'欄位，不解析為巢狀路徑
 * @vue-prop {Array} opt.rows 輸入資料列，各列為物件，內含各欄位keys之值，例[{},{},...,{}]；非陣列時表格不更新(opt.debug為true時提示)；全部列皆可捲動檢視(只繪製可視範圍之列)；列之就地修改(例如rows[0].name='x')使可視列之文字隨之更新，但欄寬、排序、過濾不重算，須以新陣列取代rows
 * @vue-prop {Object} [opt.kpHead={}] 輸入key對應head物件，值為字串或數字，預設各key值為本身key值
 * @vue-prop {Number} [opt.defHeadMinWidth=null] 輸入cell預設最小寬度數字(px)，須為有限數(可為數字字串)，預設為null
 * @vue-prop {Number} [opt.defHeadMaxWidth=null] 輸入cell預設最大寬度數字(px)，須為有限數(可為數字字串)，預設為null；autoFitColumn為true時此為放寬前之寬度，放寬後可超過
 * @vue-prop {Object} [opt.kpHeadWidth={}] 輸入key對應cell之寬度物件(px)，值須為有限數(可為數字字串)，預設各key值為undefined；未給之欄依全部列之顯示文字(有kpCellFormat者用其結果)量測一次後固定(不同於w-aggrid-vue之預設200px)，給予之欄不量測(大量列時可免量測之成本)，欄位使用cell-render或head-render slot時建議給予；autoFitColumn為true時此為放寬前之寬度，放寬後可超過
 * @vue-prop {Object} [opt.kpCellExtraWidth={}] 輸入key對應cell之額外寬度物件(px)，值須為非負有限數(可為十進位數字字串)，預設各key值為0，無效時用0(本元件新增之鍵)；加於該欄儲存格最大文字寬之後再計欄寬，供cell-render slot或kpColStyle之內距、邊框等於量測時未計入之內容寬度補足(例如slot內另有40px之圖示，給予40)；不加於表頭寬，不加於有給予kpHeadWidth之欄，無資料列時不加
 * @vue-slot {Object} cell-render 輸入cell之渲染slot，slot props為{ value, valueFormatted, key, row }，valueFormatted僅於該欄有kpCellFormat時給予(否則為undefined)；內容超過列高者被裁切
 * @vue-slot {Object} head-render 輸入head之渲染slot，slot props為{ value, key }，排序圖示仍顯示於其右側
 * @vue-slot {Object} head-tooltip 輸入head之提示slot(slot名稱與slot props之value、key同w-aggrid-vue)，slot props為{ value, key, order }，order為該欄目前之排序方向'asc'、'desc'或null(未排序、循環至不排序，本元件新增之屬性)；本元件取slot內容之文字(各非空文字節點為一行，以換行相接；註解與元件節點略過，元素結構與樣式不保留)設為表頭按鈕(不可排序之欄為表頭文字)之原生title，不同於w-aggrid-vue顯示HTML提示框；文字為空時不設title；排序改變時重新取得；slot拋錯時不設title並於console提示一次(不含錯誤文字)
 * @vue-prop {String} [opt.defHeadAlignH='center'] 輸入head預設之左右對齊字串，可選'left'、'center'、'right'，預設為'center'
 * @vue-prop {Object} [opt.kpHeadAlignH={}] 輸入key對應head之左右對齊字串物件，預設各key值為defHeadAlignH，值無效時用defHeadAlignH
 * @vue-prop {Boolean} [opt.defHeadSort=true] 輸入head預設之是否允許排序布林值，預設為true
 * @vue-prop {Object} [opt.kpHeadSort={}] 輸入key對應head之是否允許排序物件，值以真值判斷，null、undefined視為未給，預設各key值為defHeadSort；只決定能否點擊表頭排序，不可排序之欄仍可由sortInit作為排序依據
 * @vue-prop {Function|String} [opt.defHeadSortMethod=null] 輸入head預設之排序方式函數或字串，若需自行定義則給予函數(簽名同ag-grid之comparator: (valueA, valueB, nodeA, nodeB, isInverted)，nodeA與nodeB只有data屬性(該列物件)，isInverted為是否降冪，回傳負數代表A在前，降冪時元件將結果乘以-1)，若需使用內建的自動轉型判斷方式則給予'auto'字串，預設為null(預設比較)；比較結果相同者維持原序，函數拋錯或其結果無法轉為數字者視為相同並於console提示一次(不含錯誤文字)。預設比較於全為數字或全為字串之欄同ag-grid-community 31.3.4(null與undefined最前，其餘以>與<比較)；同一欄混有不同型別者，升冪之次序為null與undefined、數字(含布林、Date，與可轉為數字之字串)、其餘字串(依字元碼)、無法比較者(NaN、Symbol、無法轉為原始值之物件)，結果與輸入次序無關
 * @vue-prop {Object} [opt.kpHeadSortMethod={}] 輸入key對應head之排序方式函數或字串，同defHeadSortMethod，預設各key值為defHeadSortMethod；null、undefined視為未給，值非函數且非非空字串者亦用defHeadSortMethod
 * @vue-prop {Array} [opt.defHeadSortingOrder=['asc','desc',null]] 輸入head預設之點擊排序循環陣列，元素限'asc'、'desc'、null，同ag-grid之sortingOrder，預設為['asc','desc',null]；無效時用預設(本元件新增之鍵)
 * @vue-prop {Object} [opt.kpHeadSortingOrder={}] 輸入key對應head之點擊排序循環陣列物件，例如{ n: ['desc','asc'] }，預設各key值為defHeadSortingOrder；值無效時用defHeadSortingOrder(本元件新增之鍵)
 * @vue-prop {Object} [opt.sortInit=null] 輸入初始排序物件，格式為{ key, order }，只讀其自有屬性，key須在keys內(依文字比對，數字與其文字視為同一欄)，order為'asc'或'desc'，於首次給予或其key、order改變時套用，預設為null；無效時視為未給(本元件新增之鍵)
 * @vue-prop {Function} [opt.sortChange=()=>{}] 輸入點擊表頭改變排序之觸發事件，傳入{ key, order }，order為'asc'、'desc'或null(不排序)，於顯示列重新排序之後觸發(有無法比較之值時亦觸發)，預設為()=>{}(本元件新增之鍵)；函數拋錯時同rowClick
 * @vue-prop {Object} [opt.kpHeadHide={}] 輸入key對應head是否隱藏物件，值須為布林，預設各key值為false；隱藏之欄仍可由sortInit作為排序依據，亦仍參與filterall之比對
 * @vue-prop {Object} [opt.kpRowStyle={}] 輸入key對應row style之物件，可設定各key欄之函數，函數給予該列該key之值，需回傳row style物件，多個key之結果依序合併；任一函數拋錯時該列不套用任何key之樣式，其餘各列照常套用，並於console提示一次(不含錯誤文字)，預設各key值為undefined
 * @vue-prop {Object} [opt.kpColStyle={}] 輸入key對應col style之物件，可設定各key欄之函數(無引數)，回傳之style合併於該欄各儲存格，預設各key值為undefined；不宜改變高度與上下內距，以免列高不固定。欄寬量測時該欄之儲存格同樣帶此style(寫法與顯示時相同，由Vue處理)，故字級、字距、字重、字型、大小寫轉換等改變文字寬度之style計入欄寬(只改文字色、底色者與未給相同)；量測於每次套用opt時進行一次，網頁字型於其後載入完成(document.fonts之loadingdone)時再量一次，函數回傳值於其後改變則不重新量測(須重新給予opt)；函數於每次重建各欄時供顯示用者每欄呼叫一次，未給kpHeadWidth之欄量測時另呼叫一次，與列數及捲動無關；內距、邊框、寬度等盒模型style不計入欄寬(須以kpCellExtraWidth補足)，transform、scale、rotate於量測時略過；函數拋錯或回傳非物件(字串、null、陣列等)時視為未給(拋錯於console提示一次，不含錯誤文字)
 * @vue-prop {String} [opt.defCellAlignH='center'] 輸入cell預設之左右對齊字串，可選'left'、'center'、'right'，預設為'center'
 * @vue-prop {Object} [opt.kpCellAlignH={}] 輸入key對應cell之左右對齊字串物件，預設各key值為defCellAlignH，值無效時用defCellAlignH
 * @vue-prop {Object} [opt.kpCellFormat={}] 輸入key對應cell之值格式化函數物件，函數簽名為(value, key, row, params)，params恆為null(本元件無ag-grid之params)，回傳顯示字串，回傳null或undefined代表不格式化維持原值；作用於顯示、欄寬量測與filterall之比對(隱藏之欄於過濾時亦呼叫)，排序仍依原值；與cell-render slot可並用，slot props之value為原值、valueFormatted為格式化值；函數拋錯時於console提示並顯示原值，預設各key值為undefined
 * @vue-prop {Function} [opt.rowClick=()=>{}] 輸入row click之觸發事件，傳入(key, row)，row為該列原物件，於cellClick之後觸發，預設為()=>{}；函數拋錯時於console提示一次(每份opt每種回呼一次，不含錯誤文字)，不影響本元件與同一動作之其他回呼，其他各回呼同此
 * @vue-prop {Function} [opt.rowDbClick=()=>{}] 輸入row double click之觸發事件，傳入(key, row)，於cellDbClick之後觸發，預設為()=>{}
 * @vue-prop {Function} [opt.rowMouseEnter=()=>{}] 輸入row mouseenter之觸發事件，傳入(key, row)之深拷貝，key為滑鼠最初移入之欄，預設為()=>{}
 * @vue-prop {Function} [opt.rowMouseLeave=()=>{}] 輸入row mouseleave之觸發事件，傳入(key, row)之深拷貝，row為移入當時之內容，預設為()=>{}；停留中重新給予opt、改變filterall或排序時亦觸發，由移入當時之opt之回呼接收，滑鼠再移動時重新觸發移入
 * @vue-prop {Function} [opt.cellClick=()=>{}] 輸入cell click之觸發事件，傳入(key, row)，row為該列原物件，預設為()=>{}
 * @vue-prop {Function} [opt.cellDbClick=()=>{}] 輸入cell double click之觸發事件，傳入(key, row)，預設為()=>{}
 * @vue-prop {Function} [opt.cellMouseEnter=()=>{}] 輸入cell mouseenter之觸發事件，傳入(key, row)之深拷貝，預設為()=>{}
 * @vue-prop {Function} [opt.cellMouseLeave=()=>{}] 輸入cell mouseleave之觸發事件，傳入(key, row)之深拷貝，觸發時機與接收者同rowMouseLeave，於其之前觸發，預設為()=>{}
 * @vue-prop {Boolean} [opt.autoFitColumn=false] 輸入欄寬合計不足容器寬時是否依比例放寬至填滿布林值，預設false；欄寬不會縮到內容寬以下，合計超過容器寬時橫向捲動(不同於w-aggrid-vue之sizeColumnsToFit會縮窄欄位)
 * @vue-prop {Number} [opt.rowHeight=34] 輸入列高數字(px)，須為正數(可為數字字串)，建議整數，預設34；無效時用預設(本元件新增之鍵)
 * @vue-prop {Number} [opt.rowBuffer=10] 輸入可視範圍上下各多繪製之列數，須為非負整數(可為數字字串)，預設10；無效時用預設(本元件新增之鍵)
 * @vue-prop {String} [opt.language='en'] 輸入指定語系字串，可選'en'、'zh-tw'、'zh-cn'，預設為'en'
 * @vue-prop {Object} [opt.localeText={}] 輸入覆寫表格文字之字典物件，本元件只用'noRowsToShow'(數據為空)與'noRowsToShowFiltered'(數據列數大於0而filterall使顯示列數為0)，值為字串(可為空字串)；查找順序為先查本字典，查無再用opt.language之內建字典(未知語系用en)；非一般物件時視為未給予，值非字串之鍵略過。內建文字同w-aggrid-vue：noRowsToShow為en'No Rows To Show'、zh-tw'無資料可顯示'、zh-cn'无数据可显示'；noRowsToShowFiltered為en'No Rows Match The Filter'、zh-tw'無符合過濾條件之資料'、zh-cn'无符合过滤条件的数据'
 * @vue-prop {Boolean} [opt.showOverlayWhenFilteredEmpty=true] 輸入是否於數據列數大於0而filterall使顯示列數為0時改顯示'noRowsToShowFiltered'，設為false則顯示'noRowsToShow'；非布林值時使用預設true
 * @vue-prop {Boolean} [opt.debug=false] 輸入是否提示無效之輸入布林值，須恰為true才生效(非布林視為false)，預設false。false時opt各鍵(與height、filterall)之無效值靜默改用預設；true時另輸出一則警告，說明哪個鍵因無效已改用預設，格式為'[w-smptable-vue] invalid opt.<鍵>: must be <種類>, using default <預設>'(或結尾為', ignored'、', using the default'；per-key物件之鍵寫為<key>，height、filterall非opt之鍵，寫為height、filterall)，只含固定詞彙，不含使用端給予之值；出口為opt.funLog(以(msg, { fn, reason, key })呼叫)，未給則console.warn；同一鍵每個行程(頁面)只警告一次(wsemi getOptReader)。opt本身非一般物件或不可讀時讀不到debug，不提示
 * @vue-prop {Boolean} [opt.logDetail=false] 輸入是否於console輸出遮罩後之細節，預設false。本元件之診斷訊息(使用端函數拋錯、總高超過瀏覽器上限、容器高未受限等狀態訊息)預設只輸出固定詞彙與鍵名，不輸出使用端給予之值、錯誤訊息原文與堆疊；設為true時改輸出細節(經wsemi遮罩)。其值須恰為true才生效；於每次套用opt時讀取一次
 * @vue-prop {Function} [opt.funLog=null] 輸入輸出函數，預設null。給予函數時，本元件之診斷輸出以(label, safe, detail)呼叫它而不寫console(logDetail不作用)；opt.debug為true時，無效輸入之警告亦以(msg, { fn, reason, key })呼叫它(同wsemi之慣例：同一個funLog收兩種形狀)；給予空函數即可關閉本元件全部console輸出；函數自身拋錯不影響本元件；於每次套用opt時讀取一次(只讀自有屬性)
 * @vue-prop {Number|String} [height=300] 表格高度，非負數字(或數字字串)之單位為px；字串為CSS之height值，須通過瀏覽器之CSS.supports('height', 值)，例如'300px'、'50vh'、'calc(100vh - 120px)'；其餘(例如'abc'、'-5px')用預設300並依opt.debug提示，預設300。百分比相對於元件之根元素(height為'100%'時，須宿主給元件定高，例如元件之style為'height:100%'且其父層定高)；'auto'、'fit-content'、元件根元素無定高時之'100%'等使容器高隨內容增高者，虛擬捲動失效(全部列皆繪製)，於版面計算後提示一次
 * @vue-prop {String|Number} [filterall=''] 輸入對全表數據進行過濾之字串，數字以其文字比對：各列於opt.keys各欄(含隱藏之欄)之顯示文字(有opt.kpCellFormat者為其結果，物件與陣列為其JSON)逐一判斷是否含filterall整串(區分大小寫，不以空白分割為多個關鍵字，不跨欄比對)，任一欄含者該列保留，opt.keys以外之鍵不比對；''、null、undefined為不過濾，其他型別亦不過濾並依opt.debug提示；讀取某列之某欄即拋錯者該欄視為空文字，其餘欄照常比對，並於console提示一次(附欄位key)；改變時捲回頂端，預設為''
 * @vue-data {String} [state='showing'] 元件根節點(class為CompCssWSmptableVue)之DOM屬性state，'showing'為初值，掛載後首次量完欄寬並繪製時改為'shown'，之後不再回到'showing'(不同於w-aggrid-vue之淡入，本元件無淡入)；供使用端(例如e2e截圖)以[state="shown"]等待；不代表數據已載入
 */
export default {
    components: {
        WstVNodes,
    },
    props: {
        opt: {
            type: Object,
        },
        height: {
            type: [Number, String],
            default: 300,
        },
        filterall: {
            type: [String, Number],
            default: '',
        },
    },
    data: function() {
        return {
            state: 'showing',
            rev: 0, //非響應式狀態($_st)改變時遞增, 使畫面重繪
            revCols: 0, //重建各欄時遞增, 使各欄之儲存格style重取
            rs: 0, //繪製範圍首列(含)
            re: 0, //繪製範圍末列(不含)
            n: 0, //顯示列數
            headH: 0, //表頭高度
            containerW: 0, //捲動容器可用寬度
            rowHeight: 34,
            sortKey: null, //目前排序之欄位key
            sortOrder: undefined, //目前排序之欄之方向, 'asc'、'desc'、null(循環至不排序), 他欄為undefined(未排序過)
        }
    },
    computed: {

        scrollerStyle: function() {
            let vo = this
            return `height:${heightCss(vo.height).css};`
        },

        cols: function() {
            let vo = this
            // eslint-disable-next-line no-unused-expressions
            vo.rev //讀取rev以建立依賴: 非響應式之$_st改變時遞增rev使本計算屬性重算
            return vo.$_st.cols
        },

        cellStyles: function() {
            //各欄之儲存格style(次序同cols), 每次重建各欄時各取一次, 捲動、排序、過濾不重取; kpColStyle之函數讀取響應式資料者, 該資料改變時重取
            let vo = this
            // eslint-disable-next-line no-unused-expressions
            vo.revCols //讀取revCols以建立依賴: 非響應式之$_st.cols重建時遞增revCols使本計算屬性重算
            return vo.$_st.cols.map((c) => vo.getCellStyle(c))
        },

        tableStyle: function() {
            let vo = this
            let cols = vo.cols
            if (cols.length === 0) {
                return 'width:100%;'
            }
            let w = 0
            for (let c of cols) {
                w += c.w
            }
            return `width:${w}px;`
        },

        visRows: function() {
            let vo = this
            // eslint-disable-next-line no-unused-expressions
            vo.rev //讀取rev以建立依賴: 非響應式之$_st改變時遞增rev使本計算屬性重算
            return vo.$_st.view.slice(vo.rs, vo.re)
        },

        padTop: function() {
            let vo = this
            return vo.rs * vo.rowHeight
        },

        padBottom: function() {
            let vo = this
            return Math.max(0, vo.n - vo.re) * vo.rowHeight
        },

        cellBoxStyle: function() {
            let vo = this
            let h = Math.max(0, vo.rowHeight - 1) //扣除儲存格下框線1px
            return `height:${h}px; line-height:${h}px;`
        },

        emptyText: function() {
            let vo = this
            // eslint-disable-next-line no-unused-expressions
            vo.rev //讀取rev以建立依賴: 非響應式之$_st改變時遞增rev使本計算屬性重算
            if (vo.n > 0) {
                return null
            }
            let cfg = vo.$_st.cfg
            let key = 'noRowsToShow'
            if (cfg && cfg.rows.length > 0 && cfg.showOverlayWhenFilteredEmpty) {
                key = 'noRowsToShowFiltered' //數據列數大於0而filterall使顯示列數為0
            }
            let language = cfg ? cfg.language : 'en'
            let localeText = cfg ? cfg.localeText : {}
            if (Object.prototype.hasOwnProperty.call(localeText, key)) {
                return localeText[key]
            }
            return getLangText(language, key, getLangText('en', key))
        },

    },
    created: function() {
        let vo = this

        //$_st, 非響應式狀態: 大量列與量測結果不放入data, 避免Vue逐列建立響應式與依賴
        vo.$_st = {
            ...genTableState(),
            raf: null,
            rafLayout: null,
            rafFonts: null,
            onWinResize: null,
            onFonts: null, //網頁字型載入完成之監聽函數
            ro: null,
            unwatchOpt: null,
            hover: { cell: null, row: null }, //滑鼠停留中之儲存格與列, 各為{ id, field, data, leave }或null, leave為移入當時之離開回呼
            logged: {},
            diag: null, //本次套用之診斷出口(getDiag)
            warnOpt: null, //本次opt之getOptReader之rd.warn(height、filterall之提示沿用)
            mounted: false, //已掛載且未銷毀
        }

    },
    mounted: function() {
        let vo = this
        let st = vo.$_st
        st.mounted = true

        //watch opt, 讀取opt各鍵之依賴由normalizeOpt建立, 任一被讀取之鍵改變(含opt.rows之陣列增減)即重新套用
        st.unwatchOpt = vo.$watch(() => normalizeOpt(vo.opt), (r) => {
            vo.applyNorm(r)
        }, { immediate: true })

        //resize
        let el = vo.$refs.scroller
        if (typeof ResizeObserver !== 'undefined') {
            st.ro = new ResizeObserver(() => {
                vo.requestLayout()
            })
            st.ro.observe(el)
        }
        else {
            st.onWinResize = () => {
                vo.requestLayout()
            }
            window.addEventListener('resize', st.onWinResize)
        }

        //fonts, 網頁字型於掛載後才載入完成時字寬改變, 須重新量測; 掛載時已在載入中者另等ready
        let fonts = document.fonts
        if (fonts && isfun(fonts.addEventListener)) {
            st.onFonts = () => {
                vo.requestRemeasure()
            }
            fonts.addEventListener('loadingdone', st.onFonts)
            if (fonts.status === 'loading') {
                fonts.ready.then(st.onFonts)
            }
        }

        //state
        vo.$nextTick(() => {
            vo.layout()
            vo.$nextTick(() => {
                vo.state = 'shown'
            })
        })

    },
    beforeDestroy: function() {
        let vo = this
        let st = vo.$_st
        st.mounted = false
        if (isfun(st.unwatchOpt)) {
            st.unwatchOpt()
        }
        if (st.onFonts) {
            document.fonts.removeEventListener('loadingdone', st.onFonts)
            st.onFonts = null
        }
        if (st.rafFonts !== null) {
            cancelAnimationFrame(st.rafFonts)
            st.rafFonts = null
        }
        if (st.ro) {
            st.ro.disconnect()
            st.ro = null
        }
        if (st.onWinResize) {
            window.removeEventListener('resize', st.onWinResize)
            st.onWinResize = null
        }
        if (st.raf !== null) {
            cancelAnimationFrame(st.raf)
            st.raf = null
        }
        if (st.rafLayout) {
            cancelAnimationFrame(st.rafLayout)
            st.rafLayout = null
        }
    },
    watch: {

        filterall: function() {
            let vo = this
            if (!vo.$_st.mounted) {
                return
            }
            vo.hintFilterall()
            vo.rebuild({ resetScroll: true })
        },

        height: function() {
            let vo = this
            vo.hintHeight()
        },

    },
    methods: {

        hasSlot: function(name) {
            //$scopedSlots非響應式, 於每次繪製時直接判斷(不放computed以免快取過期)
            let vo = this
            return isfun(vo.$scopedSlots[name])
        },

        logErrOnce: function(label, err, extra) {
            let vo = this
            let st = vo.$_st
            if (st.logged[label]) {
                return
            }
            st.logged[label] = true
            let diag = st.diag
            diag(label, Object.assign({}, extra, diag.brief(err)), () => err)
        },

        hintOnce: function(label, safe) {
            //固定詞彙之提示(不含值), 每個label於同一份設定下只輸出一次, 經本次套用之診斷出口
            let vo = this
            let st = vo.$_st
            if (st.logged[label]) {
                return
            }
            st.logged[label] = true
            st.diag(label, safe)
        },

        hintState: function(label) {
            //狀態訊息(固定詞彙, 不含值), 經本次套用之診斷出口
            let vo = this
            vo.$_st.diag(label)
        },

        hintHeight: function() {
            //height給了而無效時用預設300px, 並經本次opt之getOptReader出口提示(opt.debug為true才輸出, 同一行程一次; 訊息之名稱見normalizeOpt之PROP_NAMES)
            let vo = this
            let st = vo.$_st
            if (!heightCss(vo.height).ok && isfun(st.warnOpt)) {
                st.warnOpt('height', DESC_HEIGHT, '300')
            }
        },

        hintFilterall: function() {
            //filterall給了而無效時不過濾, 提示之出口與去重同height
            let vo = this
            let st = vo.$_st
            if (!filterText(vo.filterall).ok && isfun(st.warnOpt)) {
                st.warnOpt('filterall', DESC_FILTERALL, '\'\'')
            }
        },

        callFun: function(name, fun, args) {
            //呼叫使用端給予之事件回呼: 拋錯時提示一次, 不中斷元件流程與其後之回呼
            let vo = this
            try {
                fun(...args)
            }
            catch (err) {
                vo.logErrOnce(`[w-smptable-vue] opt.${name} function threw, the error is ignored`, err)
            }
        },

        applyNorm: function(r) {
            let vo = this
            let st = vo.$_st

            //warnOpt, 本次opt之提示出口(opt未給或無效時不輸出), height、filterall沿用之
            st.warnOpt = r.warn
            vo.hintHeight()
            vo.hintFilterall()

            //none, 由有效改為未給時清空, 回到初始之空白表格
            if (r.status === 'none' && st.cfg) {
                Object.assign(st, genTableState())
                vo.sortKey = null
                vo.sortOrder = undefined
                vo.rowHeight = DEF_ROW_HEIGHT
                vo.revCols++
                vo.rebuild({ resetScroll: true })
            }

            //status, invalid時表格不更新(無效值之提示已由normalizeOpt依opt.debug輸出)
            if (r.status !== 'ok') {
                return
            }

            //diag, 以本次讀取之快照建立診斷出口一次
            st.diag = getDiag(r.diagOpt, DIAG_CFG)
            st.hintedUnbounded = false

            let cfg = r.cfg
            st.cfg = cfg
            st.logged = {} //新設定之函數重新允許提示一次
            st.cw = genCharCache() //樣式或字型可能已改變, 重新量測; 並使快取只含本次用到者

            //hintedTotalH, 資料(rows之參照、長度)或列高改變時重新允許提示一次
            if (st.lastRows !== cfg.rows || st.lastRowsLen !== cfg.rows.length || vo.rowHeight !== cfg.rowHeight) {
                st.hintedTotalH = false
            }
            vo.rowHeight = cfg.rowHeight

            //sort, 目前排序欄不在keys內時清除
            if (vo.sortKey !== null && cfg.keys.indexOf(vo.sortKey) < 0) {
                vo.sortKey = null
                vo.sortOrder = undefined
            }

            //sortInit, 首次給予或其key、order改變時套用
            let sig = cfg.sortInit ? `${cfg.sortInit.order}|${cfg.sortInit.key}` : null
            let bSortInit = false
            if (sig !== null && sig !== st.lastSortInitSig) {
                vo.sortKey = cfg.sortInit.key
                vo.sortOrder = cfg.sortInit.order
                bSortInit = true
            }
            st.lastSortInitSig = sig

            //resetScroll, rows或keys改變、套用sortInit時回頂端
            let keysSig = cfg.keys.join('\u0000')
            let resetScroll = bSortInit || st.lastRows !== cfg.rows || st.lastRowsLen !== cfg.rows.length || st.lastKeysSig !== keysSig
            st.lastRows = cfg.rows
            st.lastRowsLen = cfg.rows.length
            st.lastKeysSig = keysSig

            //cols, 量測欄寬
            vo.buildCols()

            //rebuild
            vo.rebuild({ resetScroll })

        },

        buildCols: function() {
            let vo = this
            let st = vo.$_st
            let cfg = st.cfg
            let cols = []
            for (let i = 0; i < cfg.keys.length; i++) {
                let key = cfg.keys[i]
                if (cfg.kpHeadHide[key]) {
                    continue
                }
                cols.push({
                    ci: i,
                    key,
                    head: cfg.kpHead[key],
                    headAlign: cfg.kpHeadAlignH[key],
                    cellAlign: cfg.kpCellAlignH[key],
                    sortable: cfg.kpHeadSort[key],
                    sortingOrder: cfg.kpHeadSortingOrder[key],
                    method: cfg.kpHeadSortMethod[key],
                    fmt: cfg.kpCellFormat[key],
                    colStyleFun: cfg.kpColStyle[key],
                    fixedW: cfg.kpHeadWidth[key],
                    extraW: cfg.kpCellExtraWidth[key],
                    w: 0,
                })
            }

            //baseWidths
            let ws = vo.measureWidths(cols)
            st.baseWidths = ws
            for (let i = 0; i < cols.length; i++) {
                cols[i].w = ws[i]
            }
            st.cols = cols
            vo.revCols++
            vo.fitCols()
        },

        requestRemeasure: function() {
            //網頁字型載入完成後重新量測欄寬, 同一畫面更新內之多次通知只量一次; 量測本身不改變字型, 不會再引起通知
            let vo = this
            let st = vo.$_st
            if (!st.mounted || st.rafFonts !== null) {
                return
            }
            st.rafFonts = requestAnimationFrame(() => {
                st.rafFonts = null
                if (!st.cfg) {
                    return
                }
                st.cw = genCharCache()
                vo.buildCols()
                vo.rev++
                vo.$nextTick(() => {
                    vo.layout()
                })
            })
        },

        measureWidths: function(cols) {
            let vo = this
            let st = vo.$_st
            let cfg = st.cfg
            let rows = cfg.rows

            //texts
            let headTexts = []
            let cellTexts = []
            for (let c of cols) {
                headTexts.push(c.head)
                let ts = null
                if (!isnum(c.fixedW)) {
                    ts = new Array(rows.length)
                    let onErr = (err) => {
                        vo.logErrOnce('[w-smptable-vue] opt.kpCellFormat function threw, the raw value is shown', err, { colKey: c.key })
                    }
                    for (let j = 0; j < rows.length; j++) {
                        ts[j] = getCellInfo(rows[j], c.key, c.fmt, onErr).text
                    }
                }
                cellTexts.push(ts)
            }

            //measure chars, 儲存格依各欄之kpColStyle量測(各欄所用之快取可能不同)
            let head = vo.measureChars('th', headTexts)
            let cells = []
            for (let i = 0; i < cols.length; i++) {
                cells.push(cellTexts[i] ? vo.measureChars('td', cellTexts[i], cols[i]) : null)
            }

            //widths
            let ws = []
            for (let i = 0; i < cols.length; i++) {
                let c = cols[i]
                let headTextW = vo.textW(head.cache, head.texts[i])
                let cellTextW = 0
                if (cells[i]) {
                    let ts = cells[i].texts
                    for (let t of ts) {
                        let w = vo.textW(cells[i].cache, t)
                        if (w > cellTextW) {
                            cellTextW = w
                        }
                    }
                    //kpCellExtraWidth, 只加於儲存格最大文字寬(不加於表頭、kpHeadWidth之欄、無資料列時)
                    if (ts.length > 0) {
                        cellTextW += c.extraW
                    }
                }
                ws.push(calcColWidth({
                    headTextW,
                    cellTextW,
                    sortable: c.sortable,
                    fixed: c.fixedW,
                    min: cfg.defHeadMinWidth,
                    max: cfg.defHeadMaxWidth,
                }))
            }
            return ws
        },

        measureChars: function(kind, texts, c) {
            //以實際樣式之隱藏元素逐字量寬並快取(字型與字重取自本元件之樣式), 回傳{ cache, texts }: 所用之快取, 與依顯示之空白規則摺疊後之文字
            //空白規則取自量測用元素之white-space: nowrap(本元件之樣式)與normal者摺疊(collapseSpace), 宿主改為保留空白者(如pre)以全部字元計
            //儲存格有kpColStyle之欄, 以其樣式套用於量測用之儲存格(見mountMeasureBox), 依字寬簽章(getFontSig)分別快取: 簽章同於無樣式者(如只改色)共用無樣式之快取與元素
            let vo = this
            let st = vo.$_st
            let cache = st.cw[kind]
            let host = kind === 'th' ? vo.$refs.mth : vo.$refs.mtd
            let box = kind === 'td' ? vo.mountMeasureBox(c) : null
            try {
                if (box && host) {
                    let sig = getFontSig(getComputedStyle(box.td)) //簽章取自量測用之td本身(非繼承之屬性如zoom, 其內層div之computed值不反映)
                    if (sig !== getFontSig(getComputedStyle(host.parentNode))) {
                        if (!st.cw.sig.has(sig)) {
                            st.cw.sig.set(sig, new Map())
                        }
                        cache = st.cw.sig.get(sig)
                        host = box.host
                    }
                }
                let ws = host ? getComputedStyle(box ? box.host : host).whiteSpace : 'nowrap'
                if (ws === 'nowrap' || ws === 'normal') {
                    texts = texts.map(collapseSpace)
                }
                vo.fillChars(cache, host, texts)
            }
            finally {
                if (box) {
                    box.td.parentNode.removeChild(box.td)
                }
            }
            return { cache, texts }
        },

        mountMeasureBox: function(c) {
            //有kpColStyle之欄, 以Vue自身之vnode建立與patch(顯示之:style經同一處理, 不自行正規化style)建出帶該樣式之儲存格, 置入量測表; 回傳{ td, host }, 無樣式或無法建立時回傳null(此欄以無樣式量測)
            let vo = this
            let style = isfun(c.colStyleFun) ? vo.getColStyle(c) : null
            if (style === null || Object.keys(style).length === 0) {
                return null
            }
            let mtr = vo.$refs.mtr
            let td = null
            try {
                td = vo.__patch__(undefined, vo.$createElement('td', { style }, [vo.$createElement('div', { class: 'wst-cell' })]))
            }
            catch (err) {
                td = null
            }
            if (!mtr || !td || !td.firstChild) {
                vo.hintOnce('[w-smptable-vue] opt.kpColStyle is not applied when measuring column width', { colKey: c.key })
                return null
            }
            //transform類不改變版面寬度, 而量測取getBoundingClientRect(含變形), 故量測時取消之(setProperty不帶priority即取代同屬性之內嵌宣告, 含帶!important者)
            for (let p of ['transform', 'scale', 'rotate']) {
                td.style.setProperty(p, 'none')
            }
            mtr.appendChild(td)
            return { td, host: td.firstChild }
        },

        fillChars: function(cache, host, texts) {
            //未於cache之字元, 逐字以host內之行內元素量寬, 寫入cache
            let vo = this
            let need = new Set()
            for (let t of texts) {
                if (!isstr(t)) {
                    continue
                }
                for (let ch of t) {
                    if (!cache.has(ch)) {
                        need.add(ch)
                    }
                }
            }
            if (need.size === 0) {
                return
            }
            if (!host) {
                for (let ch of need) {
                    cache.set(ch, 8)
                }
                return
            }
            let chs = Array.from(need)
            let frag = document.createDocumentFragment()
            let spans = []
            for (let ch of chs) {
                let sp = document.createElement('span')
                sp.style.whiteSpace = 'pre'
                sp.textContent = ch
                frag.appendChild(sp)
                spans.push(sp)
            }
            host.appendChild(frag)
            //祖先元素之transform(如縮放中之對話框)使getBoundingClientRect之值含縮放, 以版面寬度已知之參考元素求水平縮放比後還原為版面寬度; 無法求得(祖先為display:none或縮放為0, 量得之寬皆為0)時不寫入快取, 之後重新套用opt仍可量測
            let k = vo.getScaleX()
            if (k !== null) {
                for (let i = 0; i < chs.length; i++) {
                    cache.set(chs[i], unscaleWidth(spans[i].getBoundingClientRect().width, k))
                }
            }
            host.textContent = ''
        },

        getScaleX: function() {
            //量測表所在位置之祖先元素transform之水平縮放比(見calcScaleX; 祖先含旋轉時回1不校正), 與fillChars量寬於同一同步流程內讀取; 無參考元素時視為未縮放
            let vo = this
            let ref = vo.$refs.mref
            if (!ref) {
                return 1
            }
            let rc = ref.getBoundingClientRect()
            return calcScaleX(rc.width, ref.offsetWidth, rc.height)
        },

        textW: function(cache, t) {
            if (!isstr(t)) {
                return 0
            }
            let w = 0
            for (let ch of t) {
                w += cache.get(ch) || 0
            }
            return w
        },

        fitCols: function() {
            let vo = this
            let st = vo.$_st
            let cfg = st.cfg
            if (!cfg) {
                return
            }
            let ws = fitColWidths(st.baseWidths, vo.containerW, cfg.autoFitColumn)
            let changed = false
            for (let i = 0; i < st.cols.length; i++) {
                if (st.cols[i].w !== ws[i]) {
                    st.cols[i].w = ws[i]
                    changed = true
                }
            }
            return changed
        },

        rebuild: function({ resetScroll }) {
            let vo = this
            let filtered = vo.filterRows()
            vo.setView(filtered, vo.sortView(filtered), resetScroll)
            vo.$nextTick(() => {
                vo.layout()
            })
        },

        setView: function(filtered, view, resetScroll) {
            //一次換齊顯示中之資料與其範圍, 最後才送出離開事件: 其回呼內更換opt、銷毀元件或呼叫本元件之方法時, 皆已是新狀態
            let vo = this
            let st = vo.$_st
            st.filtered = filtered
            st.view = view
            vo.n = view.length
            if (resetScroll && vo.$refs.scroller) {
                vo.$refs.scroller.scrollTop = 0
            }
            vo.rev++
            vo.updateRange()
            vo.leaveTable() //列序或內容已改變, 使下一次移入重新觸發
        },

        filterRows: function() {
            //依filterall過濾: 逐欄比對keys各欄(含隱藏欄)之顯示文字, 文字與畫面同由getCellText取得(kpCellFormat之函數拋錯時用原值並提示)
            //讀取列之某欄即拋錯者, 該列之該欄視為空文字, 其餘欄與其他列照常比對, 提示一次並附欄位key
            let vo = this
            let cfg = vo.$_st.cfg
            if (!cfg) {
                return []
            }
            let getText = (value, key, row) => {
                return vo.getCellText(row, { key, fmt: cfg.kpCellFormat[key] })
            }
            let onError = (err, { key }) => {
                vo.logErrOnce('[w-smptable-vue] reading the column named in colKey threw when filtering, it is treated as empty', err, { colKey: key })
            }
            return filterRowsByAll(cfg.rows, filterText(vo.filterall).text, { keys: cfg.keys, getText, onError })
        },

        sortView: function(rows) {
            //依目前之排序欄位與方向取得顯示列
            let vo = this
            let key = vo.sortKey
            let order = vo.sortOrder
            if (key === null || (order !== 'asc' && order !== 'desc')) {
                return rows
            }
            let method = vo.$_st.cfg.kpHeadSortMethod[key]
            let onErr = (err) => {
                if (isfun(method)) {
                    vo.logErrOnce('[w-smptable-vue] opt.kpHeadSortMethod function threw, the rows are treated as equal', err, { colKey: key })
                }
                else {
                    vo.logErrOnce('[w-smptable-vue] some values of the column can not be compared, they are treated as equal', err, { colKey: key })
                }
            }
            return sortRows(rows, key, order, method, onErr)
        },

        onClickHead: function(c) {
            let vo = this
            let st = vo.$_st
            let cfg = st.cfg
            if (!cfg || !c.sortable) {
                return
            }
            let cur = vo.sortKey === c.key ? vo.sortOrder : undefined
            let next = getNextOrder(cur, c.sortingOrder)
            vo.sortKey = c.key
            vo.sortOrder = next
            vo.setView(st.filtered, vo.sortView(st.filtered), true)
            vo.callFun('sortChange', cfg.sortChange, [{ key: c.key, order: next }])
        },

        getSortState: function(c) {
            let vo = this
            if (vo.sortKey === c.key && (vo.sortOrder === 'asc' || vo.sortOrder === 'desc')) {
                return vo.sortOrder
            }
            return ''
        },

        getAriaSort: function(c) {
            let vo = this
            if (!c.sortable) {
                return null
            }
            let s = vo.getSortState(c)
            if (s === 'asc') {
                return 'ascending'
            }
            if (s === 'desc') {
                return 'descending'
            }
            return 'none'
        },

        onScroll: function() {
            let vo = this
            let st = vo.$_st
            if (st.raf !== null) {
                return
            }
            st.raf = requestAnimationFrame(() => {
                st.raf = null
                vo.updateRange()
            })
        },

        requestLayout: function() {
            let vo = this
            let st = vo.$_st
            if (st.rafLayout) {
                return
            }
            st.rafLayout = requestAnimationFrame(() => {
                st.rafLayout = null
                vo.layout()
            })
        },

        layout: function() {
            //量測表頭高度與容器寬度, 重算欄寬與繪製範圍
            let vo = this
            let el = vo.$refs.scroller
            if (!el) {
                return
            }
            let thead = vo.$refs.thead
            let headH = thead ? thead.offsetHeight : 0
            if (headH !== vo.headH) {
                vo.headH = headH
            }
            let cw = el.clientWidth
            if (cw !== vo.containerW) {
                vo.containerW = cw
                if (vo.fitCols()) {
                    vo.rev++
                }
            }
            vo.updateRange()
            vo.checkHeights(el)
        },

        checkHeights: function(el) {
            //版面計算後之狀態提示(經st.diag, 不須opt.debug):
            //1. 總高(表頭高+列數x列高)超過瀏覽器之元素高度上限: 其後之列捲不到; 每次資料改變(rows之參照、長度或列高改變)提示一次
            //   判準為表格實得之高小於所設之高1px以上(各瀏覽器之上限不同, 不與固定數字比對); 不佔版面之列(kpRowStyle給予display為none等)與列高小數之捨去不計, 表格不佔版面(祖先為display:none、全部欄隱藏)時不判定
            //2. 容器高未受限: 捲動容器之高等於其內容(表格)之高(不能捲動、隨列數增高)且高於瀏覽器視窗, 此時可視範圍即全部列, 虛擬捲動失效; 每次套用opt至多提示一次
            //   判準取版面計算後可觀察之事實(不由height之字串推論): height為'auto'、'fit-content'或元件根元素無定高時之'100%'皆屬之; 有定高(含元件根元素定高時之'100%')者容器高不隨內容, 不屬之; 容器高不高於視窗者全部列本就可見, 不提示
            let vo = this
            let st = vo.$_st
            let table = vo.$refs.table
            if (!st.cfg || vo.n <= 0 || !table) {
                return
            }
            if (!st.hintedTotalH && table.offsetHeight > 0 && st.cols.length > 0) {
                let miss = vo.headH + vo.n * vo.rowHeight - table.offsetHeight
                if (miss >= 1) {
                    for (let tr of table.querySelectorAll('.wst-row')) {
                        miss -= tr.offsetHeight === 0 ? vo.rowHeight : ROW_H_SLACK
                    }
                }
                if (miss >= 1) {
                    st.hintedTotalH = true
                    vo.hintState(LABEL_TOTAL_H)
                }
            }
            if (!st.hintedUnbounded) {
                let ch = el.clientHeight
                if (el.scrollHeight - ch <= 1 && ch - table.offsetHeight <= 1 && ch > window.innerHeight) { //容許1px之取整差
                    st.hintedUnbounded = true
                    vo.hintState(LABEL_UNBOUNDED)
                }
            }
        },

        updateRange: function() {
            let vo = this
            let st = vo.$_st
            let el = vo.$refs.scroller
            let viewHeight = el ? el.clientHeight : 0
            let scrollTop = el ? el.scrollTop : 0
            let rowBuffer = st.cfg ? st.cfg.rowBuffer : 10
            let r = calcVisibleRange({
                scrollTop,
                viewHeight,
                headHeight: vo.headH,
                rowHeight: vo.rowHeight,
                rowBuffer,
                n: vo.n,
            })
            if (r.s !== vo.rs) {
                vo.rs = r.s
            }
            if (r.e !== vo.re) {
                vo.re = r.e
            }
        },

        getCellText: function(r, c) {
            let vo = this
            let onErr = (err) => {
                vo.logErrOnce('[w-smptable-vue] opt.kpCellFormat function threw, the raw value is shown', err, { colKey: c.key })
            }
            return getCellInfo(r, c.key, c.fmt, onErr).text
        },

        renderCell: function(r, c) {
            let vo = this
            let fn = vo.$scopedSlots['cell-render']
            let onErr = (err) => {
                vo.logErrOnce('[w-smptable-vue] opt.kpCellFormat function threw, the raw value is shown', err, { colKey: c.key })
            }
            let info = getCellInfo(r, c.key, c.fmt, onErr)
            return fn({
                value: info.value,
                valueFormatted: isfun(c.fmt) ? info.valueFormatted : undefined,
                key: c.key,
                row: r,
            })
        },

        renderHead: function(c) {
            let vo = this
            let fn = vo.$scopedSlots['head-render']
            return fn({
                value: c.head,
                key: c.key,
            })
        },

        getHeadTitle: function(c) {
            //head-tooltip slot之內容轉為表頭按鈕(不可排序之欄為表頭文字)之原生title, 無slot或轉得之文字為空時不設title; slot拋錯時不設並提示一次
            let vo = this
            let fn = vo.$scopedSlots['head-tooltip']
            if (!isfun(fn)) {
                return undefined
            }
            try {
                let s = vo.getSortState(c)
                let text = vnodesText(fn({
                    value: c.head,
                    key: c.key,
                    order: s === '' ? null : s,
                }))
                return text === '' ? undefined : text
            }
            catch (err) {
                vo.logErrOnce('[w-smptable-vue] head-tooltip slot threw, no title is shown', err, { colKey: c.key })
                return undefined
            }
        },

        getRowStyle: function(r) {
            let vo = this
            let cfg = vo.$_st.cfg
            let style = {}
            if (cfg && cfg.tableClickEnable) {
                style = merge(style, STYLE_POINTER)
            }
            if (cfg) {
                //任一函數拋錯者該列不套kpRowStyle之任何樣式(同w-aggrid-vue), 其餘各列不受影響
                let styleFuns = merge({}, style)
                let bThrew = false
                for (let rs of cfg.kpRowStyle) {
                    try {
                        let s = rs.fun(getRowValue(r, rs.key))
                        if (isobj(s)) {
                            styleFuns = merge(styleFuns, s)
                        }
                    }
                    catch (err) {
                        bThrew = true
                        vo.logErrOnce('[w-smptable-vue] opt.kpRowStyle function threw, no style is applied to the row', err, { colKey: rs.key })
                    }
                }
                if (!bThrew) {
                    style = styleFuns
                }
            }
            style.height = `${vo.rowHeight}px`
            return style
        },

        getColStyle: function(c) {
            //kpColStyle之函數(無引數)回傳之style, 非物件(字串、null、陣列等)或函數拋錯時為null(拋錯提示一次); 顯示(getCellStyle)與欄寬量測(mountMeasureBox)共用
            let vo = this
            if (!isfun(c.colStyleFun)) {
                return null
            }
            try {
                let s = c.colStyleFun()
                return isobj(s) ? s : null
            }
            catch (err) {
                vo.logErrOnce('[w-smptable-vue] opt.kpColStyle function threw, the style is ignored', err, { colKey: c.key })
                return null
            }
        },

        getCellStyle: function(c) {
            let vo = this
            let style = { 'text-align': c.cellAlign }
            let s = vo.getColStyle(c)
            if (s !== null) {
                style = merge(style, s)
            }
            return style
        },

        hitCell: function(target) {
            //由事件目標找出tbody內之儲存格, 回傳{ ri, ci }或null
            let vo = this
            if (!target || !isfun(target.closest)) {
                return null
            }
            let td = target.closest('td[data-ci]')
            if (!td || !vo.$refs.scroller.contains(td)) {
                return null
            }
            let tr = td.parentNode
            if (!tr || !tr.hasAttribute('data-ri')) {
                return null
            }
            let ri = parseInt(tr.getAttribute('data-ri'), 10)
            let ci = parseInt(td.getAttribute('data-ci'), 10)
            let row = vo.$_st.view[ri]
            let cfg = vo.$_st.cfg
            if (!cfg || isundefined(row) || !(ci >= 0 && ci < cfg.keys.length)) {
                return null
            }
            return { ri, ci, key: cfg.keys[ci], row }
        },

        onClick: function(ev) {
            let vo = this
            let h = vo.hitCell(ev.target)
            if (!h) {
                return
            }
            let cfg = vo.$_st.cfg
            vo.callFun('cellClick', cfg.cellClick, [h.key, h.row])
            vo.callFun('rowClick', cfg.rowClick, [h.key, h.row])
        },

        onDbClick: function(ev) {
            let vo = this
            let h = vo.hitCell(ev.target)
            if (!h) {
                return
            }
            let cfg = vo.$_st.cfg
            vo.callFun('cellDbClick', cfg.cellDbClick, [h.key, h.row])
            vo.callFun('rowDbClick', cfg.rowDbClick, [h.key, h.row])
        },

        onMouseOver: function(ev) {
            let vo = this
            let h = vo.hitCell(ev.target)
            if (!h) {
                vo.leaveTable()
                return
            }
            vo.enterHover('cell', `${h.ri}:${h.ci}`, h)
            vo.enterHover('row', h.ri, h) //滑鼠最初移入之欄位作為key
        },

        enterHover: function(kind, id, h) {
            //滑鼠移入儲存格(kind為'cell')或列(kind為'row'), 要觸發enter前先觸發前一個之leave; 停留於同一個時不觸發
            let vo = this
            let st = vo.$_st
            if (st.hover[kind] && st.hover[kind].id === id) {
                return
            }
            vo.leaveHover(kind)
            if (!st.mounted) { //已於離開事件之回呼內銷毀
                return
            }
            let data = cloneDeep(h.row)
            st.hover[kind] = { id, field: h.key, data, leave: st.cfg[`${kind}MouseLeave`] }
            vo.callFun(`${kind}MouseEnter`, st.cfg[`${kind}MouseEnter`], [h.key, cloneDeep(data)])
        },

        leaveHover: function(kind) {
            //送出離開事件: 由移入當時之設定之回呼接收, 帶移入當時之列; 先清空停留狀態, 使回呼內引起之重建不重複送出
            let vo = this
            let hv = vo.$_st.hover[kind]
            if (!hv) {
                return
            }
            vo.$_st.hover[kind] = null
            vo.callFun(`${kind}MouseLeave`, hv.leave, [hv.field, hv.data])
        },

        leaveTable: function() {
            let vo = this
            vo.leaveHover('cell')
            vo.leaveHover('row')
        },

        getNowData: function() {
            //同w-aggrid-vue之getNowData: 經filterall過濾後之原順序(不受排序影響), 依keys(含隱藏欄)提取之深拷貝
            //各列以w-component-vue之pickRowsByKeys提取: 鍵名為'__proto__'時亦為自有鍵(值保留, 列之原型為Object.prototype)
            let vo = this
            let st = vo.$_st
            if (!st.cfg) {
                return []
            }
            return pickRowsByKeys(cloneDeep(st.filtered), st.cfg.keys)
        },

        getDisplayData: function() {
            //同w-aggrid-vue之getDisplayData: 畫面上之順序(過濾與排序後), 依顯示中之欄位提取之深拷貝(同getNowData以pickRowsByKeys提取)
            let vo = this
            let st = vo.$_st
            if (!st.cfg) {
                return []
            }
            return pickRowsByKeys(cloneDeep(st.view), vo.getDisplayDataKeys())
        },

        getDisplayDataKeys: function() {
            //同w-aggrid-vue之getDisplayDataKeys: 顯示中之欄位keys(不含隱藏欄), 依畫面欄序
            let vo = this
            let st = vo.$_st
            if (!st.cfg) {
                return []
            }
            return st.cols.map((c) => c.key)
        },

    },
}
</script>

<style>
.CompCssWSmptableVue {
    --wst-bg: #fff;
    --wst-head-bg: #fff;
    --wst-text: #222b35;
    --wst-muted: #56616c;
    --wst-border: #e0e4e9;
    --wst-rule: #edf0f3;
    --wst-control: #c8cfd6;
    --wst-hover-bg: #f8f9fb;
    --wst-focus: #56616c;
    position: relative;
}
.CompCssWSmptableVue .wst-scroller {
    position: relative;
    overflow: auto;
    box-sizing: border-box;
    background: var(--wst-bg);
}
.CompCssWSmptableVue .wst-table {
    border-collapse: separate; /* sticky表頭須用separate才保留下框線 */
    border-spacing: 0;
    table-layout: fixed;
    font-size: 13px;
    color: var(--wst-text);
}
.CompCssWSmptableVue .wst-table th {
    position: sticky;
    top: 0;
    z-index: 1;
    background: var(--wst-head-bg);
    font-weight: 600;
    font-size: 12px;
    color: var(--wst-muted);
    padding: 8px 10px;
    border-bottom: 1px solid var(--wst-border);
    white-space: nowrap;
    overflow: hidden;
    box-sizing: border-box;
}
.CompCssWSmptableVue .wst-hbtn {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    max-width: 100%;
    margin: 0;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    vertical-align: middle;
    cursor: pointer;
    transition: color .15s cubic-bezier(.2, .7, .3, 1);
}
.CompCssWSmptableVue .wst-hbtn-static {
    cursor: default;
}
.CompCssWSmptableVue .wst-hbtn:focus-visible {
    outline: 2px solid var(--wst-focus);
    outline-offset: 2px;
    border-radius: 2px;
}
.CompCssWSmptableVue .wst-htext {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.CompCssWSmptableVue .wst-sa {
    display: inline-flex;
    flex: 0 0 auto;
    color: var(--wst-control);
    transition: color .15s cubic-bezier(.2, .7, .3, 1);
}
.CompCssWSmptableVue .wst-hbtn.on {
    color: var(--wst-text);
}
.CompCssWSmptableVue .wst-hbtn.on .wst-sa {
    color: var(--wst-text);
}
@media (hover: hover) {
    .CompCssWSmptableVue .wst-hbtn:not(.on):not(.wst-hbtn-static):hover {
        color: var(--wst-text);
    }
    .CompCssWSmptableVue .wst-hbtn:not(.on):not(.wst-hbtn-static):hover .wst-sa {
        color: var(--wst-muted);
    }
}
.CompCssWSmptableVue .wst-table td {
    padding: 0 10px;
    border-bottom: 1px solid var(--wst-rule);
    white-space: nowrap;
    overflow: hidden;
    font-variant-numeric: tabular-nums;
    box-sizing: border-box;
}
.CompCssWSmptableVue .wst-cell {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.CompCssWSmptableVue .wst-row:hover > td {
    background: var(--wst-hover-bg);
}
.CompCssWSmptableVue .wst-table tr.wst-sp > td {
    padding: 0;
    border: 0;
    background: transparent;
}
.CompCssWSmptableVue .wst-empty {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--wst-muted);
    font-size: 13px;
    pointer-events: none;
}
.CompCssWSmptableVue .wst-measure {
    position: absolute;
    left: -99999px;
    top: 0;
    visibility: hidden;
    pointer-events: none;
    white-space: nowrap;
}
/* 求祖先transform縮放比之參考元素: 版面寬固定(以offsetWidth讀取, 其值取整數, 故寬度須為整數px), 版面高0(其矩形高不為0即祖先含旋轉, 不校正) */
.CompCssWSmptableVue .wst-measure-ref {
    position: absolute;
    left: 0;
    top: 0;
    width: 1000px;
    height: 0;
}
</style>

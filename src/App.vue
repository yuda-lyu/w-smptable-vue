<template>
    <div>

        <div style="background:#f5f5f5; border-bottom:1px solid #ddd; padding:8px 12px; display:flex; flex-wrap:wrap; gap:4px;">
            <button
                :key="'m' + k"
                type="button"
                :class="['app-menu', cmpPick === m ? 'on' : '']"
                @click="pick(m)"
                v-for="(m, k) in menus"
            >{{ m }}</button>
        </div>

        <div class="bkh">

            <AppSimpleData v-if="cmpPick==='simpleData'"></AppSimpleData>

            <AppLargeData v-if="cmpPick==='largeData'"></AppLargeData>

            <AppRowHeight v-if="cmpPick==='rowHeight'"></AppRowHeight>

            <AppSort v-if="cmpPick==='sort'"></AppSort>

            <AppFilterAll v-if="cmpPick==='filterAll'"></AppFilterAll>

            <AppKpCellFormat v-if="cmpPick==='kpCellFormat'"></AppKpCellFormat>

            <AppSlotCellRender v-if="cmpPick==='slotCellRender'"></AppSlotCellRender>

            <AppSlotHeadRender v-if="cmpPick==='slotHeadRender'"></AppSlotHeadRender>

            <AppCellClick v-if="cmpPick==='cellClick'"></AppCellClick>

            <AppLocaleText v-if="cmpPick==='localeText'"></AppLocaleText>

            <AppGetDisplayData v-if="cmpPick==='getDisplayData'"></AppGetDisplayData>

        </div>

    </div>
</template>

<script>
import AppSimpleData from './AppSimpleData.vue'
import AppLargeData from './AppLargeData.vue'
import AppRowHeight from './AppRowHeight.vue'
import AppSort from './AppSort.vue'
import AppFilterAll from './AppFilterAll.vue'
import AppKpCellFormat from './AppKpCellFormat.vue'
import AppSlotCellRender from './AppSlotCellRender.vue'
import AppSlotHeadRender from './AppSlotHeadRender.vue'
import AppCellClick from './AppCellClick.vue'
import AppLocaleText from './AppLocaleText.vue'
import AppGetDisplayData from './AppGetDisplayData.vue'

export default {
    components: {
        AppSimpleData,
        AppLargeData,
        AppRowHeight,
        AppSort,
        AppFilterAll,
        AppKpCellFormat,
        AppSlotCellRender,
        AppSlotHeadRender,
        AppCellClick,
        AppLocaleText,
        AppGetDisplayData,
    },
    data: function() {
        return {
            menus: [
                'simpleData',
                'largeData',
                'rowHeight',
                'sort',
                'filterAll',
                'kpCellFormat',
                'slotCellRender',
                'slotHeadRender',
                'cellClick',
                'localeText',
                'getDisplayData',
            ],
            cmpPick: 'simpleData',
        }
    },
    methods: {

        pick: function(m) {
            let vo = this
            vo.cmpPick = m
        },

    },
}
</script>

<style>
.app-menu {
    padding: 6px 12px;
    border: 0;
    border-radius: 4px;
    background: transparent;
    color: #333;
    font: inherit;
    cursor: pointer;
}
.app-menu:hover {
    background: #eee;
}
.app-menu.on {
    background: #e0e0e0;
}
.item-link {
    display: inline-block;
    margin: 10px 10px 0px 0px;
    padding: 5px 10px;
    font-size: 0.8rem;
    color: #fff;
    background-color: #443a65;
    cursor: pointer;
    text-decoration: none;
}
.bkh { /* 寬 */
    padding:20px;
}
@media screen and (max-width:800px){ /* 中 */
    .bkh {
        padding:10px;
    }
}
@media screen and (max-width:400px){ /* 窄 */
    .bkh {
        padding:5px;
    }
}
.bkp { /* 寬 */
    padding:0px 20px;
}
@media screen and (max-width:800px){ /* 中 */
    .bkp {
        padding:0px 10px;
    }
}
@media screen and (max-width:400px){ /* 窄 */
    .bkp {
        padding:0px 5px;
    }
}
</style>

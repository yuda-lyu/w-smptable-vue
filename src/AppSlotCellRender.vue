<template>
    <div>

        <div class="bkh">
            <div style="font-size:1.5rem;">slotCellRender</div>
            <a href="//yuda-lyu.github.io/w-smptable-vue/examples/ex-slotCellRender.html" target="_blank" class="item-link">example</a>
            <a href="//github.com/yuda-lyu/w-smptable-vue/blob/master/docs/examples/ex-slotCellRender.html" target="_blank" class="item-link">code</a>
        </div>

        <div class="bkp">

            <div style="padding-bottom:40px;">

                <WSmptableVue
                    style="width:620px;"
                    :opt="opt"
                >
                    <template v-slot:cell-render="props">
                        <span
                            :style="`padding:2px 8px; border-radius:10px; color:#fff; background:${props.value >= 60000 ? '#c0392b' : '#2e7d32'};`"
                            v-if="props.key === 'price'"
                        >{{ props.valueFormatted }}</span>
                        <span v-else>{{ props.value }}</span>
                    </template>
                </WSmptableVue>

            </div>

        </div>

    </div>
</template>

<script>
import WSmptableVue from './components/WSmptableVue.vue'

export default {
    components: {
        WSmptableVue,
    },
    data: function() {
        return {
            'opt': {
                keys: ['make', 'model', 'price'],
                kpHeadWidth: {
                    'price': 140,
                },
                kpCellFormat: {
                    'price': function(v) {
                        return '$ ' + window.wsemi.cfinancial(v)
                    },
                },
                rows: [
                    { make: 'Toyota', model: 'Celica', price: 35000 },
                    { make: 'Ford', model: 'Mondeo', price: 32000 },
                    { make: 'Porsche', model: 'Boxter', price: 72000 },
                    { make: 'BMW', model: 'M50', price: 60000 },
                    { make: 'Aston Martin', model: 'DBX', price: 190000 },
                ],
            },
        }
    },
}
</script>

<style>
</style>

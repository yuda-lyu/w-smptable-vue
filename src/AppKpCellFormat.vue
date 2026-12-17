<template>
    <div>

        <div class="bkh">
            <div style="font-size:1.5rem;">kpCellFormat</div>
            <a href="//yuda-lyu.github.io/w-smptable-vue/examples/ex-kpCellFormat.html" target="_blank" class="item-link">example</a>
            <a href="//github.com/yuda-lyu/w-smptable-vue/blob/master/docs/examples/ex-kpCellFormat.html" target="_blank" class="item-link">code</a>
        </div>

        <div class="bkp">

            <div style="padding-bottom:40px;">

                <WSmptableVue
                    style="width:620px;"
                    :opt="opt"
                ></WSmptableVue>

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
                kpCellAlignH: {
                    'price': 'right',
                },
                kpCellFormat: {
                    'price': function(v) {
                        return window.wsemi.cfinancial(v) + ' USD'
                    },
                },
                rows: [
                    { make: 'Toyota', model: 'Celica', price: 35000 },
                    { make: 'Ford', model: 'Mondeo', price: 32000 },
                    { make: 'Porsche', model: 'Boxter', price: 72000 },
                    { make: 'Aston Martin', model: 'DBX', price: 190000 },
                ],
            },
        }
    },
}
</script>

<style>
</style>

<template>
    <div>

        <div class="bkh">
            <div style="font-size:1.5rem;">sort</div>
            <a href="//yuda-lyu.github.io/w-smptable-vue/examples/ex-sort.html" target="_blank" class="item-link">example</a>
            <a href="//github.com/yuda-lyu/w-smptable-vue/blob/master/docs/examples/ex-sort.html" target="_blank" class="item-link">code</a>
        </div>

        <div class="bkp">

            <div style="padding-bottom:10px;">sortInit: price desc; price cycles desc, asc; model uses 'auto'; make is not sortable</div>

            <div style="padding-bottom:40px;">

                <WSmptableVue
                    style="width:620px;"
                    :opt="opt"
                ></WSmptableVue>

                <pre style="font-size:10pt;">{{ msg }}</pre>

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
        let vo = this
        return {
            'msg': '',
            'opt': {
                keys: ['make', 'model', 'price'],
                kpHeadSort: {
                    'make': false,
                },
                kpHeadSortMethod: {
                    'model': 'auto',
                },
                kpHeadSortingOrder: {
                    'price': ['desc', 'asc'],
                },
                sortInit: { key: 'price', order: 'desc' },
                sortChange: function(s) {
                    vo.msg = 'sortChange: ' + JSON.stringify(s)
                },
                rows: [
                    { make: 'Toyota', model: 'A10', price: 35000 },
                    { make: 'Ford', model: 'A9', price: 32000 },
                    { make: 'Porsche', model: 'A100', price: 72000 },
                    { make: 'BMW', model: 'A2', price: 60000 },
                    { make: 'Aston Martin', model: 'A1', price: null },
                ],
            },
        }
    },
}
</script>

<style>
</style>

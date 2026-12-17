<template>
    <div>

        <div class="bkh">
            <div style="font-size:1.5rem;">cellClick</div>
            <a href="//yuda-lyu.github.io/w-smptable-vue/examples/ex-cellClick.html" target="_blank" class="item-link">example</a>
            <a href="//github.com/yuda-lyu/w-smptable-vue/blob/master/docs/examples/ex-cellClick.html" target="_blank" class="item-link">code</a>
        </div>

        <div class="bkp">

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
                cellClick: function(key, row) {
                    vo.msg = 'cellClick: ' + key + ', ' + JSON.stringify(row)
                },
                rowDbClick: function(key, row) {
                    vo.msg = 'rowDbClick: ' + key + ', ' + JSON.stringify(row)
                },
                rows: [
                    { make: 'Toyota', model: 'Celica', price: 35000 },
                    { make: 'Ford', model: 'Mondeo', price: 32000 },
                    { make: 'Porsche', model: 'Boxter', price: 72000 },
                ],
            },
        }
    },
}
</script>

<style>
</style>

<template>
    <div>

        <div class="bkh">
            <div style="font-size:1.5rem;">getDisplayData</div>
            <a href="//yuda-lyu.github.io/w-smptable-vue/examples/ex-getDisplayData.html" target="_blank" class="item-link">example</a>
            <a href="//github.com/yuda-lyu/w-smptable-vue/blob/master/docs/examples/ex-getDisplayData.html" target="_blank" class="item-link">code</a>
        </div>

        <div class="bkp">

            <div style="padding-bottom:10px;">
                <button @click="showNow">getNowData</button>
                <button @click="showDisplay">getDisplayData</button>
            </div>

            <div style="padding-bottom:40px;">

                <WSmptableVue
                    ref="rftable"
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
        return {
            'msg': '',
            'opt': {
                keys: ['make', 'model', 'price'],
                kpHeadHide: {
                    'model': true,
                },
                rows: [
                    { make: 'Toyota', model: 'Celica', price: 35000 },
                    { make: 'Ford', model: 'Mondeo', price: 32000 },
                    { make: 'Porsche', model: 'Boxter', price: 72000 },
                ],
            },
        }
    },
    methods: {

        showNow: function() {
            let vo = this
            vo.msg = 'getNowData: ' + JSON.stringify(vo.$refs.rftable.getNowData())
        },

        showDisplay: function() {
            let vo = this
            vo.msg = 'getDisplayData: ' + JSON.stringify(vo.$refs.rftable.getDisplayData()) + '\ngetDisplayDataKeys: ' + JSON.stringify(vo.$refs.rftable.getDisplayDataKeys())
        },

    },
}
</script>

<style>
</style>

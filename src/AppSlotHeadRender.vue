<template>
    <div>

        <div class="bkh">
            <div style="font-size:1.5rem;">slotHeadRender</div>
            <a href="//yuda-lyu.github.io/w-smptable-vue/examples/ex-slotHeadRender.html" target="_blank" class="item-link">example</a>
            <a href="//github.com/yuda-lyu/w-smptable-vue/blob/master/docs/examples/ex-slotHeadRender.html" target="_blank" class="item-link">code</a>
        </div>

        <div class="bkp">

            <div style="padding-bottom:40px;">

                <WSmptableVue
                    style="width:620px;"
                    :opt="opt"
                >
                    <template v-slot:head-render="props">
                        <span style="color:#1565c0;">{{ props.value }}</span>
                        <span style="color:#999; font-weight:normal;">({{ props.key }})</span>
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
                kpHead: {
                    'make': '廠牌',
                    'model': '型號',
                    'price': '價格',
                },
                kpHeadWidth: {
                    'make': 160,
                    'model': 160,
                    'price': 160,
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

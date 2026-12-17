<template>
    <div>

        <div class="bkh">
            <div style="font-size:1.5rem;">filterAll</div>
            <a href="//yuda-lyu.github.io/w-smptable-vue/examples/ex-filterAll.html" target="_blank" class="item-link">example</a>
            <a href="//github.com/yuda-lyu/w-smptable-vue/blob/master/docs/examples/ex-filterAll.html" target="_blank" class="item-link">code</a>
        </div>

        <div class="bkp">

            <div style="padding-bottom:10px;">
                <input
                    style="padding:4px 8px; border:1px solid #ccc; border-radius:4px;"
                    placeholder="keyword, e.g. Ford"
                    v-model="filterall"
                >
            </div>

            <div style="padding-bottom:40px;">

                <WSmptableVue
                    style="width:620px;"
                    :opt="opt"
                    :filterall="filterall"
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
            'filterall': '',
            'opt': {
                keys: ['make', 'model', 'price'],
                language: 'zh-tw',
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

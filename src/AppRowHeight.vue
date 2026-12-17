<template>
    <div>

        <div class="bkh">
            <div style="font-size:1.5rem;">rowHeight</div>
            <a href="//yuda-lyu.github.io/w-smptable-vue/examples/ex-rowHeight.html" target="_blank" class="item-link">example</a>
            <a href="//github.com/yuda-lyu/w-smptable-vue/blob/master/docs/examples/ex-rowHeight.html" target="_blank" class="item-link">code</a>
        </div>

        <div class="bkp">

            <div style="padding-bottom:40px;">

                <WSmptableVue
                    style="width:620px;"
                    :opt="opt"
                    :height="300"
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
        let rows = []
        for (let i = 0; i < 1000; i++) {
            rows.push({
                id: i,
                value: (i * 37) % 101,
            })
        }
        return {
            'opt': {
                keys: ['id', 'value'],
                rowHeight: 24,
                rowBuffer: 5,
                rows,
            },
        }
    },
}
</script>

<style>
</style>

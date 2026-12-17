<template>
    <div>

        <div class="bkh">
            <div style="font-size:1.5rem;">largeData</div>
            <a href="//yuda-lyu.github.io/w-smptable-vue/examples/ex-largeData.html" target="_blank" class="item-link">example</a>
            <a href="//github.com/yuda-lyu/w-smptable-vue/blob/master/docs/examples/ex-largeData.html" target="_blank" class="item-link">code</a>
        </div>

        <div class="bkp">

            <div style="padding-bottom:10px;">100,000 rows, only the rows within the visible range are rendered</div>

            <div style="padding-bottom:40px;">

                <WSmptableVue
                    style="width:620px;"
                    :opt="opt"
                    :height="400"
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
        for (let i = 0; i < 100000; i++) {
            rows.push({
                id: i,
                ip: '10.' + ((i >> 16) & 255) + '.' + ((i >> 8) & 255) + '.' + (i & 255),
                count: (i * 7919) % 1000,
                name: 'user-' + i,
            })
        }
        return {
            'opt': {
                keys: ['id', 'ip', 'count', 'name'],
                kpHead: {
                    'id': 'id',
                    'ip': 'IP',
                    'count': 'count',
                    'name': 'name',
                },
                rows: Object.freeze(rows),
            },
        }
    },
}
</script>

<style>
</style>

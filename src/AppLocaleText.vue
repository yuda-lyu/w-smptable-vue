<template>
    <div>

        <div class="bkh">
            <div style="font-size:1.5rem;">localeText</div>
            <a href="//yuda-lyu.github.io/w-smptable-vue/examples/ex-localeText.html" target="_blank" class="item-link">example</a>
            <a href="//github.com/yuda-lyu/w-smptable-vue/blob/master/docs/examples/ex-localeText.html" target="_blank" class="item-link">code</a>
        </div>

        <div class="bkp">

            <div style="padding-bottom:10px;">
                <input
                    style="padding:4px 8px; border:1px solid #ccc; border-radius:4px;"
                    placeholder="type xyz to filter out all rows"
                    v-model="filterall"
                >
            </div>

            <div style="display:flex; padding-bottom:40px;">

                <div style="padding-right:20px;">
                    <div>empty rows</div>
                    <WSmptableVue
                        style="width:300px;"
                        :opt="optEmpty"
                        :height="160"
                    ></WSmptableVue>
                </div>

                <div>
                    <div>filtered to empty</div>
                    <WSmptableVue
                        style="width:300px;"
                        :opt="opt"
                        :height="160"
                        :filterall="filterall"
                    ></WSmptableVue>
                </div>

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
            'optEmpty': {
                keys: ['make', 'model'],
                language: 'zh-tw',
                rows: [],
            },
            'opt': {
                keys: ['make', 'model'],
                language: 'zh-tw',
                localeText: {
                    noRowsToShowFiltered: '查無符合之資料',
                },
                rows: [
                    { make: 'Toyota', model: 'Celica' },
                    { make: 'Ford', model: 'Mondeo' },
                ],
            },
        }
    },
}
</script>

<style>
</style>

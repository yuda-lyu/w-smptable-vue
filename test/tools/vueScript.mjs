//於 node 執行 WSmptableVue.vue 之 <script>, 供單元測試取得元件選項物件(methods、watch 等), 不起瀏覽器、不需打包
//匯入照原始碼之 import 列載入(預設匯入與具名匯入), 不另列清單以免與原始碼不同步
import fs from 'fs'
import path from 'path'
import { fileURLToPath, pathToFileURL } from 'url'


let fp = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'components', 'WSmptableVue.vue')


//loadComponent, 執行元件碼, 回傳元件選項物件
export async function loadComponent() {
    let vue = fs.readFileSync(fp, 'utf8').replace(/\r\n/g, '\n')
    let script = vue.slice(vue.indexOf('<script>') + '<script>'.length, vue.lastIndexOf('</script>'))

    //deps, 各匯入名之值
    let deps = {}
    let re = /^import (?:(\w+)|\{ ([^}]+) \}) from '([^']+)'$/gm
    let ms = [...script.matchAll(re)]
    let nImport = script.split('\nimport ').length - 1
    if (ms.length !== nImport) {
        throw new Error(`元件碼有未能辨識之 import 列: ${ms.length} / ${nImport}`)
    }
    for (let [, name, names, id] of ms) {
        let md = await import(id.startsWith('.') ? pathToFileURL(path.resolve(path.dirname(fp), id)).href : id)
        if (name) {
            deps[name] = md.default
            continue
        }
        for (let k of names.split(',').map((v) => v.trim())) {
            deps[k] = md[k]
        }
    }

    //code
    let n = script.split('\nexport default {').length - 1
    if (n !== 1) {
        throw new Error(`元件碼之 export default 須恰為 1 處: ${n}`)
    }
    let code = script.replace(re, '').replace('\nexport default {', '\nlet component = {')
    let ks = Object.keys(deps)
    return new Function(...ks, `${code}\nreturn component`)(...ks.map((k) => deps[k])) // eslint-disable-line no-new-func
}

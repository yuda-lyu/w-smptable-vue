//e2e 所載入之 w-smptable-vue.umd.js 取自何處
//- 預設自現行 src 打包(設定同 toolg/gDistRollupComps.mjs, 惟不壓縮、不產 sourcemap), 讀入記憶體後即刪除中介檔: 不依賴 dist/ 已重建(npm test 不含建置, 改 src 後之 dist/ 為舊), 也不改動 dist/
//- 環境變數 E2E_DIST_DIR(現成之夾, 含 w-smptable-vue.umd.js; 相對路徑以工作目錄解析)有給時改用該檔且不打包: 供以修前版驗紅燈、以正式之 dist/ 驗全部 e2e
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import rollupFiles from 'w-package-tools/src/rollupFiles.mjs'


let projRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
let FN = 'w-smptable-vue.umd.js'


//buildUmd, 自 src 打包至 test/_tmp/umd-<pid>/ 並回傳其內容; 該夾於回傳前刪除
async function buildUmd() {
    let root = path.join(projRoot, 'test', '_tmp')
    let fdTar = path.join(root, `umd-${process.pid}`)
    fs.mkdirSync(fdTar, { recursive: true })
    try {
        await rollupFiles({
            fns: 'WSmptableVue.vue',
            fdSrc: path.join(projRoot, 'src', 'components'),
            fdTar,
            format: 'umd',
            nameDistType: 'kebabCase',
            globals: {
                'vue': 'Vue',
            },
            external: [
                'vue',
            ],
            bMinify: false,
            bSourcemap: false,
            bLog: false,
        })
        return fs.readFileSync(path.join(fdTar, FN), 'utf8')
    }
    finally {
        fs.rmSync(fdTar, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 })
        //test/_tmp 已空時一併移除; 並行之另一檔可能正要建立, 失敗即略過
        try {
            fs.rmdirSync(root)
        }
        catch (err) {}
    }
}


let pm = null


//getUmd, 取得受測之 umd 檔內容, 同一行程只打包一次
export function getUmd() {
    if (pm === null) {
        let fd = process.env.E2E_DIST_DIR
        pm = fd ? fs.promises.readFile(path.join(path.resolve(fd), FN), 'utf8') : buildUmd()
    }
    return pm
}

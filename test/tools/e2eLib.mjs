//w-package-tools-e2e 之單一橋接: 測試檔與 e2e-setup.mjs 一律經此引用共用實作, 升版只改 package.json 之版號
export { default as launchBrowser, LAUNCH_HOOK_TIMEOUT_MS } from 'w-package-tools-e2e/src/launchBrowser.mjs'
export { default as openCasePage } from 'w-package-tools-e2e/src/openCasePage.mjs'
export { default as waitUntilExist } from 'w-package-tools-e2e/src/waitUntilExist.mjs'
export { default as pollUntil } from 'w-package-tools-e2e/src/pollUntil.mjs'

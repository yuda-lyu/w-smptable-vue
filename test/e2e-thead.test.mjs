//e2e: 表頭固定(sticky)與下框線
//spec: README〈特點〉: 表頭於捲動時固定於頂端且有下框線(#e0e4e9); 表頭不透明, 捲動之列不透出
import assert from 'assert'
import { PNG } from 'pngjs'
import { LAUNCH_HOOK_TIMEOUT_MS } from './tools/e2eLib.mjs'
import { pageUrl, openPage, ensureBrowser, assertNoErrors, wheelTo, parkMouse } from './tools/e2e-setup.mjs'


let DSF = 2 //deviceScaleFactor, 1px 框線佔 2 列裝置像素


async function headGeom(page) {
    return page.evaluate(() => {
        let sc = document.querySelector('#t .wst-scroller')
        let rc = sc.getBoundingClientRect()
        let ths = Array.from(sc.querySelectorAll('thead th')).map((th) => {
            let b = th.getBoundingClientRect()
            return { left: b.left - rc.left, top: b.top - rc.top, width: b.width, height: b.height }
        })
        return { x: rc.left, y: rc.top, w: sc.clientWidth, ths }
    })
}


//shotHead, 截取表頭帶(含下框線)之裝置像素
async function shotHead(page, g) {
    let h = g.ths[0].height
    let buf = await page.screenshot({ clip: { x: g.x, y: g.y, width: g.w, height: h } })
    return PNG.sync.read(buf)
}


function px(png, x, y) {
    let i = (png.width * y + x) * 4
    return [png.data[i], png.data[i + 1], png.data[i + 2]]
}


describe('e2e-thead', function() {

    before(async function() {
        this.timeout(LAUNCH_HOOK_TIMEOUT_MS)
        await ensureBrowser()
    })

    it('ET1 捲動後表頭仍在頂端, 表頭帶之像素與捲動前相同(不透出列), 下框線為 #e0e4e9', async function() {
        let ctx = await openPage(pageUrl('table.html', '?n=5000'), { deviceScaleFactor: DSF })
        try {
            let page = ctx.page
            await parkMouse(page)
            let g0 = await headGeom(page)
            let p0 = await shotHead(page, g0)
            //下框線: 表頭帶最下 1 CSS px(裝置像素 2 列), 於各欄中央與欄之左右內距處取樣
            let yBorder = p0.height - 1
            let border = []
            for (let th of g0.ths) {
                for (let fx of [0.1, 0.5, 0.9]) {
                    let x = Math.floor((th.left + th.width * fx) * DSF)
                    border.push(px(p0, x, yBorder))
                    border.push(px(p0, x, yBorder - 1))
                }
            }
            for (let c of border) {
                assert.ok(Math.abs(c[0] - 224) <= 10 && Math.abs(c[1] - 228) <= 10 && Math.abs(c[2] - 233) <= 10, `下框線色 ${c}`)
            }
            //框線之上 1 CSS px 為表頭底色(白), 不是框線(框線只有 1px)
            let above = px(p0, Math.floor((g0.ths[0].left + 3) * DSF), yBorder - 3)
            assert.deepStrictEqual(above, [255, 255, 255])
            for (let target of [400, 85000]) {
                await wheelTo(page, target)
                await parkMouse(page)
                let g1 = await headGeom(page)
                assert.deepStrictEqual(g1.ths.map((t) => t.top), g0.ths.map(() => 0), `scrollTop ${target}: 表頭在頂端`)
                let p1 = await shotHead(page, g1)
                assert.strictEqual(p1.width, p0.width)
                assert.strictEqual(p1.height, p0.height)
                let diff = 0
                for (let i = 0; i < p0.data.length; i++) {
                    if (p0.data[i] !== p1.data[i]) {
                        diff++
                    }
                }
                assert.strictEqual(diff, 0, `scrollTop ${target}: 表頭帶像素與捲動前相同`)
            }
            assertNoErrors(ctx)
        }
        finally {
            await ctx.close()
        }
    })

})

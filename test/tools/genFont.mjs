//genFont, 產生測試用之最小 TrueType 字型: U+0020 至 U+007E 各字之字寬皆為 advance/1000 em(字形為方塊)
//字寬已知, 載入後之欄寬可由字數獨立算出; 內容由程式產生, 不另存二進位檔也不連網


function tableOf(size, put) {
    let b = Buffer.alloc(size)
    put(b)
    return b
}


//words, 依序寫入 16 位元整數(負數以補數)
function words(vs) {
    let b = Buffer.alloc(vs.length * 2)
    vs.forEach((v, i) => b.writeUInt16BE(v & 0xffff, i * 2))
    return b
}


function checksum(b) {
    let s = 0
    for (let i = 0; i < b.length; i += 4) {
        let v = 0
        for (let j = 0; j < 4; j++) {
            v = v * 256 + (i + j < b.length ? b[i + j] : 0)
        }
        s = (s + v) % 4294967296
    }
    return s
}


/**
 * @param {Number} [advance=2000] 各字之字寬(1000 為 1em)
 * @param {Number} [ascent=800] 基線以上之高度(基線以下固定為 200, 1000 為 1em); 行高為兩者之和
 * @returns {Buffer} ttf 檔內容
 */
export default function genFont(advance = 2000, ascent = 800) {
    let first = 0x20
    let last = 0x7e
    let n = last - first + 1

    let head = tableOf(54, (b) => {
        b.writeUInt32BE(0x00010000, 0)
        b.writeUInt32BE(0x00010000, 4)
        b.writeUInt32BE(0x5f0f3cf5, 12)
        b.writeUInt16BE(0x0003, 16)
        b.writeUInt16BE(1000, 18) //unitsPerEm
        b.writeInt16BE(100, 36)
        b.writeInt16BE(0, 38)
        b.writeInt16BE(900, 40)
        b.writeInt16BE(700, 42)
        b.writeUInt16BE(8, 46)
        b.writeInt16BE(2, 48)
    })
    let hhea = tableOf(36, (b) => {
        b.writeUInt32BE(0x00010000, 0)
        b.writeInt16BE(ascent, 4)
        b.writeInt16BE(-200, 6)
        b.writeUInt16BE(advance, 10)
        b.writeInt16BE(1, 18)
        b.writeUInt16BE(2, 34) //numberOfHMetrics
    })
    let maxp = Buffer.concat([Buffer.from([0, 1, 0, 0]), words([2, 4, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0])])
    let hmtx = words([advance, 0, advance, 100])
    let glyf = Buffer.concat([
        words([1, 100, 0, 900, 700, 3, 0]),
        Buffer.from([1, 1, 1, 1]),
        words([100, 0, 800, 0]),
        words([0, 700, 0, -700]),
        Buffer.alloc(2),
    ])
    let loca = words([0, 0, glyf.length / 2])
    let sub = Buffer.concat([
        words([4, 16 + 2 * 8 + n * 2, 0, 4, 4, 1, 0]),
        words([last, 0xffff]),
        words([0]),
        words([first, 0xffff]),
        words([0, 1]),
        words([4, 0]),
        words(new Array(n).fill(1)),
    ])
    let cmap = Buffer.concat([words([0, 1, 3, 1, 0, 12]), sub])
    let strs = [[1, 'wst-test'], [2, 'Regular'], [4, 'wst-test'], [6, 'wst-test']].map(([id, s]) => [id, Buffer.from(s, 'utf16le').swap16()])
    let off = 0
    let recs = strs.map(([id, b]) => {
        let r = [3, 1, 0x409, id, b.length, off]
        off += b.length
        return words(r)
    })
    let name = Buffer.concat([words([0, strs.length, 6 + 12 * strs.length]), ...recs, ...strs.map((v) => v[1])])
    let post = tableOf(32, (b) => b.writeUInt32BE(0x00030000, 0))
    let os2 = tableOf(96, (b) => {
        b.writeUInt16BE(4, 0)
        b.writeInt16BE(advance, 2)
        b.writeUInt16BE(400, 4)
        b.writeUInt16BE(5, 6)
        b.write('WSTT', 58, 'latin1')
        b.writeUInt16BE(0x0040, 62) //fsSelection: REGULAR
        b.writeUInt16BE(first, 64)
        b.writeUInt16BE(last, 66)
        b.writeInt16BE(ascent, 68)
        b.writeInt16BE(-200, 70)
        b.writeUInt16BE(ascent, 74)
        b.writeUInt16BE(200, 76)
        b.writeUInt32BE(1, 78)
        b.writeInt16BE(500, 86)
        b.writeInt16BE(700, 88)
        b.writeUInt16BE(first, 92)
    })

    let tables = Object.entries({ 'OS/2': os2, cmap, glyf, head, hhea, hmtx, loca, maxp, name, post })
    let dir = Buffer.concat([Buffer.from([0, 1, 0, 0]), words([tables.length, 128, 3, tables.length * 16 - 128])])
    let pos = 12 + tables.length * 16
    let entries = []
    let bodies = []
    for (let [tag, b] of tables) {
        let e = Buffer.alloc(16)
        e.write(tag, 0, 'latin1')
        e.writeUInt32BE(checksum(b), 4)
        e.writeUInt32BE(pos, 8)
        e.writeUInt32BE(b.length, 12)
        entries.push(e)
        let pad = Buffer.alloc((4 - b.length % 4) % 4)
        bodies.push(b, pad)
        pos += b.length + pad.length
    }
    return Buffer.concat([dir, ...entries, ...bodies])
}

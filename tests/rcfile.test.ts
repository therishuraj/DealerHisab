import { strToU8, zipSync } from "fflate"
import { describe, expect, it } from "vitest"
import { pendingFromHistoryAndList } from "@/lib/logic"
import { readRcFile, readRcRows, RcFileError } from "@/lib/rcfile"
import type { MasterRow, TxRow } from "@/lib/types"

// Made-up numbers only.
const rc = (n: number) => `1019${String(n).padStart(8, "0")}`
const csv = (text: string) => readRcFile(new Blob([text]))
const numbers = (r: { rows: MasterRow[] }) => r.rows.map(x => x.rc_number)
const problem = (p: Promise<unknown>) => p.then(() => "no error", e => (e as RcFileError).problem)

/** A small .xlsx, built like Excel does: numbers as <v>, text in sharedStrings. */
function xlsx(sheets: (string | number)[][][], extra: Record<string, string> = {}) {
  const shared: string[] = []
  const files: Record<string, Uint8Array> = {}
  sheets.forEach((rows, i) => {
    const body = rows.map((cells, r) => `<row r="${r + 1}" spans="1:3">${cells.map((v, c) => {
      const ref = `${String.fromCharCode(65 + c)}${r + 1}`
      if (v === "") return `<c r="${ref}" s="1"/>`
      if (typeof v === "number") return `<c r="${ref}" s="2"><v>${v}</v></c>`
      shared.push(v)
      return `<c r="${ref}" t="s"><v>${shared.length - 1}</v></c>`
    }).join("")}</row>`).join("")
    files[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(`<?xml version="1.0"?><worksheet><cols><col min="1" max="1" width="20"/></cols><sheetData>${body}</sheetData></worksheet>`)
  })
  files["xl/sharedStrings.xml"] = strToU8(`<sst>${shared.map(s => `<si><t xml:space="preserve">${s.replace(/&/g, "&amp;")}</t></si>`).join("")}</sst>`)
  for (const [k, v] of Object.entries(extra)) files[k] = strToU8(v)
  return new Blob([zipSync(files) as Uint8Array<ArrayBuffer>])
}

describe("RC list file: CSV and text", () => {
  it("reads one number per line, with or without a heading", async () => {
    expect(numbers(await csv(`${rc(1)}\n${rc(2)}\n${rc(3)}`))).toEqual([rc(1), rc(2), rc(3)])
    expect(await csv(`RC Number\r\n${rc(1)}\r\n\r\n${rc(2)}\r\n`)).toMatchObject({ rows: [{ rc_number: rc(1) }, { rc_number: rc(2) }], duplicates: 0, bad: [] })
    expect(numbers(await csv(`राशन कार्ड नंबर\n${rc(1)}\n`))).toEqual([rc(1)])
  })

  it("cleans spaces, dashes, a leading ' and Hindi digits; counts repeats once", async () => {
    const res = await csv(`1019 0000 0001\n1019-0000-0002\n'${rc(3)}\n१०१९००००००४४\n${rc(3)}\n`)
    expect(numbers(res)).toEqual([rc(1), rc(2), rc(3), rc(44)])
    expect(res.duplicates).toBe(1)
  })

  it("says which rows are wrong, and why", async () => {
    const res = await csv(`RC No\n${rc(1)}\n10210000000000000001\n1.019E+11\n12345\nTotal\n`)
    expect(numbers(res)).toEqual([rc(1)])
    expect(res.bad.map(b => [b.row, b.why])).toEqual([[3, "old"], [4, "short"], [5, "digits"], [6, "digits"]])
  })

  it("never takes Aadhaar, FPS or mobile columns for RC numbers", async () => {
    const res = await csv(`FPS dealer list 2026,,,,\nFPS ID,Aadhaar No,Name,RC Number,Mobile\n122300000001,234500000001,Ram,${rc(1)},9876500001\n122300000001,234500000002,Sita,${rc(2)},\n122300000001,234500000003,Mohan,,\n`)
    expect(res.rows).toEqual([
      { rc_number: rc(1), scheme: "", member_name: "Ram", phone: "9876500001" },
      { rc_number: rc(2), scheme: "", member_name: "Sita" },
    ])
    // even without headings
    expect(numbers(await csv(`122300000001,234500000001,${rc(1)}\n122300000001,234500000002,${rc(2)}\n122300000001,234500000003,\n`))).toEqual([rc(1), rc(2)])
  })

  it("takes the new number when the file has both old and new", async () => {
    expect(numbers(await csv(`Old RC No,New RC No\n10210000000000000001,${rc(1)}\n10210000000000000002,${rc(2)}\n`))).toEqual([rc(1), rc(2)])
  })

  it("tells tabs, semicolons and commas apart, also in very short files", async () => {
    for (const sep of ["\t", ";", ","]) {
      expect((await csv(`RC Number${sep}Name\n${rc(1)}${sep}Ram\n`)).rows).toEqual([{ rc_number: rc(1), scheme: "", member_name: "Ram" }])
    }
  })

  it("reads Excel's 'Unicode text' files", async () => {
    const text = `RC Number\tName\r\n${rc(1)}\tराम\r\n`
    const u16 = new Uint8Array(2 + text.length * 2)
    u16.set([0xff, 0xfe])
    for (let i = 0; i < text.length; i++) { u16[2 + i * 2] = text.charCodeAt(i) & 255; u16[3 + i * 2] = text.charCodeAt(i) >> 8 }
    expect((await readRcFile(new Blob([u16]))).rows).toEqual([{ rc_number: rc(1), scheme: "", member_name: "राम" }])
  })
})

describe("RC list file: Excel", () => {
  it("reads numbers and text cells, on the sheet that has the RC numbers", async () => {
    const res = await readRcFile(xlsx([
      [["Notes"], ["call the block office"]],
      [["Shop list & cards", ""], ["Sl", "RC Number", "Name"], [1, Number(rc(1)), "Ram & sons"], [2, rc(2), ""], [3, "", "Mohan"], [4, Number(rc(1)), "Ram"]],
    ]))
    expect(res.rows).toEqual([{ rc_number: rc(1), scheme: "", member_name: "Ram" }, { rc_number: rc(2), scheme: "", member_name: "" }])
    expect(res).toMatchObject({ duplicates: 1, bad: [] })
  })

  it("reads inline text, prefixed tags and 1.01E11 stored in full", async () => {
    const sheet = `<x:worksheet><x:sheetData><x:row r="1"><x:c r="A1" t="inlineStr"><x:is><x:r><x:t>1019</x:t></x:r><x:r><x:t>00000001</x:t></x:r></x:is></x:c></x:row><x:row r="3"><x:c r="A3"><x:v>1.01900000002E11</x:v></x:c></x:row></x:sheetData></x:worksheet>`
    const file = new Blob([zipSync({ "xl/worksheets/sheet1.xml": strToU8(sheet) }) as Uint8Array<ArrayBuffer>])
    expect(numbers(await readRcFile(file))).toEqual([rc(1), "101900000002"])
  })

  it("explains files it can't use", async () => {
    expect(await problem(readRcFile(new Blob([new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 1])])))).toBe("xls")
    expect(await problem(readRcFile(new Blob([new Uint8Array([0x50, 0x4b, 3, 4, 9, 9])])))).toBe("unreadable")
    expect(await problem(readRcFile(new Blob([zipSync({ "word/document.xml": strToU8("<x/>") }) as Uint8Array<ArrayBuffer>])))).toBe("unreadable")
    expect(await problem(csv("hello\nworld"))).toBe("none")
    expect(await problem(csv(""))).toBe("none")
    expect(await problem(csv("RC No\n10210000000000000001\n"))).toBe("old")
    expect(await problem(csv("RC No\n1.01E+11\n1.01E+11\n"))).toBe("short")
    expect(await problem(readRcFile(new Blob([new Uint8Array(6 * 1024 * 1024)])))).toBe("big")
  })

  it("reads a 500-card list quickly", () => {
    const grid = [["RC Number"], ...Array.from({ length: 500 }, (_, i) => [rc(i)])]
    expect(readRcRows(grid).rows).toHaveLength(500)
  })
})

describe("Baaki from the last months and the uploaded list", () => {
  const card = (n: string, scheme = "PHH"): TxRow => ({ card_number: n, collection_date: "", scheme, txns: [], wheat: 0, rice: 0 })
  const listed = (...n: number[]): MasterRow[] => n.map(x => ({ rc_number: rc(x), scheme: "", member_name: "" }))
  const old = card("10210000000000000001")

  it("December 2026: earlier months have old numbers, so only the list counts", () => {
    const res = pendingFromHistoryAndList([[old], [old], [old]], [card(rc(1)), card(rc(9))], listed(1, 2, 3), true)
    expect(res).toMatchObject({ old_months: 3, registered: 3, list_used: 3 })
    expect(res.pending.map(p => p.rc_number)).toEqual([rc(2), rc(3)])
    expect(res.not_listed.map(r => r.card_number)).toEqual([rc(9)])
    // the first days, before anyone has come
    expect(pendingFromHistoryAndList([[old], [old], [old]], [], listed(1, 2), true)).toMatchObject({ old_months: 3, registered: 2, list_used: 2 })
  })

  it("January: December's cards and the list together, each card once", () => {
    const res = pendingFromHistoryAndList([[card(rc(1), "AAY"), card(rc(9))], [old], [old]], [card(rc(1))], listed(1, 2), true)
    expect(res).toMatchObject({ old_months: 2, registered: 3, list_used: 2, not_listed: [] })
    expect(res.pending.map(p => p.rc_number)).toEqual([rc(2), rc(9)])
  })

  it("November: a list of new numbers does not touch a month with old numbers", () => {
    expect(pendingFromHistoryAndList([[old]], [old], listed(1, 2), false)).toMatchObject({ registered: 1, list_used: 0, pending: [] })
  })

  it("without a list nothing changes", () => {
    expect(pendingFromHistoryAndList([[card("1"), card("2")]], [card("1")], [], true)).toMatchObject({ registered: 2, list_used: 0, old_months: 0, pending: [{ rc_number: "2" }] })
  })
})

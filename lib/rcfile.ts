// Reads the RC list file the dealer uploads: Excel (.xlsx) or CSV/text.
// Everything happens on the phone. The kind of file is told from its content,
// because Android often gives CSV files a wrong type or name.
import { strFromU8, unzipSync } from "fflate"
import Papa from "papaparse"
import { isNewRc, normalizePhone } from "./logic"
import type { MasterRow } from "./types"

/** Why a row could not be used: an old card number, a number Excel shortened (1.23E+11), or not 12 digits. */
export type BadReason = "old" | "short" | "digits"
export interface BadRow { row: number; value: string; why: BadReason }
export interface RcFile { rows: MasterRow[]; duplicates: number; bad: BadRow[] }

export type RcFileProblem = "big" | "xls" | "unreadable" | "none" | "old" | "short"
export class RcFileError extends Error {
  constructor(public problem: RcFileProblem) { super(`RC list file: ${problem}`) }
}

const MAX_FILE = 5 * 1024 * 1024
const MAX_UNZIPPED = 60 * 1024 * 1024

export async function readRcFile(file: Blob): Promise<RcFile> {
  if (file.size > MAX_FILE) throw new RcFileError("big")
  const bytes = new Uint8Array(await file.arrayBuffer())
  const starts = (...b: number[]) => b.every((x, i) => bytes[i] === x)
  if (starts(0xd0, 0xcf, 0x11, 0xe0)) throw new RcFileError("xls")   // Excel 97–2003
  const sheets = starts(0x50, 0x4b) ? readXlsx(bytes) : [readCsv(bytes)]

  // A workbook can have several sheets: use the one with the most RC numbers.
  const best = sheets.map(readRcRows).sort((a, b) => b.rows.length - a.rows.length || b.bad.length - a.bad.length)[0]
  if (best?.rows.length) return best
  const only = (why: BadReason) => !!best?.bad.some(b => b.why === why)
  throw new RcFileError(only("old") ? "old" : only("short") ? "short" : "none")
}

// ── File → rows of cells ─────────────────────────────────────────────────────

function readCsv(bytes: Uint8Array): string[][] {
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : "utf-8"
  const text = new TextDecoder(encoding).decode(bytes).replace(/^\uFEFF/, "")
  // Papa's own guess goes wrong on very short files, so count the separators.
  const count = (ch: string) => text.split(ch).length
  const delimiter = count("\t") > 1 ? "\t" : count(";") > count(",") ? ";" : ","
  return Papa.parse<string[]>(text, { header: false, skipEmptyLines: false, delimiter }).data
}

const unescapeXml = (s: string) => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&apos;/g, "'").replace(/&amp;/g, "&")

/** All <t> text inside an element (Excel splits formatted text into pieces). */
const textOf = (xml: string) =>
  [...xml.replace(/<(\w+:)?rPh\b[\s\S]*?<\/(\w+:)?rPh>/g, "").matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)].map(m => unescapeXml(m[1])).join("")

/** "B7" → 1 */
function columnOf(ref: string): number {
  let n = 0
  for (const ch of ref.replace(/[^A-Z]/gi, "").toUpperCase()) n = n * 26 + ch.charCodeAt(0) - 64
  return n - 1
}

/** An .xlsx file is a zip of XML files. Only the sheets and the shared text are needed. */
function readXlsx(bytes: Uint8Array): string[][][] {
  let files: Record<string, Uint8Array>
  let total = 0
  try {
    files = unzipSync(bytes, {
      filter: f => {
        if (!/^xl\/(sharedStrings|worksheets\/[^/]+)\.xml$/i.test(f.name)) return false
        total += f.originalSize
        return total <= MAX_UNZIPPED
      },
    })
  } catch {
    throw new RcFileError("unreadable")
  }
  if (total > MAX_UNZIPPED) throw new RcFileError("big")
  const sheetNames = Object.keys(files).filter(n => /worksheets\//i.test(n)).sort()
  if (!sheetNames.length) throw new RcFileError("unreadable")

  const sharedName = Object.keys(files).find(n => /sharedStrings/i.test(n))
  const shared = sharedName
    ? [...strFromU8(files[sharedName]).matchAll(/<(?:\w+:)?si\b[^>]*?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?si>)/g)].map(m => textOf(m[1] ?? ""))
    : []

  return sheetNames.map(name => {
    const grid: string[][] = []
    for (const r of strFromU8(files[name]).matchAll(/<(?:\w+:)?row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g)) {
      const at = Number(/\br="(\d+)"/.exec(r[1])?.[1] ?? grid.length + 1) - 1
      const cells: string[] = []
      for (const c of (r[2] ?? "").matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
        const ref = /\br="([A-Z]+)\d+"/i.exec(c[1])?.[1]
        const type = /\bt="(\w+)"/.exec(c[1])?.[1] ?? "n"
        const body = c[2] ?? ""
        const v = unescapeXml(/<(?:\w+:)?v\b[^>]*>([\s\S]*?)<\/(?:\w+:)?v>/.exec(body)?.[1] ?? "")
        // Excel keeps the full number in the file even when the screen shows 1.23E+11.
        const n = type === "n" && v ? Number(v) : NaN
        cells[ref ? columnOf(ref) : cells.length] =
          type === "s" ? shared[Number(v)] ?? "" : type === "inlineStr" ? textOf(body) : Number.isSafeInteger(n) ? String(n) : v
      }
      if (at >= 0 && at < 200_000) grid[at] = Array.from(cells, x => x ?? "")
    }
    return Array.from(grid, r => r ?? [])
  })
}

// ── Rows of cells → RC numbers ───────────────────────────────────────────────

/** "1010 0000-0001", "'101000000001" and "१०१…" → plain digits. */
const clean = (v: string) => v
  .replace(/[०-९]/g, d => String(d.charCodeAt(0) - 0x966))
  .replace(/[\s\u00A0\u200B-\u200D\uFEFF'’`-]/g, "")
  .replace(/^(\d+)\.0+$/, "$1")

function problemWith(v: string): BadReason {
  if (/^\d+(\.\d+)?e\+?\d+$/i.test(v)) return "short"
  return /^(\d{20}|\d{24})$/.test(v) ? "old" : "digits"
}

const RC_HEAD = /\brc\b|\brcno\b|rc_|ration ?_?card|card ?_?(no|num)|राशन ?कार्ड|कार्ड ?(नं|नंबर|संख्या)|आरसी/i
// Aadhaar numbers and FPS IDs also have 12 digits: never take them for RC numbers.
const NOT_RC = /\bold|old_|previous|पुरान|a+dh?a+r|uid|आधार|fps|shop|dealer|दुकान|डीलर|mobile|phone|मोबाइल|account|खाता/i
const NAME_HEAD = /name|नाम/i
const PHONE_HEAD = /mobile|phone|mob|मोबाइल|फ़?ोन/i
const SCHEME_HEAD = /scheme|category|card ?type|योजना/i

export function readRcRows(grid: string[][]): RcFile {
  const width = grid.reduce((n, r) => Math.max(n, r.length), 0)
  const isNumber = (v: string) => /^\d{4,}$/.test(v) || problemWith(v) === "short"
  const cols = Array.from({ length: width }, (_, c) => {
    // The heading is the last text above the first number (a title can stand above it). There may be none.
    const first = grid.findIndex(r => isNumber(clean(r[c] ?? "")))
    let headRow = first - 1
    while (headRow >= 0 && !(grid[headRow][c] ?? "").trim()) headRow--
    const head = headRow >= 0 ? grid[headRow][c].trim() : ""
    const found = new Set<string>()
    let numbers = 0
    for (const r of grid) {
      const v = clean(r[c] ?? "")
      if (isNewRc(v)) found.add(v)
      if (/^\d{11,}$/.test(v) || problemWith(v) === "short") numbers++
    }
    // Bihar's new RC numbers start with 101; Aadhaar numbers and FPS IDs don't.
    return { c, head, headRow, good: found.size, bihar: [...found].filter(v => v.startsWith("101")).length, numbers }
  })
  const usable = cols.filter(x => !NOT_RC.test(x.head))
  const most = (list: typeof cols, by: "good" | "numbers") => [...list].sort((a, b) => b.bihar - a.bihar || b[by] - a[by]).find(x => x[by] > 0)
  const named = usable.filter(x => RC_HEAD.test(x.head))
  const rc = most(named, "good") ?? most(usable, "good") ?? most(named, "numbers") ?? most(usable, "numbers")
  if (!rc) return { rows: [], duplicates: 0, bad: [] }

  const headings = rc.headRow >= 0 ? grid[rc.headRow] : []
  const other = (re: RegExp) => { const c = headings.findIndex((h, i) => i !== rc.c && re.test(h ?? "")); return c < 0 ? undefined : c }
  const [name, phone, scheme] = [other(NAME_HEAD), other(PHONE_HEAD), other(SCHEME_HEAD)]
  const at = (r: string[], c: number | undefined) => (c === undefined ? "" : (r[c] ?? "").trim())

  const byRc = new Map<string, MasterRow>()
  const bad: BadRow[] = []
  let duplicates = 0
  grid.forEach((r, i) => {
    const v = clean(r[rc.c] ?? "")
    if (!v) return
    if (!isNewRc(v)) {
      if (i > rc.headRow || byRc.size) bad.push({ row: i + 1, value: (r[rc.c] ?? "").trim().slice(0, 30), why: problemWith(v) })
      return   // the heading and any title above it are not mistakes
    }
    if (byRc.has(v)) duplicates++
    const tel = normalizePhone(at(r, phone))
    // The last row wins, so a corrected row further down the file is used.
    byRc.set(v, { rc_number: v, scheme: at(r, scheme).toUpperCase(), member_name: at(r, name), ...(tel ? { phone: tel } : {}) })
  })
  return { rows: [...byRc.values()], duplicates, bad }
}

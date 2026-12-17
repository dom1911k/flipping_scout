/**
 * Reads the rows of an Excel file (.xlsx) on the phone, without any library: an .xlsx is a zip
 * of XML files. Only what the food database import needs: the first sheet, as text, one row
 * at a time, so a 400-column sheet never has to sit in memory as a whole.
 *
 * Uses the browser's own unzip (DecompressionStream), which the Android WebView and Node have.
 */

interface ZipEntry {
  name: string;
  method: number;
  compressed: number;
  offset: number;
}

const u16 = (v: DataView, at: number) => v.getUint16(at, true);
const u32 = (v: DataView, at: number) => v.getUint32(at, true);
const bytes = async (b: Blob, from: number, to: number) => new DataView(await b.slice(from, to).arrayBuffer());

async function entries(file: Blob): Promise<Map<string, ZipEntry>> {
  // The directory at the end of the zip says where every file is.
  const tailFrom = Math.max(0, file.size - 66_000);
  const tail = await bytes(file, tailFrom, file.size);
  let eocd = -1;
  for (let i = tail.byteLength - 22; i >= 0; i--) {
    if (u32(tail, i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('This isn’t an Excel file (.xlsx).');
  const count = u16(tail, eocd + 10);
  const dirSize = u32(tail, eocd + 12);
  const dirAt = u32(tail, eocd + 16);
  const dir = await bytes(file, dirAt, dirAt + dirSize);
  const out = new Map<string, ZipEntry>();
  const dec = new TextDecoder();
  let p = 0;
  for (let k = 0; k < count && p + 46 <= dir.byteLength; k++) {
    if (u32(dir, p) !== 0x02014b50) break;
    const nameLen = u16(dir, p + 28);
    const extraLen = u16(dir, p + 30);
    const commentLen = u16(dir, p + 32);
    const name = dec.decode(new Uint8Array(dir.buffer, dir.byteOffset + p + 46, nameLen));
    out.set(name, { name, method: u16(dir, p + 10), compressed: u32(dir, p + 20), offset: u32(dir, p + 42) });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

async function stream(file: Blob, e: ZipEntry): Promise<ReadableStream<string>> {
  const local = await bytes(file, e.offset, e.offset + 30);
  const start = e.offset + 30 + u16(local, 26) + u16(local, 28);
  let s: ReadableStream<Uint8Array> = file.slice(start, start + e.compressed).stream();
  if (e.method === 8) s = s.pipeThrough(new DecompressionStream('deflate-raw') as unknown as ReadableWritablePair<Uint8Array, Uint8Array>);
  else if (e.method !== 0) throw new Error('This Excel file is packed in a way Rack can’t read. Save it again as .xlsx and retry.');
  return s.pipeThrough(new TextDecoderStream() as unknown as ReadableWritablePair<string, Uint8Array>);
}

async function text(file: Blob, e: ZipEntry | undefined): Promise<string> {
  if (!e) return '';
  let out = '';
  const r = (await stream(file, e)).getReader();
  for (;;) {
    const { done, value } = await r.read();
    if (done) return out;
    out += value;
  }
}

export const unxml = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');

/** The text of a <si> or <is>: all its <t> runs joined. */
const runs = (xml: string) => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => unxml(m[1])).join('');

/** "AB12" → 27 (0-based column). */
export const column = (ref: string) => [...ref.replace(/[^A-Z]/g, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

function parseRow(xml: string, shared: string[]): string[] {
  const row: string[] = [];
  let next = 0;
  for (const m of xml.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const attrs = m[1];
    const body = m[2] ?? '';
    const ref = /\br="([A-Z]+)\d*"/.exec(attrs)?.[1];
    const at = ref ? column(ref) : next;
    next = at + 1;
    const type = /\bt="(\w+)"/.exec(attrs)?.[1];
    const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
    let value = '';
    if (type === 's') value = shared[Number(v)] ?? '';
    else if (type === 'inlineStr') value = runs(body);
    else if (v !== undefined) value = unxml(v);
    row[at] = value;
  }
  for (let i = 0; i < row.length; i++) if (row[i] === undefined) row[i] = '';
  return row;
}

export interface Workbook {
  /** The sheets in the order the file lists them. */
  sheets: { name: string; path: string }[];
  /** Every row of one sheet, as text cells. Numbers come as the file stores them. */
  rows: (path: string) => AsyncGenerator<string[]>;
}

/** Opens an .xlsx file: its sheets, and a way to read each one row by row. */
export async function openXlsx(file: Blob): Promise<Workbook> {
  const zip = await entries(file);
  const shared = [...(await text(file, zip.get('xl/sharedStrings.xml'))).matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => runs(m[1]));
  const book = await text(file, zip.get('xl/workbook.xml'));
  const rels = await text(file, zip.get('xl/_rels/workbook.xml.rels'));
  const targets = new Map<string, string>();
  for (const m of rels.matchAll(/<Relationship\b([^>]*)\/?>/g)) {
    const id = /\bId="([^"]+)"/.exec(m[1])?.[1];
    const target = /\bTarget="([^"]+)"/.exec(m[1])?.[1];
    if (id && target) targets.set(id, target.startsWith('/') ? target.slice(1) : `xl/${target}`);
  }
  const sheets: { name: string; path: string }[] = [];
  for (const m of book.matchAll(/<sheet\b([^>]*)\/?>/g)) {
    const name = unxml(/\bname="([^"]*)"/.exec(m[1])?.[1] ?? '');
    const rid = /\br:id="([^"]+)"/.exec(m[1])?.[1];
    const path = rid ? targets.get(rid) : undefined;
    if (path && zip.has(path)) sheets.push({ name, path });
  }
  if (!sheets.length && zip.has('xl/worksheets/sheet1.xml')) sheets.push({ name: 'Sheet1', path: 'xl/worksheets/sheet1.xml' });
  if (!sheets.length) throw new Error('This Excel file has no sheet Rack can read.');

  async function* rows(path: string): AsyncGenerator<string[]> {
    const r = (await stream(file, zip.get(path)!)).getReader();
    let buf = '';
    try {
      for (;;) {
        const { done, value } = await r.read();
        if (value) buf += value;
        let end: number;
        while ((end = buf.indexOf('</row>')) >= 0) {
          const start = buf.lastIndexOf('<row', end);
          yield parseRow(buf.slice(start, end), shared);
          buf = buf.slice(end + 6);
        }
        if (done) return;
      }
    } finally {
      // Stopping early (the import only peeks at other sheets) releases the file.
      void r.cancel().catch(() => undefined);
    }
  }
  return { sheets, rows };
}

/** Every row of the first sheet. */
export async function* xlsxRows(file: Blob): AsyncGenerator<string[]> {
  const wb = await openXlsx(file);
  yield* wb.rows(wb.sheets[0].path);
}

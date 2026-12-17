import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { BLS_FIELDS, BLS_MIN_FOODS, blsColumns, blsNutrients, blsRow, blsValue } from '../engine/bls';
import { column, xlsxRows } from './xlsx';

/** A minimal .xlsx: a zip with a workbook, its links, shared strings and one sheet. */
export function makeXlsx(rows: (string | number)[][], { deflate = true } = {}): Blob {
  const strings: string[] = [];
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const ref = (c: number, r: number) => {
    let s = '';
    for (let n = c + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
    return `${s}${r + 1}`;
  };
  const sheetRows = rows
    .map((row, r) => {
      const cells = row
        .map((v, c) => {
          if (v === '') return '';
          if (typeof v === 'number') return `<c r="${ref(c, r)}"><v>${v}</v></c>`;
          strings.push(v);
          return `<c r="${ref(c, r)}" t="s"><v>${strings.length - 1}</v></c>`;
        })
        .join('');
      return `<row r="${r + 1}">${cells}</row>`;
    })
    .join('');
  const files: [string, string][] = [
    ['[Content_Types].xml', '<?xml version="1.0"?><Types/>'],
    ['xl/workbook.xml', '<workbook xmlns:r="x"><sheets><sheet name="Daten" sheetId="1" r:id="rId7"/></sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels', '<Relationships><Relationship Id="rId7" Type="ws" Target="worksheets/data.xml"/></Relationships>'],
    ['xl/sharedStrings.xml', `<sst>${strings.map((s) => `<si><t xml:space="preserve">${esc(s)}</t></si>`).join('')}</sst>`],
    ['xl/worksheets/data.xml', `<worksheet><sheetData>${sheetRows}</sheetData></worksheet>`],
  ];
  const parts: Uint8Array[] = [];
  const dir: Uint8Array[] = [];
  let offset = 0;
  for (const [name, content] of files) {
    const raw = new TextEncoder().encode(content);
    const data = deflate ? new Uint8Array(deflateRawSync(raw)) : raw;
    const nameB = new TextEncoder().encode(name);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(8, deflate ? 8 : 0, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, raw.length, true);
    local.setUint16(26, nameB.length, true);
    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(10, deflate ? 8 : 0, true);
    central.setUint32(20, data.length, true);
    central.setUint32(24, raw.length, true);
    central.setUint16(28, nameB.length, true);
    central.setUint32(42, offset, true);
    parts.push(new Uint8Array(local.buffer), nameB, data);
    dir.push(new Uint8Array(central.buffer), nameB);
    offset += 30 + nameB.length + data.length;
  }
  const dirSize = dir.reduce((n, d) => n + d.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, dirSize, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...dir, new Uint8Array(end.buffer)] as BlobPart[]);
}

const collect = async (b: Blob) => {
  const out: string[][] = [];
  for await (const r of xlsxRows(b)) out.push(r);
  return out;
};

/** The header of the real file, as its documentation describes it (shortened to what matters). */
export const HEADER = [
  'BLS Code',
  'Lebensmittelbezeichnung',
  'Food name',
  'ENERCJ Energie (Kilojoule) [kJ/100g]',
  'ENERCJ Datenherkunft',
  'ENERCJ Referenz',
  'ENERCC Energie (Kilokalorien) [kcal/100g]',
  'ENERCC Datenherkunft',
  'ENERCC Referenz',
  'WATER Wasser [g/100g]',
  'WATER Datenherkunft',
  'WATER Referenz',
  'PROT625 Protein (Nx6,25) [g/100g]',
  'PROT625 Datenherkunft',
  'PROT625 Referenz',
  'FAT Fett [g/100g]',
  'FAT Datenherkunft',
  'FAT Referenz',
  'CHO Kohlenhydrate, verfügbar [g/100g]',
  'CHO Datenherkunft',
  'CHO Referenz',
  'FIBT Ballaststoffe, gesamt [g/100g]',
  'FIBT Datenherkunft',
  'FIBT Referenz',
  'SUGAR Zucker, gesamt [g/100g]',
  'SUGAR Datenherkunft',
  'SUGAR Referenz',
  'FASAT Gesättigte Fettsäuren [g/100g]',
  'FASAT Datenherkunft',
  'FASAT Referenz',
  'FATRN Trans-Fettsäuren [g/100g]',
  'FATRN Datenherkunft',
  'FATRN Referenz',
  'NACL Salz (Natriumchlorid) [g/100g]',
  'NACL Datenherkunft',
  'NACL Referenz',
];

/** One food row in the same column order: kJ, kcal, water, protein, fat, carbs, fibre, sugar, sat. fat, trans fat, salt. */
export const row = (code: string, de: string, en: string, v: (string | number)[]): string[] => [code, de, en, ...v.flatMap((x) => [String(x), "Analyse", "Ref"])];

describe('reading .xlsx files', () => {
  it('reads shared strings, numbers and the first sheet through its link', async () => {
    const b = makeXlsx([
      ['a', 1.5, 'x & y'],
      ['', 'b'],
    ]);
    expect(await collect(b)).toEqual([
      ['a', '1.5', 'x & y'],
      ['', 'b'],
    ]);
  });

  it('reads unpacked files too', async () => {
    expect(await collect(makeXlsx([['plain']], { deflate: false }))).toEqual([['plain']]);
  });

  it('says what to do with a file that isn’t one', async () => {
    await expect(collect(new Blob(['hello']))).rejects.toThrow(/Excel/);
  });

  it('turns column letters into numbers', () => {
    expect(column('A1')).toBe(0);
    expect(column('Z9')).toBe(25);
    expect(column('AA10')).toBe(26);
    expect(column('PB2')).toBe(417);
  });
});

describe('the food database file (BLS 4.0)', () => {
  it('finds our columns by their codes, not by position', () => {
    const c = blsColumns(HEADER)!;
    expect(c.code).toBe(0);
    expect(c.fields.kcal).toBe(6);
    expect(c.fields.protein).toBe(12);
    expect(c.fields.fat).toBe(15);
    expect(c.fields.salt).toBe(33);
    expect(blsColumns(['Something', 'else'])).toBeUndefined();
  });

  it('reads decimal commas, traces and missing values (missing is never 0)', () => {
    expect(blsValue('5,3')).toBe(5.3);
    expect(blsValue('120')).toBe(120);
    expect(blsValue('TR')).toBe(0);
    expect(blsValue('<LOQ')).toBe(0);
    expect(blsValue('-')).toBeNull();
    expect(blsValue('')).toBeNull();
  });

  it('turns a row into a food with the eight values we keep', () => {
    const c = blsColumns(HEADER)!;
    const r = blsRow(row('C352000', 'Reis poliert, roh', 'Rice polished, raw', ['1453', '347', '12,4', '6,8', '0,6', '77,8', '1,4', '0,2', '0,15', '0', '-']), c)!;
    expect(r.slice(0, 3)).toEqual(['C352000', 'Reis poliert, roh', 'Rice polished, raw']);
    expect(blsNutrients(r)).toEqual({ kcal: 347, protein: 6.8, carbs: 77.8, fat: 0.6, fibre: 1.4, sugar: 0.2, satFat: 0.15 });
    expect(r).toHaveLength(3 + BLS_FIELDS.length);
  });

  it('skips rows without a code or calories', () => {
    const c = blsColumns(HEADER)!;
    expect(blsRow(row('', 'Nothing', '', ['1', '2']), c)).toBeUndefined();
    expect(blsRow(row('C352000', 'Reis', 'Rice', ['-', '-']), c)).toBeUndefined();
  });

  it('a whole file, read the way the phone reads it', async () => {
    const b = makeXlsx([['BLS 4.0, Stand 2025'], HEADER, row('E111100', 'Hühnerei roh', 'Chicken egg raw', [574, 137, 75, '12,5', '9,3', '1,3', 0, '0,6', '2,8', '-', '0,37'])]);
    const rows = await collect(b);
    const at = rows.findIndex((r) => blsColumns(r));
    const c = blsColumns(rows[at])!;
    const egg = blsRow(rows[at + 1], c)!;
    expect(blsNutrients(egg)).toMatchObject({ kcal: 137, protein: 12.5, fat: 9.3, salt: 0.37 });
    expect(BLS_MIN_FOODS).toBeGreaterThan(1000);
  });
});

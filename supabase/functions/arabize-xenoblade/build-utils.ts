const CRC32_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
  CRC32_TABLE[n] = c >>> 0;
}

function crc32(data: Uint8Array): number {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < data.length; i++) {
    crc = CRC32_TABLE[(crc ^ data[i]) & 0xFF] ^ (crc >>> 8);
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

export function buildZip(files: { name: string; data: Uint8Array }[]): Uint8Array {
  const localHeaders: Uint8Array[] = [];
  const centralHeaders: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = new TextEncoder().encode(file.name);
    const checksum = crc32(file.data);
    const local = new Uint8Array(30 + nameBytes.length + file.data.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034B50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(8, 0, true);
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, file.data.length, true);
    lv.setUint32(22, file.data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);
    local.set(file.data, 30 + nameBytes.length);
    localHeaders.push(local);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014B50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(10, 0, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, file.data.length, true);
    cv.setUint32(24, file.data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centralHeaders.push(central);

    offset += local.length;
  }

  const centralDirOffset = offset;
  let centralDirSize = 0;
  for (const c of centralHeaders) centralDirSize += c.length;

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054B50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralDirSize, true);
  ev.setUint32(16, centralDirOffset, true);

  const totalSize = offset + centralDirSize + 22;
  const result = new Uint8Array(totalSize);
  let pos = 0;
  for (const l of localHeaders) { result.set(l, pos); pos += l.length; }
  for (const c of centralHeaders) { result.set(c, pos); pos += c.length; }
  result.set(eocd, pos);
  return result;
}

export interface BdatJsonEntry {
  bdatFile: string;
  tableName: string;
  rowIndex: number;
  columnName: string;
  original: string;
}

export function extractBdatJsonEntries(fileName: string, jsonText: string): BdatJsonEntry[] {
  const entries: BdatJsonEntry[] = [];
  const tableName = fileName.replace(/\.json$/i, '');

  try {
    const parsed = JSON.parse(jsonText);
    const rows: Record<string, unknown>[] = Array.isArray(parsed)
      ? parsed
      : (parsed.rows && Array.isArray(parsed.rows))
        ? parsed.rows
        : Object.values(parsed).find(v => Array.isArray(v)) as Record<string, unknown>[] || [];

    for (let ri = 0; ri < rows.length; ri++) {
      const row = rows[ri];
      if (!row || typeof row !== 'object') continue;
      for (const [col, val] of Object.entries(row)) {
        if (typeof val === 'string' && val.trim().length > 0) {
          if (/^[0-9a-fA-Fx<>]+$/.test(val.trim())) continue;
          entries.push({ bdatFile: fileName, tableName, rowIndex: ri, columnName: col, original: val });
        }
      }
    }
  } catch (e) {
    console.warn(`Failed to parse BDAT JSON ${fileName}: ${e}`);
  }

  return entries;
}

export function applyBdatJsonTranslations(
  fileName: string,
  jsonText: string,
  translations: Record<string, string>,
  protectedEntries: Set<string>,
  processTranslation: (text: string, isProtected: boolean) => string,
): { json: string; modifiedCount: number } {
  const parsed = JSON.parse(jsonText);
  const rows: Record<string, unknown>[] = Array.isArray(parsed)
    ? parsed
    : (parsed.rows && Array.isArray(parsed.rows))
      ? parsed.rows
      : Object.values(parsed).find(v => Array.isArray(v)) as Record<string, unknown>[] || [];
  const entries = extractBdatJsonEntries(fileName, jsonText);
  let modifiedCount = 0;

  for (let index = 0; index < entries.length; index++) {
    const entry = entries[index];
    const key = `bdat:${fileName}:${index}`;
    const trans = translations[key];
    if (trans === undefined || trans === '') continue;
    rows[entry.rowIndex][entry.columnName] = processTranslation(trans, protectedEntries.has(key));
    modifiedCount++;
  }

  let result: unknown;
  if (Array.isArray(parsed)) {
    result = rows;
  } else if (parsed.rows) {
    result = { ...parsed, rows };
  } else {
    const arrayKey = Object.entries(parsed).find(([, v]) => Array.isArray(v));
    result = arrayKey ? { ...parsed, [arrayKey[0]]: rows } : parsed;
  }

  return { json: JSON.stringify(result, null, 2), modifiedCount };
}

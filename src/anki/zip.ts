import { inflateSync } from 'fflate';

/** Random access to a file, so a deck with hundreds of MB of audio is never fully in memory. */
export interface ByteSource {
  readonly size: number;
  read(offset: number, length: number): Promise<Uint8Array>;
}

export interface ZipEntry {
  name: string;
  method: number;
  compressedSize: number;
  size: number;
  headerOffset: number;
}

/**
 * Reads ahead: the entries of a deck lie one after another, and thousands of small reads from the
 * phone's storage take most of an import. Not for parallel reads.
 */
export function readAhead(source: ByteSource, window = 4 * 1024 * 1024): ByteSource {
  let start = 0;
  let block: Uint8Array = new Uint8Array(0);
  return {
    size: source.size,
    async read(offset, length) {
      if (length > window) return source.read(offset, length);
      if (offset < start || offset + length > start + block.length) {
        block = await source.read(offset, Math.max(0, Math.min(window, source.size - offset)));
        start = offset;
      }
      // A copy: the caller may change its bytes.
      return block.slice(offset - start, offset - start + length);
    },
  };
}

const END_OF_DIRECTORY = 0x06054b50;
const DIRECTORY_ENTRY = 0x02014b50;
const LOCAL_HEADER = 0x04034b50;
const MAX_COMMENT = 0xffff;
/** Far above any real deck; stops a crafted file from using up the memory. */
export const MAX_ENTRY_SIZE = 512 * 1024 * 1024;

export class ZipError extends Error {}

export async function readZipDirectory(source: ByteSource): Promise<Map<string, ZipEntry>> {
  const tailLength = Math.min(source.size, MAX_COMMENT + 22);
  const tail = view(await source.read(source.size - tailLength, tailLength));
  let end = tailLength - 22;
  while (end >= 0 && tail.getUint32(end, true) !== END_OF_DIRECTORY) end--;
  if (end < 0) throw new ZipError('Not a zip archive');

  const count = tail.getUint16(end + 10, true);
  const length = tail.getUint32(end + 12, true);
  const offset = tail.getUint32(end + 16, true);
  if (count === 0xffff || offset === 0xffffffff) throw new ZipError('ZIP64 archives are not supported');

  const bytes = await source.read(offset, length);
  const directory = view(bytes);
  const entries = new Map<string, ZipEntry>();
  let at = 0;
  for (let i = 0; i < count; i++) {
    if (at + 46 > length || directory.getUint32(at, true) !== DIRECTORY_ENTRY) {
      throw new ZipError('Damaged zip directory');
    }
    const nameLength = directory.getUint16(at + 28, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
    entries.set(name, {
      name,
      method: directory.getUint16(at + 10, true),
      compressedSize: directory.getUint32(at + 20, true),
      size: directory.getUint32(at + 24, true),
      headerOffset: directory.getUint32(at + 42, true),
    });
    at += 46 + nameLength + directory.getUint16(at + 30, true) + directory.getUint16(at + 32, true);
  }
  return entries;
}

export async function readZipEntry(source: ByteSource, entry: ZipEntry): Promise<Uint8Array> {
  if (entry.size > MAX_ENTRY_SIZE) throw new ZipError(`"${entry.name}" is too large`);
  const header = view(await source.read(entry.headerOffset, 30));
  if (header.getUint32(0, true) !== LOCAL_HEADER) throw new ZipError('Damaged zip entry');
  const start = entry.headerOffset + 30 + header.getUint16(26, true) + header.getUint16(28, true);
  const data = await source.read(start, entry.compressedSize);
  if (entry.method === 0) return data;
  if (entry.method === 8) return inflateSync(data, { out: new Uint8Array(entry.size) });
  throw new ZipError(`Unsupported compression method ${entry.method}`);
}

function view(bytes: Uint8Array): DataView {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

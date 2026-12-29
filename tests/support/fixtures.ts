import fs from 'node:fs';
import path from 'node:path';

import type { ByteSource } from '@/anki/zip';
import type { MediaStore } from '@/data/mediaStore';

export function bytesSource(bytes: Uint8Array): ByteSource {
  return { size: bytes.length, read: async (offset, length) => bytes.slice(offset, offset + length) };
}

export type FixtureName = 'legacy' | 'modern' | 'progress' | 'occlusion';

export function fixture(name: FixtureName): ByteSource {
  return bytesSource(new Uint8Array(fs.readFileSync(path.join(__dirname, '../fixtures', `${name}.apkg`))));
}

export function memoryMedia(): MediaStore & { files: Map<string, Uint8Array> } {
  const files = new Map<string, Uint8Array>();
  return {
    files,
    write: async (key, name, bytes) => void files.set(`${key}/${name}`, bytes),
    remove: async (key) => {
      for (const file of files.keys()) if (file.startsWith(`${key}/`)) files.delete(file);
    },
    keys: async () => [...new Set([...files.keys()].map((file) => file.split('/')[0]))],
    list: async (key) => [...files.keys()].filter((file) => file.startsWith(`${key}/`)).map((file) => file.slice(key.length + 1)),
    read: async (key, name) => files.get(`${key}/${name}`)!,
    rename: async (from, to) => {
      for (const [file, bytes] of [...files]) {
        if (!file.startsWith(`${from}/`)) continue;
        files.delete(file);
        files.set(`${to}${file.slice(from.length)}`, bytes);
      }
    },
  };
}

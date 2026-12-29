import fs from 'node:fs';
import path from 'node:path';

import { testIDs } from '@/ui/testIDs';

const FLOWS = path.join(__dirname, '../../.maestro');

function patterns(node: object): RegExp[] {
  return Object.values(node).flatMap((value: unknown) => {
    if (typeof value === 'string') return [new RegExp(`^${escape(value)}$`)];
    if (typeof value === 'function') return [new RegExp(`^${escape(value('KEY')).replace('KEY', '.+')}$`)];
    return patterns(value as object);
  });
}
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const flows = fs.readdirSync(FLOWS, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.yaml'));

it.each(flows)('%s uses only IDs that exist', (file) => {
  // The system's own Back button.
  const known = [...patterns(testIDs), /^BackButton$/];
  const used = [...fs.readFileSync(path.join(FLOWS, file), 'utf8').matchAll(/\bid: *["']?([^"'\n]+?)["']?\s*$/gm)].map((match) => match[1]);
  expect(used.filter((id) => !known.some((pattern) => pattern.test(id)))).toEqual([]);
});

it.each(flows)('%s never taps by text', (file) => {
  const text = fs.readFileSync(path.join(FLOWS, file), 'utf8');
  // System dialogs have no IDs of ours; those lines are marked.
  const taps = text.split('\n').filter((line) => /^\s*- tapOn: *["'\w]/.test(line) && !line.includes('# system'));
  expect(taps).toEqual([]);
});

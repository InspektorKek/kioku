export type ProtoValue = number | Uint8Array;

/** Minimal protobuf reader: enough for the few Anki messages we need, without a code generator. */
export function readProto(bytes: Uint8Array): { field: number; value: ProtoValue }[] {
  const result: { field: number; value: ProtoValue }[] = [];
  let at = 0;
  const varint = (): number => {
    let value = 0;
    let scale = 1;
    for (;;) {
      if (at >= bytes.length) throw new Error('Damaged protobuf message');
      const byte = bytes[at++];
      value += (byte & 0x7f) * scale;
      if (byte < 0x80) return value;
      scale *= 128;
    }
  };
  const take = (length: number): Uint8Array => {
    if (at + length > bytes.length) throw new Error('Damaged protobuf message');
    at += length;
    return bytes.subarray(at - length, at);
  };
  while (at < bytes.length) {
    const tag = varint();
    const wire = tag & 7;
    const field = Math.floor(tag / 8);
    if (wire === 0) result.push({ field, value: varint() });
    else if (wire === 1) result.push({ field, value: take(8) });
    else if (wire === 2) result.push({ field, value: take(varint()) });
    else if (wire === 5) result.push({ field, value: take(4) });
    else throw new Error('Damaged protobuf message');
  }
  return result;
}

export function protoString(bytes: Uint8Array, field: number): string {
  const value = readProto(bytes).find((item) => item.field === field)?.value;
  return value instanceof Uint8Array ? new TextDecoder().decode(value) : '';
}

export function protoNumber(bytes: Uint8Array, field: number): number {
  const value = readProto(bytes).find((item) => item.field === field)?.value;
  return typeof value === 'number' ? value : 0;
}

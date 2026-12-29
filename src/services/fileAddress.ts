/** One spelling for a file address: iOS writes the same place with and without `/private`, and が as one sign or as two. */
export const plainAddress = (uri: string): string =>
  decodeURIComponent(uri).replace(/^file:\/\/\/private\//, 'file:///').normalize('NFC');

/** Whether a file lies in a folder. An address that climbs out with `..` does not. */
export function isInside(uri: string, folder: string): boolean {
  const address = plainAddress(uri);
  return address.startsWith(`${plainAddress(folder).replace(/\/+$/, '')}/`) && !address.split('/').includes('..');
}

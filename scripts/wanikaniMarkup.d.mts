/** Converts WaniKani text into card HTML: known tags become safe markup, stray HTML is escaped. */
export function convert(raw: string): string;
/** An svg of the dataset, inline and scoped to one subject. */
export function inlineSvg(raw: string, what: string, key: string | number): string;

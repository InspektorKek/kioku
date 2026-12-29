/** For addresses and names in `params`: the router decodes them once too often, and `#` or `%` may be in them. */
export const routeParam = (text: string): string => encodeURIComponent(text);

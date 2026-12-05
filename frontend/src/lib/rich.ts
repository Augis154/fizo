/**
 * A placeholder to pass as a message parameter where markup belongs, for `Rich.svelte` to fill. This
 * keeps a sentence with a link or a bold name in one message, so each language orders its own words.
 */
export const slot = (index: number) => `\u0001${index}\u0001`;

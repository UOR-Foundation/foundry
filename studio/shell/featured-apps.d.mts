/**
 * The store's list, read as it was written: a pick the store could not have written (a link not over https, a holo
 * with no SHA-256, a cover outside its covers, a mark that is not an image) refuses the whole list.
 * @param {unknown} list
 * @returns {Featured[]}
 */
export function readFeatured(list: unknown): Featured[];
/**
 * The list, read once per page and asked for past the browser's cache, since the store replaces it on each rebuild.
 * A failure is not kept: the next look asks again.
 * @param {(url: string, init?: RequestInit) => Promise<{ ok: boolean, status?: number, json(): Promise<unknown> }>} [get]
 * @returns {Promise<Featured[]>}
 */
export function loadFeatured(get?: (url: string, init?: RequestInit) => Promise<{
    ok: boolean;
    status?: number;
    json(): Promise<unknown>;
}>): Promise<Featured[]>;
export const featuredOnHome: 4;
export const featuredList: "https://uor-foundation.github.io/prism-app-store/featured.json";
/**
 * One pick as the floor shows it. `holo` is the SHA-256 the store opens it by (null for a game the store has not
 * verified, which opens its own site, `url`). `cover` is the store's picture of it running, else the store's mark.
 */
export type Featured = {
    id: string;
    name: string;
    by: string;
    sentence: string;
    tag: string;
    hue: number;
    holo: string | null;
    url: string;
    verified: boolean;
    cover: string | null;
};

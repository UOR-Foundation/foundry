// Home's Featured row is the Prism App Store's Discover picks: the apps its Discover page shows first, in its order
// (the feature, then the stories), from the list the store publishes beside itself (UOR-Foundation/prism-app-store,
// tools/featured.mjs, asking the store's own model). Nothing here chooses or orders an app, so Home and the store
// never disagree. The floor shows the first four; Theater plays every one. This is the one place the list is read.
export const featuredOnHome = 4;
export const featuredList = "https://uor-foundation.github.io/prism-app-store/featured.json";

/**
 * One pick as the floor shows it. `holo` is the SHA-256 the store opens it by (null for a game the store has not
 * verified, which opens its own site, `url`). `cover` is the store's picture of it running, else the store's mark.
 * @typedef {{ id: string, name: string, by: string, sentence: string, tag: string, hue: number, holo: string | null, url: string, verified: boolean, cover: string | null }} Featured
 */

/** @param {string} why @returns {never} */
const refuse = (why) => {
  throw new TypeError(`featured list refused: ${why}`);
};

/**
 * The store's list, read as it was written: a pick the store could not have written (a link not over https, a holo
 * with no SHA-256, a cover outside its covers, a mark that is not an image) refuses the whole list.
 * @param {unknown} list
 * @returns {Featured[]}
 */
export function readFeatured(list) {
  // Each pick as the store writes it (tools/featured.mjs), every field unchecked until read.
  const given = /** @type {{ spec?: unknown, apps?: { name?: unknown, owner?: unknown, line?: unknown, category?: unknown, live?: unknown, holo?: { sha256?: unknown } | null, external?: unknown, cover?: unknown, icon?: unknown }[] } | null} */ (list);
  if (given?.spec !== "prism-app-store/featured/1" || !Array.isArray(given.apps)) refuse("not the store's list");
  return given.apps.map((app, place) => {
    const [sha, live, cover, icon] = [app?.holo?.sha256 ?? null, `${app?.live}`, app?.cover ?? null, app?.icon ?? null];
    if (!/^https:\/\/[^\s"'<>]+$/.test(live)) refuse(`pick ${place + 1} has no https link`);
    if (typeof app.name !== "string" || !app.name || (sha !== null && !/^[0-9a-f]{64}$/.test(`${sha}`))) refuse(`pick ${place + 1} names no app`);
    if (cover !== null && !/^covers\/[0-9a-f]{64}\.jpg$/.test(`${cover}`)) refuse(`pick ${place + 1} has a cover outside the store's`);
    if (icon !== null && !/^data:image\/(svg\+xml,|(png|jpeg|webp);base64,)/.test(`${icon}`)) refuse(`pick ${place + 1} has a mark that is no image`);
    const holo = sha === null ? null : `${sha}`;
    const picture = cover !== null ? new URL(`${cover}`, featuredList).href : icon === null ? null : `${icon}`;
    return { id: holo ?? `site:${live}`, name: app.name, by: `${app.owner ?? ""}`, sentence: `${app.line ?? ""}`, tag: `${app.category ?? ""}`, hue: parseInt((holo ?? "0").slice(0, 4), 16) % 360, holo, url: live, verified: holo !== null && app.external !== true, cover: picture };
  });
}

/** @type {Promise<Featured[]> | null} */
let reading = null;

/**
 * The list, read once per page and asked for past the browser's cache, since the store replaces it on each rebuild.
 * A failure is not kept: the next look asks again.
 * @param {(url: string, init?: RequestInit) => Promise<{ ok: boolean, status?: number, json(): Promise<unknown> }>} [get]
 * @returns {Promise<Featured[]>}
 */
export function loadFeatured(get = (url, init) => fetch(url, init)) {
  reading ??= get(featuredList, { cache: "no-cache" })
    .then((response) => (response.ok ? response.json() : refuse(`${response.status}`)))
    .then(readFeatured)
    .catch((error) => {
      reading = null;
      throw error;
    });
  return reading;
}

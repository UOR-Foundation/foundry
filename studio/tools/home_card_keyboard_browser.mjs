// Native keyboard activation against the built production renderer, not a component fixture.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { fileURLToPath } from "node:url";
import { chromium } from "../vendor/prism/node_modules/playwright-core/index.mjs";
import { featuredList } from "../shell/featured-apps.mjs";

const root = fileURLToPath(new URL("../shell/", import.meta.url));
for (const name of ["core.wasm", "assets/index.js", "manifest.json", "sw.js", "provenance.json"]) {
  assert.ok(
    fs.existsSync(path.join(root, name)),
    `Build and project the actual shell first: ${name}`,
  );
}
const lock = JSON.parse(
  fs.readFileSync(new URL("../vendor/prism/package-lock.json", import.meta.url), "utf8"),
);
assert.equal(
  JSON.parse(
    fs.readFileSync(
      new URL("../vendor/prism/node_modules/playwright-core/package.json", import.meta.url),
      "utf8",
    ),
  ).version,
  lock.packages["node_modules/playwright-core"].version,
);
// The App Store's list, as the store publishes it, served in place of the store: one verified pick, which a card
// opens in the App Store's window by its holo's SHA-256.
const app = { name: "Keyboard journey", id: "ab".repeat(32) };
const storeList = {
  spec: "prism-app-store/featured/1",
  store: "https://uor-foundation.github.io/prism-app-store/",
  index: "0".repeat(64),
  feature: 1,
  apps: [{ name: app.name, owner: "UOR Foundation", line: "A pick for the keyboard journey", category: "Utilities", live: "https://example.org/journey/", holo: { sha256: app.id, url: "https://example.org/journey.holo" }, external: false, cover: null, icon: null }],
};
const types = {
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".wasm": "application/wasm",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".html": "text/html",
};
const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  const relative = decodeURIComponent(url.pathname).replace(/^\/foundry\//, "");
  let file = path.resolve(root, relative);
  if (
    (file !== path.resolve(root) && !file.startsWith(root)) ||
    relative.split("/").includes("..")
  ) {
    res.writeHead(404);
    res.end();
    return;
  }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
  if (!fs.existsSync(file) && !path.extname(file)) file = path.join(root, "index.html");
  if (!fs.existsSync(file)) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.setHeader("content-type", types[path.extname(file)] || "application/octet-stream");
  res.setHeader("cache-control", "no-store");
  res.end(fs.readFileSync(file));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}/foundry/`,
  origin = new URL(base).origin;
const executablePath =
  process.env.CHROME_BIN ||
  ["/usr/bin/chromium", "/usr/bin/google-chrome"].find((file) => fs.existsSync(file));
let browser;
try {
  browser = await chromium.launch({ executablePath, headless: true, args: ["--no-sandbox"] });
  const context = await browser.newContext({ serviceWorkers: "block" });
  await context.route("**/*", (route) => {
    const url = route.request().url();
    if (url === featuredList) return route.fulfill({ contentType: "application/json", body: JSON.stringify(storeList) });
    return new URL(url).origin === origin ? route.continue() : route.abort();
  });
  const page = await context.newPage(),
    errors = [],
    popups = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("popup", (popup) => popups.push(popup.url()));
  const opened = () => new URL(page.url()).searchParams.get("app") === app.id;
  await page.goto(base);
  const card = page.getByTestId(`app-showcase-card-${app.name}`);
  const keep = card.getByRole("button", { name: `Bookmark ${app.name}`, exact: true });
  const composer = page.locator('[data-testid="home-chat-input-container"] [role="textbox"]');
  await card.waitFor();
  await composer.waitFor();
  const before = await composer.innerText();
  const bookmarkKey = `featured:${app.id}`;
  const bookmarks = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem("foundry:bookmarks") ?? "[]"));
  let bookmarkOpens = 0,
    cardOpens = 0;
  for (const key of ["Enter", "Space"]) {
    for (const chosen of [true, false]) {
      await keep.focus();
      assert.equal(await keep.evaluate((element) => document.activeElement === element), true);
      await keep.press(key);
      bookmarkOpens += opened() ? 1 : 0;
      assert.equal(bookmarkOpens, 0, `Bookmark ${key} opened the card`);
      await page.waitForFunction(
        ({ name, chosen }) =>
          document
            .querySelector(`button[aria-label="Bookmark ${name}"]`)
            ?.getAttribute("aria-pressed") === String(chosen),
        { name: app.name, chosen },
      );
      assert.equal(await keep.getAttribute("aria-pressed"), String(chosen));
      assert.deepEqual(await bookmarks(), chosen ? [bookmarkKey] : []);
      assert.equal(await composer.innerText(), before, "Bookmark changed the prompt");
      assert.equal(page.url(), base);
    }
  }
  // The card opens its pick in the App Store's window, once per key, and leaves the bookmarks alone.
  for (const key of ["Enter", "Space"]) {
    if (page.url() !== base) await page.goto(base);
    await card.waitFor();
    await card.focus();
    assert.equal(await card.evaluate((element) => document.activeElement === element), true);
    await card.press(key);
    await page.waitForURL((url) => url.pathname.endsWith("/store") && url.searchParams.get("app") === app.id);
    cardOpens++;
    assert.deepEqual(await bookmarks(), []);
  }
  await page.goto(base);
  await keep.waitFor();
  await keep.press("Enter");
  assert.deepEqual(await bookmarks(), [bookmarkKey]);
  assert.equal(page.url(), base, "Bookmark opened the card");
  await page.reload();
  await keep.waitFor();
  await page.waitForFunction(
    (name) =>
      document
        .querySelector(`button[aria-label="Bookmark ${name}"]`)
        ?.getAttribute("aria-pressed") === "true",
    app.name,
  );
  assert.equal(await keep.getAttribute("aria-pressed"), "true");
  await page.getByRole("button", { name: "Bookmarked", exact: true }).click();
  await keep.press("Space");
  assert.deepEqual(await bookmarks(), []);
  assert.equal(opened(), false, "Bookmark opened the card");
  await card.waitFor({ state: "hidden" });
  assert.deepEqual(popups, []);
  assert.deepEqual(errors, []);
  console.log(
    JSON.stringify({
      actualRenderer: true,
      nativeKeyboard: true,
      keys: ["Enter", "Space"],
      bookmarkOpens,
      cardOpens,
      repeatedToggle: true,
      persistedBookmark: true,
      savedCardRemoval: true,
      popups: 0,
      pageExceptions: 0,
    }),
  );
} finally {
  if (browser) await browser.close();
  await new Promise((resolve) => server.close(resolve));
}

// Foundry's own surfaces take the app's look from one place (shell/appearance.css): the approval dialogs,
// the notices while a request is open, and the tools in the sidebar. Each is built by the shell with an inline
// style of its own; these claims hold that the stylesheet still covers every one of them, from brand tokens.
//
//   node --test tools/shell_ui.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), "utf8");
const css = read("../shell/appearance.css");
const section = css.slice(css.indexOf("/* Foundry's own surfaces"));

test("every dialog the shell opens is a native dialog, which the one rule styles", () => {
  assert.ok(section.includes("dialog:not([data-slot]) {"), "the dialog rule is gone");
  for (const file of ["preview-permissions.mjs", "portable-build-permission.mjs", "discovery-ui.mjs", "interaction-ui.mjs"]) {
    const source = read("../shell/" + file);
    assert.match(source, /(element|el)\((document, ?)?['"]dialog['"]/, file + " no longer builds a native dialog: its surface is unstyled");
    assert.equal(/data-slot/.test(source), false, file + " sets data-slot, which takes it out of the rule");
  }
});

test("the approvals are told apart from other dialogs by their label, and their approval is the last button", () => {
  assert.ok(section.includes('dialog:not([data-slot])[aria-label^="Review"] button:last-of-type'));
  for (const [file, label, allow] of [["preview-permissions.mjs", "Review preview permissions", "Allow this preview"]]) {
    const source = read("../shell/" + file);
    assert.ok(source.includes(label), file + " lost its label");
    const deny = source.search(/Don't (send|allow)/), ok = source.lastIndexOf(allow);
    assert.ok(deny > 0 && ok > deny, file + ": the refusal is built before the approval, so the approval is last");
    assert.ok(/deny\.autofocus ?= ?true/.test(source), file + ": focus still starts on the refusal");
  }
});

test("open requests and the sidebar tools are covered, by the ids and labels the shell gives them", () => {
  assert.ok(section.includes("#foundry-shell-actions > button"));
  assert.ok(read("../shell/shell-action-dock.mjs").includes("dock.id='foundry-shell-actions'"));
  for (const id of ["foundry-preview-permissions", "foundry-interaction-applications", "foundry-application-discovery"]) assert.ok(section.includes("#" + id + "::before"), id + " has no mark");
});

test("the look comes from the brand's tokens: no colour of its own, in any theme", () => {
  const withoutMarks = section.replace(/url\("data:image\/svg\+xml[^"]*"\)/g, "");
  assert.equal(/#[0-9a-fA-F]{3,8}\b/.test(withoutMarks.replace(/#foundry-[a-z-]+/g, "")), false, "a literal colour is written in the section");
  for (const token of ["--popover", "--popover-foreground", "--muted-foreground", "--card", "--card-foreground", "--font-sans", "--font-mono", "--ring"]) assert.ok(section.includes("var(" + token + ")"), token);
  assert.ok(section.includes("@media (pointer: coarse)") && section.includes("prefers-reduced-motion"));
});

test("studio/experience: the workspace speaks the experience module's sentences (FA-93)", () => {
  const spec = read("../experience/src/FoundryExperience.lex.tex"), sidebar = read("../vendor/prism/hologram.screens/AppSidebar.tsx");
  const said = new Set([...sidebar.slice(sidebar.indexOf("const WORKSPACE_SAID"), sidebar.indexOf("function sayWorkspace")).matchAll(/[:=] "([^"]+)"/g)].map((m) => m[1]));
  assert.equal(said.size, 7, "the sidebar says other than the seven sentences");
  for (const words of said) assert.ok(spec.includes(words), words);
});

test("studio/experience: one account row at the foot, its menu, and Settings over the page", () => {
  const spec = read("../experience/src/FoundryExperience.lex.tex"), sidebar = read("../vendor/prism/hologram.screens/AppSidebar.tsx");
  for (const said of ["one row under a hairline", "a small chevron right beside it, then open space", "Every item opens something real; none is a promise", "890 pixels wide and 550 tall", "Control or Command with comma opens it from anywhere", "the sections run in one row above", "opens Dark, on a solid surface"]) assert.ok(spec.includes(said), said);
  const foot = sidebar.slice(sidebar.indexOf("<SidebarFooter"), sidebar.indexOf("</SidebarFooter>"));
  assert.ok(foot.includes('data-slot="account-bar"') && foot.includes('data-slot="account-trigger"') && foot.includes('data-slot="settings-trigger"'), "the foot is not one account row");
  // The chevron sits beside the name, and the open space is between the account and the gear.
  assert.ok(!/data-slot="account-trigger"[^>]*flex-1/.test(foot), "the account button stretches, pushing the chevron away from the name");
  assert.ok(!foot.includes("ml-auto size-"), "the chevron is pushed to the far end");
  assert.ok(/<\/DropdownMenu>\s*<span aria-hidden="true" className="flex-1/.test(foot), "no open space before the gear");
  // No stacked rows of links at the foot: Settings, Help and Prism ID live in the menu.
  assert.equal(/<Link to="\/settings">/.test(foot), false, "Settings is a stacked row again");
  for (const item of ["onSelect={openPrismId}", "onSelect={() => setHelpDialog({ open: true })}", "Devices and recovery", "onClick={openSettings}"]) assert.ok(foot.includes(item), item);
  assert.equal(foot.includes("onSelect={openSettings}"), false, "Settings is in the Prism ID menu as well as on the gear");
  // Settings over the page: centred kit Dialog, golden measures, opaque, upstream's own page and index.
  const overlay = sidebar.slice(sidebar.indexOf("function SettingsOverlay"), sidebar.indexOf("// The user's apps"));
  for (const token of ["h-[min(550px,85vh)] w-[min(890px,90vw)]", "w-[233px]", "bg-[color-mix(in_srgb,var(--popover)_97%,transparent)]!", 'lazy(() => import("@/pages/settings"))', "SETTINGS_SEARCH_INDEX", '[data-slot="card"][id]', "max-md:h-dvh"]) assert.ok(sidebar.includes(token), token);
  assert.ok(overlay.includes("display:none!important"), "the docked tools leak into every section");
  assert.ok(/e\.key === "," && \(e\.metaKey \|\| e\.ctrlKey\)/.test(sidebar), "no Control or Command with comma");
  // The overlay lives outside the Sidebar: on a phone the Sheet unmounts when closed and would take it along.
  assert.ok(sidebar.indexOf("<SettingsOverlay") > sidebar.indexOf("</Sidebar>"), "the overlay is inside the sidebar");
  assert.ok(sidebar.includes("{settingsOpen && <SettingsOverlay open onOpenChange={setSettingsOpen} />}"), "the overlay stays mounted on every screen while closed");
});

test("studio/experience: centred popups, golden measures, tools on Settings, a quiet Home", () => {
  // The preferences are a LexLean module of their own, outside the kernel's proof inputs.
  const spec = read("../experience/src/FoundryExperience.lex.tex");
  for (const name of ["oneLook", "popupsCentred", "goldenRatio", "questionAsNotification", "whyHowWhat", "sidebarIsNavigation", "toolsOnSettings", "homeAsksOneThing", "homeIsAWorkspace", "composerRow", "featuredCovers", "modelMenu", "appsOnDevice", "theaterInSidebar", "messengerInSidebar", "oneIdForApps", "theaterStage", "theaterDetails", "theaterUpNext", "theaterKeys", "workingLook", "accountBar", "textSize", "accountMenu", "settingsOverlay", "sidebarYours"]) assert.ok(spec.includes("name: " + name + ","), name);
  assert.equal(read("../../app/src/FoundrySpecification.lex.tex").includes("foundrySurfaceExperienceBoundary"), false, "a look-and-feel preference is back in the kernel's specification");
  for (const input of fs.readdirSync(new URL("../../app/src/", import.meta.url)).filter((n) => n.endsWith(".lex.tex"))) assert.equal(read("../../app/src/" + input).includes("FoundryExperience"), false, input + " reads the look-and-feel module, which makes it a kernel proof input");
  assert.ok(read("../../.github/workflows/studio.yml").includes("key: experience-check-v1-${{ hashFiles('studio/experience/**', 'prismpm.lock') }}"));
  for (const said of ["centred on the screen", "golden ratio, 1.618", "why, then how, then what", "plain words without technical jargon", "first card of the Settings page", "233 pixels wide", "the question alone, with no line under it", "he hero fills the first screen at every size", "the name in a serif italic", "one short scroll brings the whole row", "that room's golden section, 610 pixels, centred", "three chips centred under it on one line: two ideas", "Surprise me, which writes another into the box", "attach, then the model that will answer beside it", "the same pill as the model, with its name and a chevron", "Search, Featured, My apps and Bookmarked", "kept in this browser alone and never sent anywhere", "white light entering and leaving as a spectrum", "who made it under its name", "a tile in the brand's light carrying its initial", "golden section of the room above the floor", "rises from the bottom edge", "no app picker and no mode selector", "in one column at the right", "leads with one sentence that sums every app up", "opens on demand"]) assert.ok(spec.includes(said), said);
  // centred, across and down
  assert.match(section, /dialog:not\(\[data-slot\]\) \{\s*box-sizing: border-box !important; inset: 0 !important; margin: auto !important; height: fit-content !important;/);
  // 550 = 340 x phi wide, at most 61.8% tall; the card's spaces, tile and controls are on the series; text and title are in rem
  for (const measure of ['550px', 'max-height: 61.8vh', 'padding: 21px', 'border-radius: 13px', 'gap: 13px 8px', 'width: 34px; height: 34px', 'font: 600 1rem/1.3', 'font: 400 0.875rem/1.618', 'min-height: 34px', 'min-height: 44px']) assert.ok(section.includes(measure), measure);
  // the tools are a card of Settings, first in its column; the sidebar is 233 px; Home shows no app picker
  assert.ok(read('../shell/shell-action-dock.mjs').includes("document.querySelectorAll('div:has(> #general-settings)')"));
  assert.match(css, /#foundry-shell-actions { order: -1; }/);
  assert.ok(css.includes('[data-slot="sidebar-wrapper"] { --sidebar-width: 233px !important; }'));
  // one text size but titles, all in rem; Text size sets the root's, 14, 16 or 18 px, painted before the first frame
  assert.deepEqual([css.match(/font(-size)?:[^;]*\b\d+px/g), /data-slot="text-size"[^]*/.test(read("../vendor/prism/hologram.screens/AppSidebar.tsx")) && read("../vendor/prism/hologram.screens/AppSidebar.tsx").includes('[[14, "Small", 11], [16, "Default", 13], [18, "Large", 16]]'), read("../shell/index.html").includes('localStorage.getItem("foundry.text.v1")')], [null, true, true]);
  assert.ok(css.includes('[data-testid="home-chat-input-container"] [data-testid="home-app-selector"] { display: none !important; }'));
  assert.ok(css.includes('#setting-default-chat-mode { display: none !important; }'));
  assert.ok(css.includes('p:has(> [data-slot="home-wide"]) { display: none !important; }'), 'the line under the home question is shown');
  // Home is a workspace: the floor sits last, the hero takes the room above it and the ideas are one line.
  assert.match(css, /\[data-slot="home-stage"\] \{\s*flex: 0 0 auto; min-height: calc\(100% - 89px\);/, "the hero no longer fills the first screen with the floor peeking under it");
  // The box is the room's golden section, centred, and the ideas are centred under it.
  assert.ok(css.includes('[data-testid="home-chat-input-container"] { max-width: 610px !important; margin-inline: auto !important;'));
  assert.ok(css.includes("justify-content: safe center !important;"), "the ideas are not centred");
  // Three ideas, and no fourth chip asking for another three.
  const screens = read("../vendor/prism/hologram.screens.mjs");
  assert.ok(screens.includes('{t("moreIdeas")}'), "the chip the shell removes is no longer named");
  assert.ok(screens.includes("return shuffled.slice(0, 2);"), "the row offers other than two ideas");
  assert.ok(screens.includes('Build your ideas with <span data-slot="home-name">Prism</span>'), "the hero line changed");
  assert.match(css, /\[data-slot="home-name"\] \{\s*font-family: Georgia[^}]*font-style: italic;/);
  assert.equal(screens.split('data-slot="home-surprise"').length, 2, "Surprise me is written once, in the row");
  assert.ok(css.includes('[data-slot="home-suggestions"] > *:not([data-slot="home-surprise"]) { display: none !important; }'), "a phone keeps the ideas beside Surprise me");
  assert.equal(read("../vendor/prism/src/pages/home.tsx").includes("getRandomPrompts())}"), true);
  assert.ok(screens.includes('to: `import { Sparkles, Zap } from "lucide-react";`'), "the removed chip's icon is still imported");
  // The model sits beside attach, the three ways to ask beside send, and the toggle is drawn from tokens.
  assert.ok(css.includes('[data-testid="model-picker"] { grid-column: 2; justify-self: start; }'));
  assert.ok(css.includes('[data-slot="chat-mode"] { grid-row: var(--controls); grid-column: 3; justify-self: end;'));
  const selector = read("../vendor/prism/hologram.ChatModeSelector.tsx");
  assert.ok(selector.includes('data-slot="chat-mode-toggle"') && selector.includes("DropdownMenuTrigger"));
  assert.ok(selector.includes('aria-hidden="true"') && selector.includes("tabIndex={-1}"), "the toggle is a second voice beside the select");
  assert.ok(selector.includes("chatModeCatalog.modes.map"), "the toggle names its own modes instead of the catalogue's");
  // The two controls are one pair: the same pill, the same two-line rows.
  const model = read("../vendor/prism/hologram.ModelPicker.tsx");
  const pill = 'className="inline-flex h-8 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border border-border/70';
  assert.ok(selector.includes(pill) && model.includes(pill.replace("h-8 cursor-pointer", "h-8 max-w-[240px] cursor-pointer")));
  assert.ok(selector.includes('className="w-72 p-1.5"') && model.includes('className="w-72 p-1.5"'));
  // Before the first app, the floor holds the gallery's templates rather than nothing.
  const floor = read("../vendor/prism/hologram.screens/FeaturedAppShowcase.tsx");
  assert.ok(floor.includes("featuredOnHome") && floor.includes("Browse all"));
  // Featured is the App Store's Discover picks, read from the list the store publishes, with no presets of its own
  // (featured_apps.test.mjs reads that list); the floor shows the first four and opens each in the App Store.
  const preset = read("../shell/featured-apps.mjs");
  assert.equal(/\bid: "|idea: "/.test(preset), false, "the floor keeps preset apps of its own beside the store's");
  assert.ok(preset.includes("export const featuredOnHome = 4;"), "the floor shows other than four of them");
  assert.ok(floor.includes("slice(0, featuredOnHome)") && floor.includes("loadFeatured()"), "the floor no longer reads the store's list");
  assert.equal(floor.includes("Coming soon"), false, "a featured card still waits for a link");
  assert.ok(floor.includes('navigate({ to: "/store", search: { app: app.holo } as never })'), "a featured app no longer opens in the App Store");
  assert.ok(spec.includes("read from the list the store publishes beside itself"), "the spec no longer says where Featured comes from");
  // Four ways to look at the floor, and a star that keeps a card, in this browser alone.
  for (const label of ["<span>Search</span>", '"featured", "Featured"', '"mine", "My apps"', '"saved", "Bookmarked"']) assert.ok(floor.includes(label), label);
  assert.ok(floor.includes('const BOOKMARKS = "foundry:bookmarks"') && floor.includes("window.localStorage"));
  assert.equal(/fetch\(|https?:\/\//.test(floor), false, "the floor reaches the network");
  assert.match(css, /\[data-slot="home-featured-views"\] \{[^}]*border-radius: 999px;/);
  // The row fills the floor: even columns, four wide and two narrow, with no card keeping a width of its own.
  assert.match(css, /\[data-slot="home-featured"\] \[role="region"\] \{\s*display: grid !important; grid-template-columns: repeat\(4, minmax\(0, 1fr\)\);/);
  assert.ok(css.includes("@media (max-width: 1023px) { [data-slot=\"home-featured\"] [role=\"region\"] { grid-template-columns: repeat(2, minmax(0, 1fr)); } }"));
  assert.equal(/\[role="region"\] > \* \{ width: \d+px/.test(css), false, "a card still keeps a width of its own");
  assert.ok(css.includes('[data-slot="home-featured-keep"][data-chosen] { opacity: 1;'), "a kept card does not stay lit");
  assert.equal(/https?:\/\//.test(floor), false, "the floor fetches something");
  assert.ok(floor.includes("<svg viewBox=\"0 0 288 144\""), "a cover is no longer drawn here");
  assert.ok(read("../vendor/prism/hologram.screens.mjs").includes('"src/components/FeaturedAppShowcase.tsx": "hologram.screens/FeaturedAppShowcase.tsx"'));
  // A card without a cover is still a card: the tile and its initial are drawn, and a real cover fills it.
  assert.ok(css.includes('[data-slot="home-featured"] [role="region"] button img { object-fit: cover !important;'));
  // The hero keeps the golden section at every height, and grows as one piece in a larger room.
  assert.equal(css.includes("max-height: 233px"), false, "the room under the hero is capped again, so the hero sinks on a tall window");
  assert.ok(css.includes('[data-slot="home-stage"] > div { zoom: var(--hero-scale, 1); }'), "the hero no longer grows with the room");
  assert.ok(css.includes("max-width: min(92%, calc(987px * var(--hero-scale, 1)))"), "the room's width no longer grows with the hero");
  const look = read("../shell/appearance.js");
  assert.ok(look.includes("const HERO_ROOM = { width: 1060, height: 791 };") && look.includes("Math.min(Math.max(Math.min(room.clientWidth / HERO_ROOM.width, room.clientHeight / HERO_ROOM.height), 1), 2.618)"), "the hero's scale is not the room's smaller proportion, from 1 to the ratio squared");
  assert.ok(spec.includes("grows as one piece, by the smaller of the room's two proportions"), "the spec no longer says how the hero grows");
  // The build screen changes its page on every edit: the hero is looked for on a route change, never by watching the page.
  assert.equal(/observe\(root, \{ childList: true, subtree: true \}\)/.test(look), false, "the whole page is watched for the hero, which slows every edit on the build screen");
  assert.ok(look.includes("routed(); watchHero();"), "the hero is not looked for when the route changes");
  assert.ok(css.includes("flex-wrap: nowrap !important"), "the ideas still wrap into a block");
  // On a phone home is one screen: the floor is hidden there and only there, and the page cannot scroll.
  const phoneHome = /@media \(max-width: 767px\) \{\s*\[data-slot="home-featured"\] \{ display: none !important; \}\s*#layout-main-content-container:has\(\[data-slot="home-page"\]\) \{ overflow: hidden !important; \}/;
  assert.match(css, phoneHome, "home shows the floor or scrolls on a phone");
  assert.equal(/\[data-slot="home-featured"\]\s*\{[^}]*display:\s*none/.test(css.replace(phoneHome, "")), false, "the floor is hidden on a wide screen");
  assert.ok(css.includes("min-width: 768px") && css.includes("max-width: 767px"), "the home rules answer only one width");
  const mode = read('../vendor/prism/hologram.ChatModeSelector.tsx');
  assert.ok(mode.includes('tabIndex={-1}') && mode.includes('pointer-events-none absolute left-0 top-0 h-px w-px opacity-0'));
});

test("each approval explains why, then how, then what, in plain words, and still states what must be disclosed", () => {
  const preview = read("../shell/preview-permissions.mjs");
  // why comes first in each
  for (const [source, why, what] of [[preview, "The preview runs your app's code", "You are approving this one version"]]) {
    assert.ok(source.indexOf(why) > 0 && source.indexOf(what) > source.indexOf(why), why);
  }
  // the facts the approval boundaries require
  for (const fact of ["disclosure.source", "disclosure.endpoints", "IP address", "Preview permissions", "cannot take back"]) assert.ok(preview.includes(fact), fact);
  // no jargon left in the words a person reads
  for (const source of [preview]) for (const word of ["UTF-8", "module prefixes", "Credential:", "bounded retries", "aborts", "executes generated code"]) assert.equal(source.includes(word), false, word);
});


test("home: Featured reads the App Store's own list, as the store wrote it, and refuses any other", async () => {
  const { featuredList, readFeatured, loadFeatured } = await import("../shell/featured-apps.mjs");
  const sha = "c3".repeat(32), mark = "data:image/svg+xml,%3Csvg%2F%3E";
  const pick = { name: "EchoBraid", owner: "Casey-allard", line: "A learning companion", category: "Education", live: "https://casey-allard.github.io/EchoBraid/", holo: { sha256: sha }, external: false, cover: `covers/${sha}.jpg`, icon: mark };
  const game = { ...pick, name: "Serpent", live: "https://afflom.github.io/prism-serpent/", holo: null, external: true, cover: null };
  const list = (apps) => ({ spec: "prism-app-store/featured/1", apps });
  assert.equal(featuredList, "https://uor-foundation.github.io/prism-app-store/featured.json");
  const [serpent, echo] = readFeatured(list([game, pick]));
  assert.deepEqual(echo, { id: sha, name: "EchoBraid", by: "Casey-allard", sentence: "A learning companion", tag: "Education", hue: 0xc3c3 % 360, holo: sha, url: pick.live, verified: true, cover: `https://uor-foundation.github.io/prism-app-store/covers/${sha}.jpg` });
  assert.deepEqual([serpent.holo, serpent.verified, serpent.cover, serpent.id], [null, false, mark, `site:${game.live}`], "an unverified game opens its own site and shows the store's mark");
  for (const bad of [null, { ...list([pick]), spec: "prism-app-store/featured/2" }, list("apps"), list([{ ...pick, live: "http://x.org/" }]), list([{ ...pick, live: "javascript:alert(1)" }]), list([{ ...pick, holo: { sha256: "no" } }]), list([{ ...pick, cover: "../evil.jpg" }]), list([{ ...pick, icon: "data:text/html,x" }]), list([{ ...pick, name: "" }])])
    assert.throws(() => readFeatured(bad), /featured list refused/, JSON.stringify(bad));
  let asked = 0;
  await assert.rejects(loadFeatured(async () => (asked++, { ok: false, status: 404, json: async () => ({}) })), /refused: 404/);
  const serve = async (url) => (asked++, assert.equal(url, featuredList), { ok: true, json: async () => list([pick]) });
  assert.equal(await loadFeatured(serve), await loadFeatured(serve), "the list is read again on every look");
  assert.equal(asked, 2, "a failed read is kept, or a good one is not");
});

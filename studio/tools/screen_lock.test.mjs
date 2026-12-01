// FA-99: the screen lock in host.js, lifted as written and run against a stand-in kernel that records each `lock ` request, a
// stand-in authenticator that signs real WebAuthn assertions with a P-256 key, and a minimal DOM. What the kernel decides is
// FA-98's (ScreenLockProofs); this holds the shell to its duties: the facts it reads from an assertion, nothing unlocked
// without the kernel's unlocked, the passkey bound to the Prism ID, the lock kept across a reload, and the visitor's theme.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {test} from 'node:test';
const host = fs.readFileSync(new URL('../shell/host.js', import.meta.url), 'utf8'), code = host.slice(host.indexOf('self.__foundryLock = (() => {'));
const {subtle} = globalThis.crypto, P256 = {name: 'ECDSA', namedCurve: 'P-256'}, enc = new TextEncoder(), origin = 'https://foundry.example';
const words = (line) => line.slice(5).match(/.{8}/g).map((w) => Buffer.from(w, 'hex').readUInt32LE()), sha = async (b) => new Uint8Array(await subtle.digest('SHA-256', b)), tick = () => new Promise((r) => setTimeout(r, 20));
// WebCrypto signs r || s; an authenticator answers DER.
const der = (raw) => { const int = (b) => { let i = 0; while (i < 31 && b[i] === 0) i++; b = b.slice(i); return b[0] & 0x80 ? [0, ...b] : [...b]; }; const r = int(raw.slice(0, 32)), s = int(raw.slice(32)); return Uint8Array.from([0x30, r.length + s.length + 4, 2, r.length, ...r, 2, s.length, ...s]); };
function element(dataset = {}) { return {dataset, textContent: '', inert: false, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, focus() {}, classList: {s: new Set(), add(c) { this.s.add(c); }, remove(c) { this.s.delete(c); }, contains(c) { return this.s.has(c); }}, listeners: {}, addEventListener(t, f) { this.listeners[t] = f; }, showModal() { this.open = true; }}; }
async function run({answers = (w) => (w[1] === 2 ? (w.slice(2).every((x) => x === 1) ? 'unlocked' : 'unlockAssertionInvalid') : 'locked'), prism = 'prism-abc123', stored = {}, flag = null} = {}) {
  const authenticator = await subtle.generateKey(P256, true, ['sign', 'verify']), spki = await subtle.exportKey('spki', authenticator.publicKey), asked = [], store = new Map(Object.entries(stored)), created = [], intervals = [], local = new Map(flag ? [['foundry:locked', flag]] : []);
  const nodes = {}, themes = ['immersive', 'dark', 'light'].map((t) => element({theme: t})), events = [], page = {holoPalette: 'dark', holoImmersive: 'off'};
  const root = {set innerHTML(v) { this.html = v; }, querySelector: (s) => (s.startsWith('[data-theme=') ? themes.find((e) => s.includes(`"${e.dataset.theme}"`)) : (nodes[s] ??= element())), querySelectorAll: () => themes};
  let mounted = null, tamper = (a) => a;
  const credentials = {create: async ({publicKey}) => (created.push(publicKey), {rawId: enc.encode('cred-1').buffer, response: {getPublicKey: () => spki}}), get: async ({publicKey}) => {
    const client = enc.encode(JSON.stringify({type: 'webauthn.get', challenge: Buffer.from(publicKey.challenge).toString('base64url'), origin})), data = Uint8Array.from([...(await sha(enc.encode(publicKey.rpId))), 0x05, 0, 0, 0, 1]);
    const sig = new Uint8Array(await subtle.sign({name: 'ECDSA', hash: 'SHA-256'}, authenticator.privateKey, Uint8Array.from([...data, ...(await sha(client))])));
    return tamper({rawId: enc.encode('cred-1').buffer, response: {authenticatorData: data.buffer, clientDataJSON: client.buffer, signature: der(sig).buffer}});
  }};
  const sandbox = {self: {}, kernelReady: Promise.resolve({ask: async (l) => (asked.push(words(l)), answers(words(l)))}), inference: {prismFrame: async () => ({account: {id: prism}, details: async () => ({name: 'Ilya'})})},
    get: async (_, k) => store.get(k), put: async (_, k, v) => store.set(k, structuredClone(v)), enc, dec: new TextDecoder(), crypto: globalThis.crypto, btoa, atob, JSON, Date, Math, Uint8Array, String, Promise, Intl,
    navigator: {userAgent: 'Windows', credentials}, location: {hostname: 'foundry.example', origin}, localStorage: {getItem: (k) => local.get(k) ?? null, setItem: (k, v) => local.set(k, v), removeItem: (k) => local.delete(k)},
    document: {createElement: () => ({attachShadow: () => root, remove() { mounted = null; }}), documentElement: {dataset: page, append: (h) => { mounted = h; }}},
    addEventListener: () => {}, dispatchEvent: (e) => { events.push([e.type, e.detail]); if (e.type === 'foundry:appearance') Object.assign(page, {holoImmersive: e.detail === 'immersive' ? 'on' : 'off', holoPalette: e.detail === 'light' ? 'light' : 'dark'}); }, CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail; } }, Event: class { constructor(type) { this.type = type; } }, setInterval: (f) => (intervals.push(f), intervals.length), clearInterval: () => {}, setTimeout: (f) => setTimeout(f, 0)};
  vm.runInNewContext(code, sandbox); await tick();
  return {lock: sandbox.self.__foundryLock, asked, store, created, intervals, local, nodes, themes, events, mounted: () => !!mounted, note: () => nodes['.note']?.textContent, setTamper: (f) => { tamper = f; }};
}
const reveal = async (t) => { t.nodes.dialog.listeners.pointerup({target: t.nodes.dialog}); await tick(); await tick(); }, retry = async (t) => { t.nodes['.go'].listeners.click(); await tick(); await tick(); };
test('Lock binds a platform passkey to the Prism ID, keeps its record, and shows the modal locked screen (FA-99)', async () => {
  const t = await run();
  assert.deepEqual([await t.lock.ready, await t.lock.lock()], [true, true]);
  const made = t.created[0], rec = t.store.get('lock:passkey');
  assert.deepEqual([made.authenticatorSelection.authenticatorAttachment, made.authenticatorSelection.userVerification, Buffer.from(made.user.id).toString(), made.user.displayName], ['platform', 'required', 'prism-abc123', 'Ilya']);
  assert.deepEqual([rec.prism, rec.id, t.asked.slice(0, 2)], ['prism-abc123', Buffer.from('cred-1').toString('base64url'), [[1, 0], [1, 0]]]);
  assert.ok(t.mounted() && t.nodes.dialog.open && t.local.get('foundry:locked') === '1');
});
test('a fresh assertion by that passkey reaches the kernel as six yes facts, and only unlocked opens the screen (FA-99)', async () => {
  const t = await run();
  await t.lock.lock(); await reveal(t); await new Promise((r) => setTimeout(r, 50));
  assert.deepEqual(t.asked.at(-1), [1, 2, 1, 1, 1, 1, 1, 1]);
  assert.ok(!t.mounted() && !t.local.has('foundry:locked'));
});
test('a forged signature, another Prism ID, an unverified person or a replayed challenge is passed as such, and stays locked (FA-99)', async () => {
  const t = await run();
  let old = null;
  await t.lock.lock();
  t.setTamper((a) => { old = a; return {...a, response: {...a.response, signature: der(new Uint8Array(64).fill(7)).buffer}}; });
  await reveal(t);
  assert.deepEqual([t.asked.at(-1), t.mounted(), t.note()], [[1, 2, 1, 1, 1, 1, 0, 1], true, "That passkey's signature did not check. Try again."]);
  t.setTamper((a) => { const d = new Uint8Array(a.response.authenticatorData); d[32] = 0x01; return {...a, response: {...a.response, authenticatorData: d.buffer}}; });
  await retry(t);
  assert.deepEqual(t.asked.at(-1).slice(2, 5), [1, 1, 0]);
  t.setTamper(() => old);
  await retry(t);
  assert.equal(t.asked.at(-1)[5], 0, 'an assertion for an earlier challenge is not this lock\'s');
  const other = await run({prism: 'prism-other', stored: {'lock:passkey': t.store.get('lock:passkey')}, flag: '1'});
  await reveal(other);
  assert.deepEqual([other.asked.at(-1)[2], other.mounted()], [0, true]);
});
test('a kernel with no lock answer offers no Lock, and a reload while locked shows the locked screen (FA-99)', async () => {
  const none = await run({answers: () => null}), reloaded = await run({flag: '1', answers: () => null});
  assert.deepEqual([await none.lock.ready, await none.lock.lock(), none.mounted(), none.created.length], [false, false, false, 0]);
  assert.ok(reloaded.mounted() && reloaded.nodes.dialog.open);
  await reveal(reloaded);
  assert.equal(reloaded.mounted(), true, 'a kernel that cannot decide leaves the screen locked');
});
test('idle time is asked of the kernel, and its locked shows the locked screen (FA-99)', async () => {
  let idle = 'awake';
  const t = await run({answers: (w) => (w[1] === 1 ? idle : 'locked'), stored: {'lock:passkey': {prism: 'prism-abc123', id: 'x', spki: 'y'}}});
  await t.intervals.at(-1)(); await tick();
  assert.deepEqual([t.asked.at(-1), t.mounted()], [[1, 1, 0], false]);
  idle = 'locked';
  await t.intervals.at(-1)(); await tick();
  assert.ok(t.mounted() && t.nodes.dialog.open);
});
test('the look is chosen on the locked screen through Appearance without unlocking, and the kept one comes back (FA-99)', async () => {
  const kept = {palette: 'light', immersive: false, wallpaper: 'wallpapers/alps.jpg'}, t = await run({stored: {'ui:appearance': kept}});
  let stopped = false;
  assert.deepEqual([JSON.parse(t.local.get('holo.theme.v1')), t.events.find((e) => e[0] === 'foundry:appearance-state')], [{look: 3, ...kept}, ['foundry:appearance-state', kept]], 'the kept look is restored');
  await t.lock.lock();
  assert.equal(t.themes[1].attrs['aria-checked'], 'true');
  t.nodes['.menu'].inert = true; // as the markup starts it
  t.nodes['.pick'].listeners.click();
  assert.equal(t.nodes['.menu'].inert, false);
  t.themes[0].listeners.click();
  assert.deepEqual([t.events.at(-1), t.nodes.dialog.dataset.look, t.nodes['.menu'].inert, t.themes[0].attrs['aria-checked'], t.nodes['.clock'].inert], [['foundry:appearance', 'immersive'], 'immersive', true, 'true', false]);
  t.nodes['.theme'].listeners.pointerup({stopPropagation: () => { stopped = true; }});
  assert.ok(stopped, 'a press on the selector does not reach the screen, so it does not unlock');
});

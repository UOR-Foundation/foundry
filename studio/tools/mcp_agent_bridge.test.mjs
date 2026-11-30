// FA-97: the adapter in host.js that lets an agent act through foundry-mcp-bridge. It is lifted from host.js as written and
// run against a stand-in bridge with real P-256 keys and a stand-in kernel that records each `grant ` request. What the kernel
// decides is FA-96's (ToolGrantProofs); this holds the adapter to its duties: the facts it passes, nothing run without ok, every
// answer signed by the key the bridge pins.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {test} from 'node:test';
const host = fs.readFileSync(new URL('../shell/host.js', import.meta.url), 'utf8');
const adapter = host.slice(host.indexOf('const MCP_TOOLS = '), host.indexOf('})().catch(() => {});', host.indexOf('const MCP_TOOLS = ')) + 21);
const {subtle} = globalThis.crypto, P256 = {name: 'ECDSA', namedCurve: 'P-256'}, SHA = {name: 'ECDSA', hash: 'SHA-256'};
const canon = (v) => Array.isArray(v) ? `[${v.map(canon).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}` : JSON.stringify(v ?? null);
const bytes = (kind, body) => new TextEncoder().encode(`foundry/mcp-bridge/1\n${kind}\n${canon(body)}`), b64u = (b) => Buffer.from(b).toString('base64url');
const words = (line) => line.slice(6).match(/.{8}/g).map((w) => Buffer.from(w, 'hex').readUInt32LE());
const tick = () => new Promise((r) => setTimeout(r, 20));
async function run({answers = () => 'ok', consent = [true, false], online = true, hash = '#mcp'} = {}) {
  const bridge = await subtle.generateKey(P256, true, ['sign', 'verify']), store = new Map(), asked = [], ran = [], sent = [];
  const handlers = new Map([['list-apps', async () => (ran.push('list-apps'), {apps: [{id: 1, createdAt: new Date(0)}]})], ['holo:publish', async (a) => (ran.push('publish'), a)]]);
  let socket, last;
  class WebSocket { constructor(url) { assert.equal(url, 'ws://127.0.0.1:7357'); socket = this; } send(d) { sent.push(JSON.parse(d)); } close() { this.closed = true; } }
  const sandbox = {handlers, location: {hash}, WebSocket, crypto: globalThis.crypto, enc: new TextEncoder(), btoa, atob, confirm: () => consent.shift(), navigator: {onLine: online}, JSON, Date, Math, Map, Uint8Array, String,
    keys: async () => [...store.keys()], get: async (_, k) => store.get(k), put: async (_, k, v) => store.set(k, structuredClone(v)), kernelReady: Promise.resolve({ask: async (l) => (asked.push(words(l)), answers(words(l)))}),
    inference: {workspace: async () => {}, prismFrame: async () => ({account: {expires: Date.now() + 60000}}), tell: () => {}}};
  vm.runInNewContext(adapter, sandbox); await tick(); await tick();
  socket.onmessage({data: JSON.stringify({t: 'key', key: b64u(await subtle.exportKey('raw', bridge.publicKey))})}); await tick(); await tick();
  const call = async (tool, args = {}, edit = (b) => b, tamper = (m) => m) => { const body = edit({id: String(asked.length), tool, args, nonce: crypto.randomUUID().replace(/-/g, ''), at: Date.now()}); socket.onmessage({data: (last = JSON.stringify(tamper({t: 'call', ...body, sig: b64u(await subtle.sign(SHA, bridge.privateKey, bytes('call', {id: body.id, tool: body.tool, args: body.args, nonce: body.nonce, at: body.at})))})))}); await tick(); await tick(); return sent.at(-1); };
  const replay = async () => { socket.onmessage({data: last}); await tick(); await tick(); return sent.at(-1); };
  return {store, asked, ran, sent, socket, call, replay};
}
test('a consented grant is asked of the kernel, kept, and the hello is signed by the pinned page key (FA-97)', async () => {
  const {store, asked, sent} = await run();
  assert.deepEqual(asked[0], [1, 1, 1, 1, 1, 1]);
  const mine = store.get('mcp:key'), grant = [...store].find(([k]) => k.startsWith('mcp:grant:'))[1], hello = sent[0];
  assert.deepEqual([grant.allowed, grant.revoked, grant.tools.length], [1, false, 6]);
  const key = await subtle.importKey('raw', Buffer.from(mine.raw, 'base64url'), P256, false, ['verify']);
  assert.ok(await subtle.verify(SHA, key, Buffer.from(hello.sig, 'base64url'), bytes('hello', {tabKey: hello.tabKey, bridge: hello.bridge, nonce: hello.nonce, at: hello.at})));
});
test('a declined grant is refused by the kernel and nothing is kept (FA-97)', async () => {
  const {store, asked, socket} = await run({consent: [false], answers: (w) => w[1] === 1 && w[4] !== 1 ? 'grantWithoutConsent' : 'ok'});
  assert.deepEqual(asked[0], [1, 1, 1, 1, 0, 1]);
  assert.ok(socket.closed && ![...store.keys()].some((k) => k.startsWith('mcp:grant:')));
});
test('a call runs only on the kernel\'s ok, with the facts the adapter established, and its answer is signed (FA-97)', async () => {
  const {asked, ran, call, store} = await run({answers: (w) => w[1] === 0 && w[7] === 5 ? 'effectBeyondGrant' : 'ok'});
  const listed = await call('foundry_list_apps');
  assert.deepEqual(asked.at(-1), [1, 0, 1, 1, 1, 1, 1, 0, 1, 0]);
  assert.deepEqual([listed.ok, listed.content.apps[0].createdAt], [true, new Date(0).toISOString()]);
  const key = await subtle.importKey('raw', Buffer.from(store.get('mcp:key').raw, 'base64url'), P256, false, ['verify']);
  assert.ok(await subtle.verify(SHA, key, Buffer.from(listed.sig, 'base64url'), bytes('result', {id: listed.id, call: listed.call, ok: listed.ok, content: listed.content, reason: listed.reason})));
  const published = await call('foundry_publish', {app: 1});
  assert.deepEqual([published.ok, published.reason, ran], [false, 'effectBeyondGrant', ['list-apps']]);
});
test('a forged, replayed or unknown call reaches the kernel as unsigned or unknown, and runs nothing (FA-97)', async () => {
  const {asked, ran, call, replay} = await run({answers: (w) => w[4] !== 1 ? 'callUnsigned' : w[7] === 9 ? 'effectBeyondGrant' : 'ok'});
  assert.deepEqual([(await call('foundry_list_apps')).ok, (await replay()).reason, ran.length], [true, 'callUnsigned', 1]);
  ran.length = 0;
  assert.equal((await call('foundry_list_apps', {}, (b) => b, (m) => ({...m, args: {x: 1}}))).reason, 'callUnsigned');
  const stale = await call('foundry_list_apps', {}, (b) => ({...b, at: b.at - 120000}));
  assert.deepEqual([stale.reason, asked.at(-1)[4], (await call('foundry_delete_everything')).reason, asked.at(-1)[7], ran], ['callUnsigned', 0, 'effectBeyondGrant', 9, []]);
});
test('offline, the kernel is told so (FA-97)', async () => {
  const {asked, call} = await run({online: false});
  await call('foundry_list_apps');
  assert.equal(asked.at(-1)[9], 1);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createWorker } from '../src/worker.mjs';
const env = { GEMINI_API_KEY: 'test-secret', GEMINI_FREE_TIER_ONLY: 'true', ASSETS: { fetch: () => new Response('asset') } };
const payload = { answer: 'I hear your concern and will publish a plan.', prompt: 'How can voters trust you?', context: 'Fictional campaign' };
const request = (body = payload) => new Request('https://game.test/api/judge', { method: 'POST', headers: { Origin: 'https://game.test', 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const grade = { relevance: 4, acknowledgment: 2, action: 2, clarity: 2, insult: false, feedback: 'Clear and specific.' };
const generated = g => Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(g) }] } }] });
test('valid Gemini grades keep the existing bounded score contract and key stays server-side', async () => {
 const worker = createWorker(async (url, init) => { assert.match(url, /gemini-4-hydrogen:generateContent$/); assert.equal(init.headers['x-goog-api-key'], 'test-secret'); assert.equal(JSON.parse(init.body).tools, undefined); return generated(grade); });
 const body = await (await worker.fetch(request(), env)).json();
 assert.equal(body.mode, 'gemini'); assert.equal(body.result.score, 10); assert.equal(body.result.axes.length, 4); assert.ok(!JSON.stringify(body).includes('test-secret'));
});
test('quota exhaustion falls back and pauses further API calls', async () => {
 let calls = 0; const worker = createWorker(async () => { calls++; return new Response('', { status: 429, headers: { 'Retry-After': '120' } }); });
 for (let i = 0; i < 2; i++) { const body = await (await worker.fetch(request(), env)).json(); assert.equal(body.mode, 'legacy'); assert.equal(body.reason, 'quota'); }
 assert.equal(calls, 1);
});
test('missing configuration never calls Google', async () => {
 const worker = createWorker(() => { throw Error('must not call'); });
 assert.equal((await (await worker.fetch(request(), {})).json()).reason, 'not_configured');
 assert.equal((await (await worker.fetch(request(), { GEMINI_API_KEY: 'key' })).json()).reason, 'not_configured');
});
test('timeouts, upstream failures, blocked and malformed grades all fall back', async () => {
 for (const upstream of [async () => { throw Error('timeout'); }, async () => new Response('', { status: 503 }), async () => Response.json({ candidates: [] }), async () => generated({ ...grade, relevance: 999 }), async () => generated({ ...grade, feedback: '' })]) {
  assert.equal((await (await createWorker(upstream).fetch(request(), env)).json()).mode, 'legacy');
 }
});
test('bad input and foreign origins cannot spend quota; static assets still work', async () => {
 const worker = createWorker(() => { throw Error('must not call'); });
 assert.equal((await worker.fetch(request({ ...payload, answer: 'short' }), env)).status, 400);
 const foreign = request(); foreign.headers.set('Origin', 'https://elsewhere.test');
 assert.equal((await worker.fetch(foreign, env)).status, 403);
 assert.equal(await (await worker.fetch(new Request('https://game.test/'), env)).text(), 'asset');
});
function client(fetch) {
 const nodes = new Map();
 const document = { querySelector(s) { if (!nodes.has(s)) nodes.set(s, { value: payload.answer, after() {}, setAttribute() {} }); return nodes.get(s); }, createElement() { return { setAttribute() {} }; } };
 const storage = { getItem() { return null; }, setItem() {} };
 const ctx = vm.createContext({ document, localStorage: storage, sessionStorage: storage, fetch, AbortSignal, console });
 vm.runInContext(readFileSync(new URL('../road-to-270/dist/game.js', import.meta.url), 'utf8').replace(/render\(\);\s*$/, ''), ctx);
 vm.runInContext(`render=()=>{};save=()=>{};g={...fresh(),screen:3,selected:'MI',money:10,actions:3,trust:50,power:1,local:{},field:{},log:[],round:1};g.encounter={type:'rally',state:'MI',issue:0,title:'Test',prompt:'Trust?',keys:['trust'],phase:'answer'};`, ctx);
 return ctx;
}
test('client quota fallback shows notice, scores the same answer and spends exactly one action', async () => {
 let calls = 0;
 const ctx = client(async () => { calls++; return Response.json({ mode: 'legacy', reason: 'quota', retryAfter: 60 }); });
 const expected = vm.runInContext('practiceJudge(document.querySelector("#encounterAnswer").value,g.encounter).score', ctx);
 await vm.runInContext('Promise.all([judgeEncounter(),judgeEncounter()])', ctx);
 assert.equal(vm.runInContext('g.encounter.feedback.score', ctx), expected);
 assert.equal(vm.runInContext('g.actions', ctx), 2);
 assert.equal(vm.runInContext('g.money', ctx), 8.5);
 assert.equal(vm.runInContext('g.encounter.phase', ctx), 'result');
 assert.match(vm.runInContext('document.querySelector("#judgeNotice").textContent', ctx), /free usage limit/);
 assert.equal(calls, 1);
});
test('client applies Gemini score; cancelled encounters never spend actions after response arrives', async () => {
 const result = { score: 9, source: 'Gemini', feedback: 'Clear.', axes: [['Relevance', 3, 4], ['Acknowledgment', 2, 2], ['Action', 2, 2], ['Development', 2, 2]], insult: 0 };
 const ctx = client(async () => Response.json({ mode: 'gemini', result }));
 await vm.runInContext('judgeEncounter()', ctx);
 assert.equal(vm.runInContext('g.encounter.feedback.score', ctx), 9);
 let finish;
 const cancelled = client(() => new Promise(resolve => { finish = resolve; }));
 const pending = vm.runInContext('judgeEncounter()', cancelled);
 vm.runInContext('g.encounter=null', cancelled);
 finish(Response.json({ mode: 'gemini', result })); await pending;
 assert.equal(vm.runInContext('g.actions', cancelled), 3);
});

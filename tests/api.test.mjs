import test from 'node:test';
import assert from 'node:assert/strict';
import { createStudyServer } from '../api/server.mjs';
import { WebSocket } from '../api/node_modules/ws/wrapper.mjs';
test('REST validation, filtering, CORS and WebSocket updates', async (t) => {
 const app = createStudyServer();
 await new Promise((resolve) => app.server.listen(0,'127.0.0.1',resolve));
 t.after(() => app.close());
 const base = `http://127.0.0.1:${app.server.address().port}`;
 await t.test('health identifies demo data', async () => { assert.deepEqual(await (await fetch(`${base}/health`)).json(),{status:'ok',data:'simulated'}); });
 await t.test('course and limit are applied', async () => { const a = await (await fetch(`${base}/samples?course=SEN0415&limit=10`)).json(); const b = await (await fetch(`${base}/samples?course=COM0402&limit=10`)).json(); assert.equal(a.length,10); assert.equal(b.length,10); assert.notEqual(a[0].value,b[0].value); });
 await t.test('out of range yields empty data', async () => { assert.deepEqual(await (await fetch(`${base}/samples?from=0&to=1`)).json(),[]); });
 await t.test('invalid queries and unknown routes fail', async () => { for (const query of ['course=bad','limit=0','limit=999','limit=3.5','from=NaN','from=2&to=1']) assert.equal((await fetch(`${base}/samples?${query}`)).status,400); assert.equal((await fetch(`${base}/missing`)).status,404); });
 await t.test('foreign browser origins are refused', async () => { assert.equal((await fetch(`${base}/health`,{headers:{Origin:'https://example.com'}})).status,403); });
 await t.test('WebSocket delivers newer values without HTTP polling', async () => {
   const socket = new WebSocket(base.replace('http:','ws:') + '/live?course=SEN0415&limit=10');
   t.after(() => socket.terminate());
   const messages = await new Promise((resolve,reject) => { const received=[]; const timer=setTimeout(() => reject(new Error('No live update')),6000); socket.on('error',reject); socket.on('message',(raw) => {received.push(JSON.parse(raw.toString())); if(received.length===2){clearTimeout(timer);resolve(received);}}); });
   assert.equal(messages[1].length,10); assert.ok(messages[1].at(-1).time > messages[0].at(-1).time);
   socket.close();
 });
});

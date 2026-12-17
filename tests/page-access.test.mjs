import test from 'node:test';
import assert from 'node:assert/strict';
import { pageAccess } from '../src/page-access.mjs';

const request = new Request('https://presidentialsim.shauryaswebsites.com/api/judge', {
  headers: { Cookie: 'better-auth.session_token=test' }
});
function auth(reply, status=200) {
  return { AUTH_SERVICE: { fetch: async request => {
    assert.equal(new URL(request.url).pathname, '/api/page-access/road-to-270');
    assert.equal(request.headers.get('Cookie'), 'better-auth.session_token=test');
    return Response.json(reply, { status });
  } } };
}
test('guest denied by central page policy cannot access API', async () => {
  const response = await pageAccess(request,auth({page:'road-to-270',role:'guest',allowed:false}));
  assert.equal(response.status,401);
});
test('standard denied by central page policy cannot access API', async () => {
  const response = await pageAccess(request,auth({page:'road-to-270',role:'standard',allowed:false}));
  assert.equal(response.status,403);
});
test('admin allowed by central page policy proceeds to app', async () => {
  const response = await pageAccess(request,auth({page:'road-to-270',role:'admin',allowed:true}));
  assert.equal(response,null);
});
test('missing binding fails closed', async () => {
  assert.equal((await pageAccess(request,{})).status,503);
});
test('unavailable identity service fails closed', async () => {
  assert.equal((await pageAccess(request,auth({error:'offline'},503))).status,503);
});
test('bad response fails closed', async () => {
  assert.equal((await pageAccess(request,auth({allowed:true}))).status,503);
});

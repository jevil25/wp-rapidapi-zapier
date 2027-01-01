const assert = require('node:assert/strict');
const { afterEach, test } = require('node:test');
const nock = require('nock');
const { createAppTester } = require('zapier-platform-core');
const app = require('../index');
const operations = require('../operations.json');
const { API_ORIGIN } = require('../lib/api');

const run = createAppTester(app);
const token = 'ak_live_' + 'b'.repeat(48);
const authData = { sessionToken: token };
const authHeaders = { reqheaders: { authorization: `Bearer ${token}` } };
const session = 'test-session';
nock.disableNetConnect();
afterEach(() => {
  const pending = nock.pendingMocks();
  nock.cleanAll();
  assert.deepEqual(pending, []);
});

function example(schema, name) {
  if (name === 'data') return undefined;
  if (name === 'session') return session;
  if (schema.enum) return schema.enum[0];
  if (schema.type === 'boolean' || schema.anyOf?.some((part) => part.type === 'boolean')) return false;
  if (['integer', 'number'].includes(schema.type)) return schema.minimum ?? 2;
  if (schema.type === 'array') return Array.from({ length: schema.minItems || 1 }, () => 'synthetic');
  if (schema.format === 'uri') return 'https://example.com/sample';
  return name.endsWith('Id') ? 'synthetic+id@g.us' : 'synthetic';
}

function requestBody(schema, input, prefix = '') {
  const result = {};
  for (const [name, property] of Object.entries(schema?.properties ?? {})) {
    if (['hmacKey', 'customHeaders'].includes(name)) continue;
    const object = property.type === 'object' ? property : property.anyOf?.find((item) => item.type === 'object');
    const value = object ? requestBody(object, input, prefix + name + '_') : example(property, name);
    if (value !== undefined) {
      result[name] = value;
      if (!object) input[prefix + name] = value;
    }
  }
  return result;
}

test('every contract operation is classified, with no untracked actions', () => {
  assert.equal(new Set(operations.map((row) => row.key)).size, operations.length);
  assert.deepEqual(Object.keys(app.creates).sort(), operations.filter((row) => ['action', 'existing'].includes(row.kind)).map((row) => row.key).sort());
  assert.deepEqual(Object.keys(app.searches).sort(), operations.filter((row) => row.kind === 'search').map((row) => row.key).sort());
  assert.ok(operations.filter((row) => row.kind === 'excluded').every((row) => row.reason));
  assert.equal(app.triggers.newIncomingMessage.operation.type, 'hook');
});

for (const row of operations.filter((item) => ['action', 'search'].includes(item.kind))) {
  test(`${row.key} maps the public ${row.method} request`, async () => {
    const inputData = { session, confirmChange: true };
    const query = {};
    let endpoint = row.path;
    for (const param of row.parameters) {
      const value = example(param.schema, param.name);
      inputData[param.name] = value;
      if (param.location === 'path') endpoint = endpoint.replace(`{${param.name}}`, encodeURIComponent(value));
      else query[param.name] = String(value);
    }
    const body = row.body ? requestBody(row.body, inputData) : undefined;
    if (['startSession', 'stopSession', 'logoutSession'].includes(row.key)) body.name = session;
    const interceptor = nock(API_ORIGIN, authHeaders).intercept(endpoint, row.method, body);
    if (Object.keys(query).length) interceptor.query(query);
    const data = { id: 'synthetic-result', name: 'Fixture', config: { secret: 'omit-me' }, channel_token: 'omit-me' };
    interceptor.reply(200, row.key === 'checkContactExists' ? { numberExists: false } : { success: true, data });
    const step = app[row.kind === 'search' ? 'searches' : 'creates'][row.key];
    const result = await run(step.operation.perform, { authData, inputData });
    assert.doesNotMatch(JSON.stringify(result), /omit-me/);
    if (row.kind === 'search') assert.equal(result[0].id, data.id);
    if (row.key === 'checkContactExists') assert.equal(result.numberExists, false);
  });
}

test('account credentials test read-only, session credentials cannot create sessions', async () => {
  nock(API_ORIGIN, authHeaders).get('/v1/sessions').reply(200, { success: true, data: [] });
  assert.deepEqual(await run(app.authentication.test, { authData }), { name: 'Account access' });
  const sessionAuth = { sessionToken: 'ch_live_' + 'c'.repeat(48) };
  await assert.rejects(run(app.creates.createSession.operation.perform, { authData: sessionAuth }), /Account API Key/);
  await assert.rejects(run(app.creates.sendText.operation.perform, { authData, inputData: { recipient: '15551234567', text: 'Example' } }), /Session name/);
});

test('confirmation gates deletion and empty successful responses are usable', async () => {
  const perform = app.creates.deleteGroup.operation.perform;
  const inputData = { session, groupId: 'example@g.us' };
  await assert.rejects(run(perform, { authData, inputData }), /Confirm this change/);
  nock(API_ORIGIN, authHeaders).delete('/v1/sessions/test-session/groups/example%40g.us').reply(204);
  assert.deepEqual(await run(perform, { authData, inputData: { ...inputData, confirmChange: true } }), { success: true });
});

test('account webhook teardown uses the originally selected session', async () => {
  const targetUrl = 'https://hooks.zapier.com/hooks/standard/example/';
  const endpoint = '/v1/sessions/test-session/webhooks';
  const operation = app.triggers.newIncomingMessage.operation;
  nock(API_ORIGIN, authHeaders).post(endpoint, { webhookUrl: targetUrl, events: ['message'] })
    .reply(200, { success: true, data: {} });
  const subscribeData = await run(operation.performSubscribe, { authData, inputData: { session }, targetUrl });
  nock(API_ORIGIN, authHeaders).delete(endpoint, { webhookUrl: targetUrl }).reply(204);
  await run(operation.performUnsubscribe, { authData, subscribeData });
});

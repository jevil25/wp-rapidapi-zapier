const assert = require('node:assert/strict');
const { afterEach, test } = require('node:test');
const nock = require('nock');
const { createAppTester } = require('zapier-platform-core');

const app = require('../index');
const { API_ORIGIN } = require('../lib/api');

const run = createAppTester(app);
const token = 'ch_live_' + 'a'.repeat(48);
const authData = { sessionToken: token };
const recipient = '15551234567';
const inbound = app.triggers.newIncomingMessage.operation;
const webhookPath = '/v1/sessions/me/webhooks';
const success = (data) => ({ success: true, data });

nock.disableNetConnect();
afterEach(() => {
  const pending = nock.pendingMocks();
  nock.cleanAll();
  assert.deepEqual(pending, []);
});

function intercept() {
  return nock(API_ORIGIN, { reqheaders: { authorization: `Bearer ${token}` } });
}

test('authentication performs only a read and returns a connection label', async () => {
  intercept().get('/v1/sessions/me/me').reply(200, success({
    id: `${recipient}@c.us`, pushName: 'Test session',
  }));
  assert.deepEqual(await run(app.authentication.test, { authData }), { name: 'Test session' });
});

test('account keys are rejected locally and revoked tokens give reconnect instructions', async () => {
  await assert.rejects(
    run(app.authentication.test, { authData: { sessionToken: 'ak_live_example' } }),
    /reconnect in Zapier/,
  );
  intercept().get('/v1/sessions/me/me').reply(401, { success: false });
  await assert.rejects(run(app.authentication.test, { authData }), /reconnect in Zapier/);
});

test('Send Text uses the session alias, preserves message formatting and returns acceptance', async () => {
  const text = ' Hello from the mock.\nNext line. ';
  intercept()
    .post('/v1/sendText', { chatId: recipient, text, session: 'me' })
    .reply(200, success({ id: { _serialized: 'sent-1' }, body: text }));
  assert.deepEqual(
    await run(app.creates.sendText.operation.perform, { authData, inputData: { recipient, text } }),
    { accepted: true, id: 'sent-1' },
  );
});

test('send failures show actionable guidance without echoing upstream request data', async () => {
  const runSend = () => run(app.creates.sendText.operation.perform, {
    authData, inputData: { recipient, text: 'Synthetic message' },
  });
  intercept().post('/v1/sendText').reply(422, {
    success: false,
    error: { code: 'RECIPIENT_LOOKUP_FAILED', message: 'Untrusted error data', request_id: 'req-42' },
  });
  await assert.rejects(runSend, (error) => {
    assert.match(error.message, /Verify the recipient.*Request ID: req-42/);
    assert.doesNotMatch(error.message, /Untrusted error data/);
    return true;
  });
  intercept().post('/v1/sendText').reply(504, { success: false });
  await assert.rejects(runSend, /Check WhatsApp for the message before resending/);
});

test('Send Image and Send File map downloadable URLs and base64 to the API file shape', async () => {
  const images = ['file', 'fileUrl'];
  const url = 'https://example.com/image.png?signature=synthetic';
  for (const field of images) {
    intercept().post('/v1/sendImage', {
      session: 'me', chatId: recipient, file: { url, filename: 'image.png', mimetype: 'image/png' },
      caption: 'Sample image',
    }).reply(200, success({ id: 'image-1' }));
    assert.deepEqual(await run(app.creates.sendImage.operation.perform, {
      authData,
      inputData: { recipient, [field]: url, filename: 'image.png', mimeType: 'image/png', caption: 'Sample image' },
    }), { accepted: true, id: 'image-1' });
  }

  intercept().post('/v1/sendFile', {
    session: 'me', chatId: recipient, file: { data: 'SGVsbG8=', filename: 'note.txt', mimetype: 'text/plain' },
  }).reply(200, success({}));
  assert.deepEqual(await run(app.creates.sendFile.operation.perform, {
    authData,
    inputData: { recipient, fileData: 'SGVs\nbG8=', filename: 'note.txt', mimeType: 'text/plain' },
  }), { accepted: true });
});

test('media fails before sending with zero, multiple or invalid sources', async () => {
  const runFile = (input) => run(app.creates.sendFile.operation.perform, {
    authData, inputData: { recipient, ...input },
  });
  const url = 'https://example.com/file.pdf';
  await assert.rejects(runFile({}), /one attachment source/);
  await assert.rejects(runFile({ fileUrl: url, fileData: 'SGVsbG8=' }), /one attachment source/);
  await assert.rejects(runFile({ fileUrl: 'http://example.com/file.pdf' }), /HTTPS file URL/);
  await assert.rejects(runFile({ fileData: 'not-base64' }), /valid base64/);
});

test('two Zaps retain independent callback IDs, and removal uses only the matching URL', async () => {
  const existing = 'https://example.com/existing';
  const urls = new Set([existing]);
  const [first, second] = ['first', 'second'].map((id) => `https://hooks.zapier.com/hooks/standard/sample/${id}/`);
  for (const url of [first, second]) {
    intercept().post(webhookPath, { webhookUrl: url, events: ['message'] }).reply(() => {
      urls.add(url);
      return [200, success({ webhook: { url } })];
    });
  }
  const firstData = await run(inbound.performSubscribe, { authData, targetUrl: first });
  const secondData = await run(inbound.performSubscribe, { authData, targetUrl: second });
  assert.deepEqual([firstData, secondData], [{ id: first }, { id: second }]);
  assert.deepEqual([...urls], [existing, first, second]);

  intercept().delete(webhookPath, { webhookUrl: first }).reply(() => {
    assert.equal(urls.delete(first), true);
    return [200, success({ deletedWebhookUrl: first })];
  });
  await run(inbound.performUnsubscribe, { authData, subscribeData: firstData });
  assert.deepEqual([...urls], [existing, second]);

  intercept().delete(webhookPath, { webhookUrl: first }).reply(404, {
    success: false,
    error: { code: 'VALIDATION_ERROR', message: `Webhook not found with URL: ${first}` },
  });
  assert.deepEqual(await run(inbound.performUnsubscribe, { authData, subscribeData: firstData }), {});
  await assert.rejects(run(inbound.performSubscribe, { authData, targetUrl: 'http://example.com/invalid' }), /valid HTTPS callback URL/);
});

test('incoming messages keep their stable ID and editor fields and filter other deliveries', async () => {
  const cleanedRequest = {
    id: 'delivery-1',
    event: 'message',
    session: 'example-session',
    payload: {
      id: { _serialized: 'incoming-1' }, from: '120000000000@g.us',
      participant: '12345@lid', fromMe: false, hasMedia: true, timestamp: 1796126400,
    },
  };
  const result = await run(inbound.perform, { cleanedRequest });
  assert.deepEqual(result, [{
    id: 'incoming-1', session: 'example-session', chatId: '120000000000@g.us',
    senderId: '12345@lid', text: '', hasMedia: true, timestamp: 1796126400,
  }]);
  assert.deepEqual(await run(inbound.perform, { cleanedRequest: { ...cleanedRequest, id: 'delivery-2' } }), result);
  const [sample] = await run(inbound.performList, { authData });
  assert.deepEqual(Object.keys(sample), Object.keys(result[0]));

  for (const discarded of [
    { ...cleanedRequest, event: 'message.any' },
    { ...cleanedRequest, event: 'message.ack' },
    { ...cleanedRequest, payload: { ...cleanedRequest.payload, fromMe: true } },
    { ...cleanedRequest, payload: { ...cleanedRequest.payload, id: null } },
    {},
  ]) {
    assert.deepEqual(await run(inbound.perform, { cleanedRequest: discarded }), []);
  }
});

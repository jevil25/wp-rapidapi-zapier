const { apiRequest, sessionField, sessionName } = require('../lib/api');
const { messageId } = require('../lib/message');

const webhookPath = (name) => `/v1/sessions/${encodeURIComponent(name)}/webhooks`;
const sample = {
  id: 'false_15551234567@c.us_SAMPLE',
  session: 'example-session',
  chatId: '15551234567@c.us',
  senderId: '15551234567@c.us',
  text: 'Is my order ready to collect?',
  hasMedia: false,
  timestamp: 1796126400,
};

function webhookUrl(z, value) {
  const url = typeof value === 'string' ? URL.parse(value) : null;
  if (url?.protocol !== 'https:' || url.username || url.password || url.hash) {
    throw new z.errors.Error('Zapier did not supply a valid HTTPS callback URL. Turn the Zap off and try enabling it again.', 'InvalidCallbackUrl', 400);
  }
  return value;
}

async function performSubscribe(z, bundle) {
  const url = webhookUrl(z, bundle.targetUrl);
  const session = sessionName(z, bundle);
  await apiRequest(z, bundle, webhookPath(session), {
    method: 'POST',
    body: { webhookUrl: url, events: ['message'] },
  });
  return session === 'me' ? { id: url } : { id: url, session };
}

async function performUnsubscribe(z, bundle) {
  const url = webhookUrl(z, bundle.subscribeData?.id);
  const session = bundle.subscribeData?.session ?? sessionName(z, bundle);
  await apiRequest(z, bundle, webhookPath(session), {
    method: 'DELETE',
    body: { webhookUrl: url },
    ignoreMissingWebhook: true,
  });
  return {};
}

function perform(_z, bundle) {
  const event = bundle.cleanedRequest;
  const message = event?.payload;
  if (event?.event !== 'message' || message?.fromMe !== false) return [];
  const id = messageId(message.id);
  const chatId = message.from;
  if (!id || typeof chatId !== 'string' || !chatId) return [];

  return [{
    id,
    session: typeof event.session === 'string' ? event.session : '',
    chatId,
    senderId: message.participant || message.author || chatId,
    text: typeof message.body === 'string' ? message.body : '',
    hasMedia: message.hasMedia === true,
    timestamp: Number.isFinite(message.timestamp) ? message.timestamp : null,
  }];
}

module.exports = {
  key: 'newIncomingMessage',
  noun: 'Message',
  display: {
    label: 'New Incoming Message',
    description: 'Triggers when your WhatsApp Session receives a message.',
  },
  operation: {
    type: 'hook',
    inputFields: [sessionField],
    performSubscribe,
    performUnsubscribe,
    perform,
    performList: () => [sample],
    sample,
    outputFields: [
      { key: 'id', label: 'WhatsApp Message ID', type: 'string' },
      { key: 'session', label: 'WhatsApp Session', type: 'string' },
      { key: 'chatId', label: 'Chat ID', type: 'string' },
      { key: 'senderId', label: 'Sender ID', type: 'string' },
      { key: 'text', label: 'Message Text', type: 'string' },
      { key: 'hasMedia', label: 'Has Media', type: 'boolean' },
      { key: 'timestamp', label: 'Message Timestamp (Unix Seconds)', type: 'integer' },
    ],
  },
};

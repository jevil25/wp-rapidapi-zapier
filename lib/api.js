const API_ORIGIN = 'https://wp-rapidapi.retentionstack.agency';
const TOKEN_ERROR = 'Copy your Session Token (ch_live_...) or Account API Key (ak_live_...) from the Retention Stack workspace, then reconnect in Zapier.';

function apiError(z, response, { forSend }) {
  const error = response.data?.error;
  let message;
  switch (response.status) {
    case 401:
      message = TOKEN_ERROR;
      break;
    case 402:
    case 403:
      message = 'Check the WhatsApp Session access and plan in the Retention Stack workspace.';
      break;
    case 404:
      message = 'Check that the WhatsApp Session still exists in the Retention Stack workspace.';
      break;
    case 400:
      if (error?.details?.field === 'webhookUrl') {
        message = 'The WhatsApp API rejected the Zapier callback URL. Try enabling the Zap again and contact Retention Stack support if it persists.';
      } else if (error?.details?.currentStatus || error?.details?.sessionState) {
        message = 'Reconnect the WhatsApp Session in the Retention Stack workspace before trying again.';
      } else {
        message = 'Check the action inputs and the WhatsApp Session in the Retention Stack workspace.';
      }
      break;
    case 409:
      message = 'Check that the WhatsApp Session is connected in the Retention Stack workspace.';
      break;
    case 422:
      message = error?.code === 'RECIPIENT_LOOKUP_FAILED'
        ? 'Verify the recipient on WhatsApp and use the full international number or its WhatsApp chat ID.'
        : 'Check the WhatsApp recipient and message fields.';
      break;
    case 429:
      message = 'Check your WhatsApp Session allowance and wait for the applicable limit to reset before trying again.';
      break;
    default:
      message = response.status < 500
        ? 'Check the action inputs and the WhatsApp Session in the Retention Stack workspace.'
        : 'The WhatsApp API could not complete the request.';
  }

  if (response.status >= 500 && forSend) {
    message += ' Check WhatsApp for the message before resending.';
  }
  const requestId = error?.request_id ?? response.headers?.get('x-request-id');
  if (typeof requestId === 'string' && /^[a-zA-Z0-9_.:-]{1,100}$/.test(requestId)) {
    message += ` Request ID: ${requestId}.`;
  }
  return new z.errors.Error(message, 'WhatsAppApiError', response.status);
}

function credential(z, bundle) {
  const token = bundle.authData?.sessionToken?.trim();
  if (!/^(ch|ak)_live_[a-f0-9]{48}$/.test(token ?? '')) {
    throw new z.errors.Error(TOKEN_ERROR, 'InvalidSessionToken', 401);
  }
  return token;
}

function sessionName(z, bundle, { optional = false } = {}) {
  if (credential(z, bundle).startsWith('ch_')) return 'me';
  const name = bundle.inputData?.session?.trim();
  if (name && !['me', 'default'].includes(name)) return name;
  if (optional && !name) return undefined;
  throw new z.errors.Error('Enter the WhatsApp Session name for this Account API Key.', 'MissingSession', 400);
}

async function apiRequest(z, bundle, path, {
  method = 'GET', body, ignoreMissingWebhook = false, unwrapped = false, notFoundIsEmpty = false,
} = {}) {
  const token = credential(z, bundle);
  const forSend = method === 'POST' && /^\/v1\/(send|reply)/.test(path);
  let response;
  try {
    const headers = { Authorization: `Bearer ${token}`, Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const result = await fetch(API_ORIGIN + path, {
      method, headers, body: JSON.stringify(body), redirect: 'manual', signal: AbortSignal.timeout(20000),
    });
    const content = await result.text();
    let data;
    try { data = JSON.parse(content); } catch {}
    response = { status: result.status, headers: result.headers, data };
  } catch {
    const message = forSend
      ? 'The WhatsApp API could not confirm acceptance. Check WhatsApp for the message before resending.'
      : 'Could not get a response from the WhatsApp API. For changes, check the workspace before retrying.';
    throw new z.errors.Error(message, 'WhatsAppApiUnavailable');
  }

  if (response.status === 204) return undefined;
  if (ignoreMissingWebhook && response.status === 404 &&
      response.data?.error?.code === 'VALIDATION_ERROR' &&
      response.data.error.message?.startsWith('Webhook not found with URL: ')) {
    return undefined;
  }
  if (notFoundIsEmpty && response.status === 404) return undefined;
  if (response.status < 200 || response.status >= 300) {
    throw apiError(z, response, { forSend });
  }
  if (unwrapped && typeof response.data?.numberExists === 'boolean') return response.data;
  if (response.data?.success !== true || response.data.data === undefined) {
    const message = forSend
      ? 'The WhatsApp API returned an unexpected response. Check WhatsApp for the message before resending.'
      : 'The WhatsApp API returned an unexpected response. Check the WhatsApp Session in the workspace.';
    throw new z.errors.Error(message, 'UnexpectedWhatsAppResponse');
  }
  return response.data.data;
}

const sessionField = {
  key: 'session', label: 'WhatsApp Session name', type: 'string',
  helpText: 'Enter the session name when using an Account API Key. A Session Token selects its own session.',
};

module.exports = { API_ORIGIN, apiRequest, credential, sessionField, sessionName };

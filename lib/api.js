const API_ORIGIN = 'https://wp-rapidapi.retentionstack.agency';
const TOKEN_ERROR = 'Copy the Session Token (ch_live_...) for this WhatsApp Session from the Retention Stack workspace, then reconnect in Zapier.';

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

async function apiRequest(z, bundle, path, { method = 'GET', body, ignoreMissingWebhook = false } = {}) {
  const token = bundle.authData?.sessionToken?.trim();
  if (!/^ch_live_[a-f0-9]{48}$/.test(token ?? '')) {
    throw new z.errors.Error(TOKEN_ERROR, 'InvalidSessionToken', 401);
  }

  const forSend = method === 'POST' && path.startsWith('/v1/send');
  let response;
  try {
    response = await z.request({
      url: API_ORIGIN + path,
      method,
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      body,
      redirect: 'manual',
      skipThrowForStatus: true,
    });
  } catch (error) {
    if (error instanceof z.errors.RefreshAuthError) {
      throw new z.errors.Error(TOKEN_ERROR, 'InvalidSessionToken', 401);
    }
    const message = forSend
      ? 'The WhatsApp API could not confirm acceptance. Check WhatsApp for the message before resending.'
      : 'Could not reach the WhatsApp API. Check the workspace and try again.';
    throw new z.errors.Error(message, 'WhatsAppApiUnavailable');
  }

  if (response.status === 204) return undefined;
  if (ignoreMissingWebhook && response.status === 404 &&
      response.data?.error?.code === 'VALIDATION_ERROR' &&
      response.data.error.message?.startsWith('Webhook not found with URL: ')) {
    return undefined;
  }
  if (response.status < 200 || response.status >= 300) {
    throw apiError(z, response, { forSend });
  }
  if (response.data?.success !== true || response.data.data === undefined) {
    const message = forSend
      ? 'The WhatsApp API returned an unexpected response. Check WhatsApp for the message before resending.'
      : 'The WhatsApp API returned an unexpected response. Check the WhatsApp Session in the workspace.';
    throw new z.errors.Error(message, 'UnexpectedWhatsAppResponse');
  }
  return response.data.data;
}

module.exports = { API_ORIGIN, apiRequest };

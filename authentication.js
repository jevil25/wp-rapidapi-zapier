const { apiRequest } = require('./lib/api');

module.exports = {
  type: 'custom',
  fields: [{
    key: 'sessionToken',
    label: 'Session Token',
    type: 'password',
    required: true,
    helpText: 'Connect your WhatsApp number in the [Retention Stack workspace](https://whatsapp-messaging.retentionstack.agency/app) and copy the Session Token (ch_live_...).',
  }],
  test: async (z, bundle) => {
    const account = await apiRequest(z, bundle, '/v1/sessions/me/me');
    if (typeof account?.id !== 'string' || !account.id) {
      throw new z.errors.Error('The WhatsApp API did not identify the session. Check the Session Token in the workspace.', 'UnexpectedSessionResponse');
    }
    return { name: account.pushName || account.id };
  },
  connectionLabel: 'WhatsApp Session {{name}}',
};

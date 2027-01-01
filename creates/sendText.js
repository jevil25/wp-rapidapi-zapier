const { apiRequest } = require('../lib/api');
const { receiptFields, receiptSample, recipientField, requiredText, sendReceipt } = require('../lib/message');

module.exports = {
  key: 'sendText',
  noun: 'Text Message',
  display: {
    label: 'Send Text',
    description: 'Sends a WhatsApp text message to a recipient.',
  },
  operation: {
    inputFields: [
      recipientField,
      { key: 'text', label: 'Message Text', type: 'text', required: true },
    ],
    perform: async (z, bundle) => {
      const chatId = requiredText(z, bundle.inputData.recipient, 'a recipient').trim();
      const text = requiredText(z, bundle.inputData.text, 'the message text');
      return sendReceipt(await apiRequest(z, bundle, '/v1/sendText', {
        method: 'POST',
        body: { session: 'me', chatId, text },
      }));
    },
    sample: receiptSample,
    outputFields: receiptFields,
  },
};

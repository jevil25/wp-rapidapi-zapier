const { apiRequest, sessionField, sessionName } = require('../lib/api');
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
      sessionField,
      { key: 'text', label: 'Message Text', type: 'text', required: true },
      { key: 'reply_to', label: 'Reply to message ID', type: 'string' },
      { key: 'mentions', label: 'Mentioned contacts', type: 'string', list: true },
      { key: 'linkPreview', label: 'Show link preview', type: 'boolean' },
      { key: 'linkPreviewHighQuality', label: 'Show high-quality link preview', type: 'boolean' },
      { key: 'typingDelay', label: 'Show typing before sending', type: 'boolean',
        helpText: 'Queues the send. The API may accept it before a message ID exists.' },
    ],
    perform: async (z, bundle) => {
      const chatId = requiredText(z, bundle.inputData.recipient, 'a recipient').trim();
      const text = requiredText(z, bundle.inputData.text, 'the message text');
      const { reply_to, mentions, linkPreview, linkPreviewHighQuality, typingDelay } = bundle.inputData;
      return sendReceipt(await apiRequest(z, bundle, '/v1/sendText', {
        method: 'POST',
        body: { session: sessionName(z, bundle), chatId, text, reply_to, mentions, linkPreview, linkPreviewHighQuality, typingDelay },
      }));
    },
    sample: receiptSample,
    outputFields: receiptFields,
  },
};

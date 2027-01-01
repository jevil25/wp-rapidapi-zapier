const recipientField = {
  key: 'recipient',
  label: 'Recipient',
  type: 'string',
  required: true,
  helpText: 'Enter a phone number with country code or map a WhatsApp chat ID.',
};

const receiptSample = { accepted: true, id: 'true_15551234567@c.us_SAMPLE' };

const receiptFields = [
  { key: 'accepted', label: 'Accepted by API', type: 'boolean' },
  { key: 'id', label: 'WhatsApp Message ID', type: 'string' },
];

function messageId(id) {
  if (typeof id === 'string' && id) return id;
  if (typeof id?._serialized === 'string' && id._serialized) return id._serialized;
  return undefined;
}

function requiredText(z, value, label) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new z.errors.Error(`Enter ${label}.`, 'MissingInput', 400);
  }
  return value;
}

function sendReceipt(message) {
  const id = messageId(message?.id);
  return id ? { accepted: true, id } : { accepted: true };
}

module.exports = { messageId, receiptFields, receiptSample, recipientField, requiredText, sendReceipt };

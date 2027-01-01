const { apiRequest, sessionField, sessionName } = require('../lib/api');
const { receiptFields, receiptSample, recipientField, requiredText, sendReceipt } = require('../lib/message');

function mediaFile(z, input) {
  const sources = [input.file, input.fileUrl, input.fileData].filter((value) => value?.trim());
  if (sources.length !== 1) {
    throw new z.errors.Error('Supply one attachment source: File, File URL, or Base64 File Data.', 'InvalidAttachmentSource', 400);
  }

  const file = {};
  if (input.fileData?.trim()) {
    const data = input.fileData.replace(/\s+/g, '');
    if (data.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) {
      throw new z.errors.Error('Enter valid base64 file data without a data URL prefix.', 'InvalidBase64', 400);
    }
    file.data = data;
  } else {
    const source = sources[0].trim();
    const url = URL.parse(source);
    if (url?.protocol !== 'https:' || url.username || url.password) {
      throw new z.errors.Error('Map a downloadable file or enter an HTTPS file URL.', 'InvalidFileUrl', 400);
    }
    file.url = source;
  }

  if (input.mimeType?.trim()) file.mimetype = input.mimeType.trim();
  if (input.filename?.trim()) file.filename = input.filename.trim();
  return file;
}

function mediaAction({ key, noun, label, description }) {
  return {
    key,
    noun,
    display: { label, description },
    operation: {
      inputFields: [
        recipientField,
      sessionField,
        { key: 'file', label: 'File', type: 'file', helpText: 'Map a file from a previous step. Leave the other attachment source fields empty.' },
        { key: 'fileUrl', label: 'File URL', type: 'string', helpText: 'Use a direct HTTPS download link that the WhatsApp API can access.' },
        { key: 'fileData', label: 'Base64 File Data', type: 'text', helpText: 'Enter base64 file contents without the data URL prefix.' },
        { key: 'filename', label: 'Filename', type: 'string', helpText: 'Include the file extension, for example receipt.pdf.' },
        { key: 'mimeType', label: 'MIME Type', type: 'string', helpText: 'For example image/png or application/pdf.' },
        { key: 'caption', label: 'Caption', type: 'text' },
        { key: 'reply_to', label: 'Reply to message ID', type: 'string' },
        { key: 'mentions', label: 'Mentioned contacts', type: 'string', list: true },
      ],
      perform: async (z, bundle) => {
        const input = bundle.inputData;
        const body = {
          session: sessionName(z, bundle),
          chatId: requiredText(z, input.recipient, 'a recipient').trim(),
          file: mediaFile(z, input),
          reply_to: input.reply_to,
          mentions: input.mentions,
        };
        if (input.caption?.trim()) body.caption = input.caption;
        return sendReceipt(await apiRequest(z, bundle, `/v1/${key}`, { method: 'POST', body }));
      },
      sample: receiptSample,
      outputFields: receiptFields,
    },
  };
}

module.exports = mediaAction;

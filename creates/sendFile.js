const mediaAction = require('./media');

module.exports = mediaAction({
  key: 'sendFile',
  noun: 'File',
  label: 'Send File',
  description: 'Sends a file, such as a PDF, with an optional caption on WhatsApp.',
});

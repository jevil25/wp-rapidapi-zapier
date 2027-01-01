const mediaAction = require('./media');

module.exports = mediaAction({
  key: 'sendImage',
  noun: 'Image',
  label: 'Send Image',
  description: 'Sends an image with an optional caption on WhatsApp.',
});

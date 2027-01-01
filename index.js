const core = require('zapier-platform-core');
const { operationMap } = require('./lib/operations');

const authentication = require('./authentication');
const sendText = require('./creates/sendText');
const sendImage = require('./creates/sendImage');
const sendFile = require('./creates/sendFile');
const newIncomingMessage = require('./triggers/newIncomingMessage');

module.exports = {
  version: require('./package.json').version,
  platformVersion: core.version,
  authentication,
  flags: { cleanInputData: false, skipHttpPatch: true },
  creates: {
    [sendText.key]: sendText,
    [sendImage.key]: sendImage,
    [sendFile.key]: sendFile,
    ...operationMap('action'),
  },
  searches: operationMap('search'),
  triggers: {
    [newIncomingMessage.key]: newIncomingMessage,
  },
};

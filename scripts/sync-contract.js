const fs = require('node:fs');
const path = require('node:path');

const exclusions = {
  getHealth: 'Operational health probe.',
  getQRCode: 'Pairing QR grants account access. Link in the Retention Stack workspace.',
  requestPairingCode: 'Pairing codes grant account access. Link in the workspace.',
  getPasskeyChallenge: 'Requires an interactive WhatsApp browser passkey ceremony.',
  submitPasskey: 'Requires an interactive WhatsApp browser passkey ceremony.',
  getPasskeyConfirmation: 'Returns a private account-linking code.',
  confirmPasskey: 'Requires interactive confirmation on the paired phone.',
};

const searches = new Set(['getGroup', 'getChannel']);
const legacy = new Set(['sendText', 'sendImage', 'sendFile']);
const specPath = process.argv[2];
if (!specPath) throw new Error('Supply the path to openapi-direct.json.');

const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
const operations = [];
for (const [route, methods] of Object.entries(spec.paths)) {
  for (const [verb, operation] of Object.entries(methods)) {
    if (!operation.operationId) continue;
    const key = operation.operationId;
    const exclusion = exclusions[key];
    const kind = exclusion ? 'excluded' : legacy.has(key) ? 'existing' : searches.has(key) ? 'search' : 'action';
    const row = { key, kind, method: verb.toUpperCase(), path: route, label: operation.summary };
    if (exclusion) row.reason = exclusion;
    else {
      row.parameters = (operation.parameters ?? []).map(({ name, in: location, required, schema, description }) => ({
        name, location, required, schema: { ...schema, description },
      }));
      const body = operation.requestBody?.content?.['application/json']?.schema;
      if (body) row.body = body;
    }
    operations.push(row);
  }
}

const target = path.join(__dirname, '../operations.json');
const content = '[\n' + operations.map((row) => '  ' + JSON.stringify(row)).join(',\n') + '\n]\n';
if (process.argv.includes('--check')) {
  if (fs.readFileSync(target, 'utf8') !== content) throw new Error('Zapier coverage inventory is out of sync.');
} else {
  fs.writeFileSync(target, content);
}

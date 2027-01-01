const inventory = require('../operations.json');
const { apiRequest, credential, sessionField, sessionName } = require('./api');
const { sendReceipt, receiptSample } = require('./message');

const writesRequiringConfirmation = new Set([
  'deleteSession', 'stopSession', 'logoutSession', 'deleteSessionWebhook', 'deleteGroup',
  'leaveGroup', 'removeGroupParticipants', 'demoteFromAdmin', 'revokeGroupInviteCode',
  'deleteGroupPicture', 'deleteChannel',
]);
const sendOperations = new Set(['sendVoice', 'sendVideo', 'sendLocation', 'sendContactVcard', 'sendPoll', 'replyToMessage']);
const accountOnly = new Set(['createSession']);
const searchLabels = { getGroup: 'Find Group', getChannel: 'Find Broadcast Channel' };
const names = { groupId: 'Group ID', channelId: 'Broadcast channel ID', messageId: 'Message ID', chatId: 'Recipient', name: 'Name', reply_to: 'Reply to message ID', contactsId: 'Contact IDs' };
const publicFields = ['id', 'name', 'display_name', 'status', 'created_at', 'last_active_at', 'pushName'];
const sensitiveKey = /token|secret|password|auth|credential|config|custom.?headers|hmac|webhook.*url/i;

function caption(name) {
  const words = name.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function fieldType(schema) {
  if (schema.type === 'number') return 'number';
  if (schema.type === 'integer') return 'integer';
  if (schema.type === 'boolean' || schema.anyOf?.some((item) => item.type === 'boolean')) return 'boolean';
  return 'string';
}

function fieldList(properties, required = [], prefix = '', parentRequired = true) {
  const fields = [];
  for (const [name, raw] of Object.entries(properties)) {
    if (['session', 'hmacKey', 'customHeaders'].includes(name)) continue;
    const schema = raw.anyOf?.find((item) => item.type === 'object') ?? raw;
    const key = prefix + name;
    const isRequired = parentRequired && required.includes(name);
    if (schema.type === 'object') {
      fields.push(...fieldList(schema.properties, schema.required, key + '_', isRequired));
      continue;
    }
    const choices = schema.enum;
    fields.push({
      key,
      label: names[name] ?? caption(prefix + name),
      type: name === 'data' || ['text', 'description', 'caption'].includes(name) ? 'text' : fieldType(schema),
      required: isRequired,
      ...(schema.type === 'array' ? { list: true } : {}),
      ...(choices ? { choices } : {}),
      ...(name === 'code' ? { helpText: 'Enter the code from the WhatsApp group invite link.' }
        : raw.description && name !== 'channelId' ? { helpText: raw.description } : {}),
    });
  }
  return fields;
}

function bodyObject(z, input, schema, prefix = '', root = true) {
  const payload = {};
  for (const [name, raw] of Object.entries(schema.properties ?? {})) {
    if (['session', 'hmacKey', 'customHeaders'].includes(name)) continue;
    const key = prefix + name;
    const object = raw.type === 'object' ? raw : raw.anyOf?.find((item) => item.type === 'object');
    const value = object ? bodyObject(z, input, object, key + '_', false) : input[key];
    if (value !== undefined && value !== null && (!object || Object.keys(value).length)) payload[name] = value;
  }
  if (root || Object.keys(payload).length) {
    for (const name of schema.required ?? []) {
      if (name !== 'session' && payload[name] === undefined) {
        throw new z.errors.Error(`Fill in ${caption(prefix + name)}.`, 'MissingInput', 400);
      }
    }
  }
  return payload;
}

function clean(value) {
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).filter(([key]) => !sensitiveKey.test(key)).map(([key, item]) => [key, clean(item)]));
  }
  return value;
}

function resultFor(key, data) {
  if (data == null) return { success: true };
  if (sendOperations.has(key)) return sendReceipt(data);
  if (['getSession', 'getSessionMe', 'listSessions', 'createSession', 'startSession', 'stopSession', 'logoutSession', 'deleteSession'].includes(key)) {
    const select = (row) => Object.fromEntries(publicFields.filter((field) => row?.[field] !== undefined).map((field) => [field, row[field]]));
    return Array.isArray(data) ? { items: data.map(select) } : { success: true, ...select(data) };
  }
  if (Array.isArray(data)) return { items: clean(data) };
  return typeof data === 'object' ? { success: true, ...clean(data) } : { value: data };
}

function makeOperation(row) {
  const { key, method, path, kind, parameters, body = {} } = row;
  const lifecycle = ['startSession', 'stopSession', 'logoutSession'].includes(key);
  const needsSession = lifecycle || parameters.some((param) => param.name === 'session') || Boolean(body.properties?.session);
  const label = searchLabels[key] ?? row.label.replace(/ \(paginated, excludes participants\)/, '').replace(/^./, (x) => x.toUpperCase());
  const title = label.replace(/\b[a-z]+/gi, (word, index) =>
    index > 0 && /^(a|an|as|at|by|for|if|in|of|on|or|the|to)$/i.test(word)
      ? word.toLowerCase() : word[0].toUpperCase() + word.slice(1)).replace(/\bVCard\b/i, 'vCard');
  const fields = parameters.filter((param) => param.name !== 'session').flatMap((param) =>
    fieldList({ [param.name]: param.schema }, param.required ? [param.name] : []));
  fields.push(...fieldList(Object.fromEntries(Object.entries(body.properties ?? {}).filter(([name]) => !lifecycle || name !== 'name')),
    (body.required ?? []).filter((name) => !lifecycle || name !== 'name')));
  if (key === 'setPresence') {
    const presence = fields.find((field) => field.key === 'presence');
    presence.choices = ['online', 'offline'];
    presence.helpText = 'Set global presence. Use Start Typing or Stop Typing for a specific chat.';
  }
  if (key === 'setReaction') {
    fields.find((field) => field.key === 'reaction').required = false;
    fields.push({ key: 'removeReaction', label: 'Remove reaction', type: 'boolean' });
  }
  if (needsSession) fields.unshift(sessionField);
  if (writesRequiringConfirmation.has(key)) {
    fields.push({ key: 'confirmChange', label: 'Confirm this change', type: 'boolean', required: true,
      helpText: 'Select Yes to allow the Zap to perform this change on every run.' });
  }
  const perform = async (z, bundle) => {
    const input = bundle.inputData ?? {};
    if (accountOnly.has(key) && !credential(z, bundle).startsWith('ak_')) {
      throw new z.errors.Error('Connect with an Account API Key to create a WhatsApp Session.', 'AccountKeyRequired', 403);
    }
    if (writesRequiringConfirmation.has(key) && input.confirmChange !== true) {
      throw new z.errors.Error('Select Yes in Confirm this change to continue.', 'ConfirmationRequired', 400);
    }
    const session = needsSession ? sessionName(z, bundle, { optional: key === 'startSession' }) : undefined;
    const query = new URLSearchParams();
    let endpoint = path;
    for (const { name, location } of parameters) {
      const value = name === 'session' ? session : input[name];
      if (location === 'path') {
        if (value === undefined || value === '') throw new z.errors.Error(`Enter ${caption(name)}.`, 'MissingInput', 400);
        endpoint = endpoint.replace(`{${name}}`, encodeURIComponent(value));
      } else if (value !== undefined && value !== '') query.append(name, value);
    }
    if (query.size) endpoint += `?${query}`;
    const shape = { ...body, required: (body.required ?? []).filter((name) => !lifecycle || name !== 'name') };
    const values = key === 'setReaction' && input.removeReaction === true ? { ...input, reaction: '' } : input;
    const payload = bodyObject(z, values, shape);
    if (key === 'setPresence' && !['online', 'offline'].includes(payload.presence)) {
      throw new z.errors.Error('Choose Online or Offline for global presence.', 'InvalidPresence', 400);
    }
    if (['sendVoice', 'sendVideo'].includes(key) && Boolean(payload.file.url) === Boolean(payload.file.data)) {
      throw new z.errors.Error('Supply either a direct file URL or base64 file data.', 'InvalidAttachmentSource', 400);
    }
    if (session && lifecycle) payload.name = session;
    if (body.properties?.session) payload.session = session;
    const data = await apiRequest(z, bundle, endpoint, {
      method,
      ...(body.type || lifecycle ? { body: payload } : {}),
      unwrapped: key === 'checkContactExists',
      notFoundIsEmpty: kind === 'search',
    });
    if (kind === 'search') return data == null ? [] : [clean(data)];
    return resultFor(key, data);
  };
  const isList = ['listSessions', 'listGroups', 'listChannels', 'getMessages', 'getChannelPreviewMessages', 'getGroupParticipants', 'getAllPresence'].includes(key);
  const sample = kind === 'search' ? { id: 'example-id', name: 'Example' }
    : isList ? { items: [{ id: 'example-id', name: 'Example' }] }
    : sendOperations.has(key) ? receiptSample
    : key === 'checkContactExists' ? { success: true, numberExists: true, chatId: '15551234567@c.us' }
    : { success: true };
  return { key, noun: needsSession && lifecycle ? 'Session' : 'Result',
    display: { label: title, description: `${label.replace(/\.$/, '')} through the WhatsApp API.` },
    operation: { inputFields: fields, perform, sample },
  };
}

function operationMap(kind) {
  return Object.fromEntries(inventory.filter((row) => row.kind === kind).map((row) => [row.key, makeOperation(row)]));
}

module.exports = { operationMap };

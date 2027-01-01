# Direct Cloud API coverage

The inventory comes from the [public Direct Cloud API contract](https://whatsapp-messaging.retentionstack.agency/openapi-direct.json) at API revision `23c5a95`.
It covers 59 of 66 operations with 57 actions and two searches. New Incoming Message uses the same webhook add and delete operations when a Zap starts or stops.

The integration excludes private dashboard, billing, marketplace-only and internal operations. The API has no dedicated Send OTP operation.
Configure webhook signing keys and custom authentication headers in the workspace. Zapier webhook actions accept URLs, events and retry settings. The global Set Presence action offers Online and Offline. Use the chat typing actions for typing indicators.

List responses expose line items when the API returns an array. The exact result fields depend on the operation and messaging engine. Session results expose basic metadata and omit tokens and configuration. See the [API guides](https://whatsapp-messaging.retentionstack.agency/docs) for prerequisites and route details.

Reconcile the inventory with a current copy of the public contract using `node scripts/sync-contract.js path/to/openapi-direct.json --check`.

| API operation | Zapier key | Coverage |
| --- | --- | --- |
| `GET /health` | — | Operational health probe. |
| `POST /v1/sessions` | `createSession` | Action |
| `GET /v1/sessions` | `listSessions` | Action |
| `DELETE /v1/sessions/{session}` | `deleteSession` | Action |
| `GET /v1/sessions/{session}` | `getSession` | Action |
| `GET /v1/sessions/{session}/me` | `getSessionMe` | Action |
| `POST /v1/sessions/start` | `startSession` | Action |
| `POST /v1/sessions/stop` | `stopSession` | Action |
| `POST /v1/sessions/logout` | `logoutSession` | Action |
| `POST /v1/sessions/{session}/webhooks` | `addSessionWebhook` | Action |
| `DELETE /v1/sessions/{session}/webhooks` | `deleteSessionWebhook` | Action |
| `GET /v1/{session}/auth/qr` | — | Pairing QR grants account access. Link in the Retention Stack workspace. |
| `POST /v1/{session}/auth/pairing-code` | — | Pairing codes grant account access. Link in the workspace. |
| `GET /v1/{session}/auth/passkey/challenge` | — | Requires an interactive WhatsApp browser passkey ceremony. |
| `POST /v1/{session}/auth/passkey` | — | Requires an interactive WhatsApp browser passkey ceremony. |
| `GET /v1/{session}/auth/passkey/confirmation` | — | Returns a private account-linking code. |
| `POST /v1/{session}/auth/passkey/confirm` | — | Requires interactive confirmation on the paired phone. |
| `POST /v1/sendText` | `sendText` | Action (existing key) |
| `POST /v1/sendImage` | `sendImage` | Action (existing key) |
| `POST /v1/sendFile` | `sendFile` | Action (existing key) |
| `POST /v1/sendVoice` | `sendVoice` | Action |
| `POST /v1/sendVideo` | `sendVideo` | Action |
| `POST /v1/sendLocation` | `sendLocation` | Action |
| `POST /v1/sendContactVcard` | `sendContactVcard` | Action |
| `POST /v1/sendPoll` | `sendPoll` | Action |
| `POST /v1/reply` | `replyToMessage` | Action |
| `POST /v1/sendSeen` | `markMessageSeen` | Action |
| `POST /v1/startTyping` | `startTyping` | Action |
| `POST /v1/stopTyping` | `stopTyping` | Action |
| `PUT /v1/reaction` | `setReaction` | Action |
| `PUT /v1/star` | `starMessage` | Action |
| `GET /v1/messages` | `getMessages` | Action |
| `POST /v1/sessions/{session}/presence` | `setPresence` | Action |
| `GET /v1/sessions/{session}/presence` | `getAllPresence` | Action |
| `GET /v1/sessions/{session}/presence/{chatId}` | `getChatPresence` | Action |
| `POST /v1/sessions/{session}/presence/{chatId}/subscribe` | `subscribeChatPresence` | Action |
| `POST /v1/sessions/{session}/groups` | `createGroup` | Action |
| `GET /v1/sessions/{session}/groups` | `listGroups` | Action |
| `GET /v1/sessions/{session}/groups/count` | `getGroupsCount` | Action |
| `POST /v1/sessions/{session}/groups/join` | `joinGroup` | Action |
| `POST /v1/sessions/{session}/groups/refresh` | `refreshGroups` | Action |
| `GET /v1/sessions/{session}/groups/{groupId}` | `getGroup` | Search |
| `DELETE /v1/sessions/{session}/groups/{groupId}` | `deleteGroup` | Action |
| `POST /v1/sessions/{session}/groups/{groupId}/leave` | `leaveGroup` | Action |
| `PUT /v1/sessions/{session}/groups/{groupId}/subject` | `setGroupSubject` | Action |
| `PUT /v1/sessions/{session}/groups/{groupId}/description` | `setGroupDescription` | Action |
| `PUT /v1/sessions/{session}/groups/{groupId}/settings/security/info-admin-only` | `setInfoAdminOnly` | Action |
| `GET /v1/sessions/{session}/groups/{groupId}/settings/security/info-admin-only` | `getInfoAdminOnly` | Action |
| `PUT /v1/sessions/{session}/groups/{groupId}/settings/security/messages-admin-only` | `setMessagesAdminOnly` | Action |
| `GET /v1/sessions/{session}/groups/{groupId}/settings/security/messages-admin-only` | `getMessagesAdminOnly` | Action |
| `GET /v1/sessions/{session}/groups/{groupId}/participants` | `getGroupParticipants` | Action |
| `POST /v1/sessions/{session}/groups/{groupId}/participants/add` | `addGroupParticipants` | Action |
| `POST /v1/sessions/{session}/groups/{groupId}/participants/remove` | `removeGroupParticipants` | Action |
| `POST /v1/sessions/{session}/groups/{groupId}/admin/promote` | `promoteToAdmin` | Action |
| `POST /v1/sessions/{session}/groups/{groupId}/admin/demote` | `demoteFromAdmin` | Action |
| `GET /v1/sessions/{session}/groups/{groupId}/invite-code` | `getGroupInviteCode` | Action |
| `POST /v1/sessions/{session}/groups/{groupId}/invite-code/revoke` | `revokeGroupInviteCode` | Action |
| `GET /v1/sessions/{session}/groups/{groupId}/picture` | `getGroupPicture` | Action |
| `PUT /v1/sessions/{session}/groups/{groupId}/picture` | `setGroupPicture` | Action |
| `DELETE /v1/sessions/{session}/groups/{groupId}/picture` | `deleteGroupPicture` | Action |
| `GET /v1/sessions/{session}/channels` | `listChannels` | Action |
| `POST /v1/sessions/{session}/channels` | `createChannel` | Action |
| `GET /v1/sessions/{session}/channels/{channelId}` | `getChannel` | Search |
| `DELETE /v1/sessions/{session}/channels/{channelId}` | `deleteChannel` | Action |
| `GET /v1/sessions/{session}/channels/{channelId}/messages/preview` | `getChannelPreviewMessages` | Action |
| `GET /v1/contacts/check-exists` | `checkContactExists` | Action |

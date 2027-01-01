# WhatsApp Messaging API by Retention Stack for Zapier

![Retention Stack product logo](assets/retention-stack.png)

Use the Direct Cloud API in Classic Zaps for messaging, WhatsApp Session
management, presence, groups, broadcast channels, and contact lookup. The
[endpoint inventory](COVERAGE.md) maps all 66 documented operations.

- A **Session Token** (`ch_live_...`) selects its own WhatsApp Session. Existing
  connections and the Send Text, Send Image, Send File, and New Incoming Message
  steps from version 0.1.0 keep their keys.
- An **Account API Key** (`ak_live_...`) can select a named session in each
  step. Use List Sessions to find names. Create Session needs an Account API
  Key. Start Session can omit the name only when the account has no sessions.

Version 0.2.0 adds 54 actions and two searches. Test it in a draft using an owned
test WhatsApp Session before updating an existing Zap. Destructive steps require
**Confirm this change** to be set to Yes and will run on every triggered run.

## Build and verify locally

Use Node.js 22. Run these commands from the repository root.

```sh
npm ci
npm test
npm run validate
npm run build
```

The tests use mocked API responses. The build produces `build/build.zip` and `build/source.zip`. It retains all
runtime dependencies because CLI 19.4.0 can omit a required module when pruning.

## Upload to your private Zapier integration

1. In your own terminal, run `npx zapier-platform login`. For SSO, create a deploy
   key in [Zapier Developer Settings][keys] and enter it in the terminal when
   prompted by `npx zapier-platform login --sso`.
2. Run `npx zapier-platform integrations` to check your account for an existing private
   integration. Run `npx zapier-platform link` to select the intended app, or use
   `npx zapier-platform register "WhatsApp Messaging API by Retention Stack"` to
   register a new one. Confirm the intended account and app before uploading.
3. For a new app, Zapier requires the first upload to be version `0.0.0`. In a
   clean checkout, run `npm version 0.0.0 --no-git-tag-version`, build, and run
   `npx zapier-platform upload`. Restore that checkout's original package and
   lockfile versions before building the release you intend to test.
4. Build and run `npx zapier-platform upload` for that release. Open the uploaded
   version in the Classic Zap editor using the same account. [Zapier CLI guide][cli]

## Check the private version in the editor

1. Pair a dedicated test number in the [Retention Stack workspace][workspace].
   Enter that number's Session Token (`ch_live_...`) in Zapier's connection
   form. The connection test reads which WhatsApp account is linked.
2. Test each send action with an owned test recipient. Check the chat for delivery.
   The action result records API acceptance and includes the message ID when the
   API returns one. If a send times out, check the chat before trying again.
3. For attachments, map a Zapier File, enter a directly downloadable HTTPS URL,
   or provide raw base64. Fill in one source field. Supply the filename and MIME
   type when known. Test a mapped File in the editor to verify its download link
   is available to the WhatsApp API.
4. The trigger test returns a synthetic sample for mapping fields. Enable two
   test Zaps on the same WhatsApp Session, one at a time, and send a fresh message
   from the other owned test number. Verify both Zaps receive it. Send an outbound
   message and confirm it triggers neither Zap. Disable one Zap and send another
   inbound message. Verify the enabled Zap still receives it, then disable it as well.

Each enabled Zap registers its own callback URL. The trigger uses the WhatsApp
message ID across deliveries and exposes the chat ID for replies. The session
webhook API replaces a shared webhook list, so make changes to Zaps on the same
WhatsApp Session one at a time.

Send OTP is pending a delivery route that keeps verification codes out of Zapier
run history and request logs. Use the send actions for ordinary test messages.

## Prepare for Zapier review

1. Confirm the company-owned admin, ownership of the Direct Cloud API, and the
   rights to use the listing name and logo. Use the current Retention Stack
   product branding. [Publishing requirements][requirements]
2. Complete the listing in the Developer Platform. The proposed name is
   **WhatsApp Messaging API by Retention Stack**. The draft description is
   “WhatsApp Messaging API by Retention Stack is a messaging API for sending
   and receiving WhatsApp messages.” Use the [product homepage][homepage] and
   [API documentation][docs]. The support contact is support@retentionstack.agency.
   Review the [privacy policy][privacy] and [terms][terms] before attesting to them.
3. Provide Zapier a durable reviewer account at `integration-testing@zapier.com`
   with a dedicated connected test WhatsApp Session and the necessary features.
   Supply its test access through Zapier’s review form. Include the editor
   verification steps above, an owned recipient, and sample HTTPS media links.
4. Confirm successful private editor runs and clear blocking checks with
   `npx zapier-platform validate --fail-for-publishing`. In Integration Home,
   open **Publish** and review the form. Submit the tested version after the
   owner approves. [Zapier review process][review]

[keys]: https://developer.zapier.com/partner-settings/deploy-keys/
[cli]: https://docs.zapier.com/integrations/quickstart/cli-tutorial
[workspace]: https://whatsapp-messaging.retentionstack.agency/app
[requirements]: https://docs.zapier.com/integrations/publish/integration-publishing-requirements
[review]: https://docs.zapier.com/integrations/publish/public-integration
[homepage]: https://whatsapp-messaging.retentionstack.agency/
[docs]: https://whatsapp-messaging.retentionstack.agency/docs
[privacy]: https://whatsapp-messaging.retentionstack.agency/privacy
[terms]: https://whatsapp-messaging.retentionstack.agency/terms

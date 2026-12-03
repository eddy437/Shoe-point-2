# Customer order notifications

Notification delivery is not implemented yet. The database has a notification ledger schema, but current order-stage changes do not send WhatsApp or email. Do not represent a notification as sent until provider delivery, failure handling, admin status, and retry behavior have been implemented.

## WhatsApp Cloud API template

Configure `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_TEMPLATE_NAME`, and `WHATSAPP_LANGUAGE` as server-only environment variables. Submit a utility template for Meta approval. Suggested template text:

> Shoe Point order {{1}} update: your order is now {{2}}. For help, contact our Jhelum store.

Use the order reference for `{{1}}` and the allowed order stage for `{{2}}`. Normalize checkout mobile numbers to E.164. Never log access tokens, phone numbers, addresses, or provider request bodies.

## Resend email

Configure `RESEND_API_KEY` and `NOTIFICATION_FROM_EMAIL` only after verifying the sender domain. Only send to an address provided at checkout. Escape customer-controlled content in HTML.

## Required delivery behavior

- Dispatch after the status transaction commits; provider errors must not roll back an order.
- Record sent/failed/skipped results once per order + event + channel, with retry limits and no PII in logs.
- Show missing configuration as “Not configured”; rate-limit admin resends and expose delivery status to staff.
- Provide test sends that use a non-customer destination.

---
name: WhatsApp CRM scope
description: User-defined separation of WhatsApp customer conversations from internal order chats.
---

The WhatsApp CRM must be independent of internal order chat. Most requests arrive through WhatsApp, not app orders. Identify customers by their WhatsApp phone number; a conversation must not require an app account or order. Use a separate conversation-to-courier assignment, never the order assignment as its basis.

**Why:** The user explicitly replaced the earlier draft that extended mandaditos chat with purchase-decision buttons. Their instruction is “Por la app, con control”.

**How to apply:** The administrator sees conversations in the main dashboard, assigns or reassigns couriers, supervises all messages and retains assignment history. Couriers reply and send purchase photos from Changuito; customers receive them on the business WhatsApp number without installing the app. Customer WhatsApp photos must reach the courier in the CRM. Closing a case archives its conversation without deleting history. Preserve the existing order-bound chat for customers who order within the app and their assigned couriers. Before implementing, confirm separate Supabase storage and the official WhatsApp Business webhook and send API flow. Do not reuse the superseded “Sí, cómpralo / Busca otra opción / No lo compres” model.

## Test phase boundary

Use Meta's official Cloud API directly, without an intermediary messaging subscription, and test with Meta's test number only. The real business number remains in the cellphone's WhatsApp Business app: do not register, migrate or otherwise change it during this phase.

**Why:** The user explicitly requested a test-number base while keeping live WhatsApp intake untouched.

**How to apply:** Keep real delivery verification separate from mocked provider/browser tests. A successful local suite is not evidence of a real WhatsApp delivery. Actual testing requires the user's Meta test credentials, approved recipient and a reachable subscribed webhook; never claim those are configured from code alone.

## Bot and order link (Dec 2026)

The user asked (Dec 28, 2026) for the WhatsApp bot to take orders and hand them to the app so they can delegate the whole operation: the bot creates `canal='whatsapp'` orders after an explicit "sí", and when a courier takes one of those orders the conversation is assigned to that courier automatically.

**Why:** the user wants orders to enter the app without them relaying each one, and couriers to talk with customers directly.

**How to apply:** keep it additive and behind `WHATSAPP_BOT_ENABLED=true`. Manual admin assignment and the in-app order chat stay as they were; only orders created by the bot are linked (`whatsapp_pedidos`). The test-number boundary above still holds: no migration of the real business number.

## Canales y pedidos por HTTP (ene 2027)
- `WHATSAPP_CANAL` elige la conexión: `meta_prueba` (predeterminado), `meta` (app propia) o `360dialog` (coexistencia con el WhatsApp Business del celular). El bot no cambia.
- El número real 222 333 9999 sigue bloqueado salvo `WHATSAPP_NUMERO_REAL_AUTORIZADO` con ese número, y nunca en `meta_prueba`. Esa variable la pone solo Gallo.
- Ecos del celular (`smb_message_echoes`) se guardan con `origen='celular'` y pausan al bot 12 h.
- `POST /api/whatsapp/pedido`: HMAC con tiempo, precios del catálogo, una vez por clave (RPC `whatsapp_pedido_http`).

# Estado de Changuito Express

Última actualización: 29 dic 2026, por Claude Duet. Revisado contra `main` (commit `b7d5e96`), los PR del repo y la base de Supabase "Changuito App 3.3" (solo lectura).

## Publicado en `main` (producción en Vercel)

### PR #6: rediseño visual (fusionado el 28 dic 2026)
- La app tiene ahora la cara de la página web: colores nuevos, letra de títulos, piezas 3D, modo oscuro azul noche, panel del negocio con encabezado verde.
- Solo presentación: no cambió pedidos, pagos, precios, base de datos ni WhatsApp.
- Reglas para seguir y detalle archivo por archivo: `docs/rediseno-visual.md`.
- Falta del rediseño: el panel del repartidor (`src/RepasDashboard.tsx`) tomó los colores pero conserva su acomodo y emojis de antes.

### PR #3: pedidos en vivo y comisión real (fusionado el 28 dic 2026)
- `DashboardNegocio`: pestaña "Pedidos" (la primera), se actualiza sola (cada 15 s + realtime de Supabase) y avisa de pedidos nuevos. "Ventas" filtra por `negocio_id` y muestra venta, comisión y lo que le queda al negocio.
- `AdminGodMode`: la comisión usa la tasa de cada negocio (`merchants.commission`) y ya no cobra sobre el envío. Se quitó la constante fija `COMISION_PCT`.
- Lógica en `src/comisiones.js` (+ `.d.ts`), pruebas en `tests/comisiones.test.js`.
- Supabase (aplicado): trigger `pedidos_calcular_comision` llena `ganancia_admin` y `ganancia_negocio` en cada pedido nuevo (subtotal × comisión del negocio). La tabla `pedidos` está en `supabase_realtime`. Ejemplo probado: $200 al 10% = $20 para Changuito, $180 para el negocio.
- Para ver la pestaña Pedidos, la cuenta tiene que estar ligada a un negocio en `merchant_admins`.

### Antes
- PR #2: rediseño de la app (misma familia que la web QR, cada negocio con su identidad en `src/marcas.ts`).

## En borrador, sin publicar

### PR #5: bot de WhatsApp que toma pedidos (rama `whatsapp-bot-pedidos`)
Montado sobre el CRM de WhatsApp que ya existía (`server/whatsapp`, `api/whatsapp`, `WhatsAppCrm.tsx`, `docs/whatsapp-crm.md`; Cloud API directa de Meta).
- `bot.js`: etapas armando, direccion, pago, confirmar, en_curso, humano. Usa catálogo y precios reales. Solo crea el pedido cuando el cliente confirma. Se calla si alguien del equipo atiende o el cliente pide una persona.
- RPC `whatsapp_crear_pedidos`: crea el pedido con canal `'whatsapp'` y guarda subtotal y costo de envío (para que funcione el trigger de comisión). Envío estimado: $50 + $15 por negocio extra; el repartidor lo confirma.
- Trigger `whatsapp_pedido_tomado`: cuando un repartidor toma el pedido, la conversación se le asigna sola.
- `notify` en `crm.js`: avisa al cliente por WhatsApp en cada cambio de estatus.
- `whatsapp_bot_reserve_send` evita mensajes duplicados.
- Apagado salvo `WHATSAPP_BOT_ENABLED=true`. El número real está bloqueado en código; solo funciona con el número de prueba de Meta.
- Pruebas: 13 del bot pasan; SQL probado en Postgres 16 local; tipos y build pasan.
- Su base es `main` anterior al PR #6 (commit `8390e94`). GitHub lo marca sin conflictos, pero conviene actualizarlo sobre `main` antes de publicarlo.

### PR #4: ChanguiBot abre el encargo cuando el cliente nombra una tienda (rama `claude/modest-ritchie-nq2mpf`)
- Arregla el error de "ve al Walmart". No comparte archivos con el PR #5.

## Pendientes del bot de WhatsApp (nada de esto está hecho)
1. Gallo crea la app y el número de prueba en Meta. (Gallo eligió empezar con el número de prueba.)
2. Aplicar en Supabase el SQL del PR #5. Al 29 dic, la función `whatsapp_crear_pedidos` todavía no existe en la base.
3. Poner las variables del servidor en Vercel (tokens de Meta, `WHATSAPP_BOT_ENABLED`).
4. Publicar el webhook y registrarlo en Meta.
5. Plantillas de mensaje de Meta: **no creadas todavía**. Los avisos fuera de la ventana de 24 h las van a necesitar.
6. Número real: después, cuando el negocio esté verificado en Meta Business (todavía no lo está).

Ya revisado el 29 dic: en `pedidos`, `cliente_id`, `cliente_email` y `canal` aceptan NULL, y `canal` no tiene restricción, así que acepta `'whatsapp'`.

## Decisiones abiertas de Gallo (no cambiar sin su sí)
- Comisión: 95 negocios tienen 15% y 51 tienen 10% (`merchants.commission`). Gallo lo va a decidir.
- Ligar la cuenta de Gallo a un negocio en `merchant_admins` para que vea la pestaña Pedidos.
- Alta en el SAT y verificación en Meta Business: Gallo las deja para el final.

## Cómo mantener este archivo
- Quien cambie algo importante (Claude Code o Claude Duet) actualiza este archivo en el mismo PR: qué cambió, en qué PR y con fecha. Cambia también la línea de "Última actualización".
- Cuando un PR se fusione, pásalo de "En borrador" a "Publicado". Cuando Gallo decida algo, muévelo de "Decisiones abiertas" a donde toque, con su respuesta.
- Escribe en español sencillo y corto. Nada de tokens, claves, correos ni datos personales.
- Claude Duet es el asistente de Gallo en la app de Claude: también trabaja en este repo y lee este archivo.

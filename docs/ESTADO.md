# Estado de Changuito Express

Última actualización: 31 dic 2026, por Claude Code (agrega el PR #10). Revisado por Claude Duet contra `main` (commit `5dfd07d`), los PR del repo y la base de Supabase "Changuito App 3.3" (solo lectura).

## Publicado en `main` (producción en Vercel)

### PR #11: casilla del volante de publicidad (Claude Duet, publicada con el sí de Gallo del 30 dic 2026 en la noche)
Lo pidió Gallo el 30 dic: los repartidores no siempre entregan los volantes.
- **Panel del repartidor:** en cada pedido en camino hay una casilla «Volante entregado» y un botón «No traigo volantes». Para tocar «Marcar entregado» hay que contestar una de las dos.
- **Nunca detiene una entrega:** si no hay señal o falta el SQL, el pedido se cierra igual y queda sin dato de volante. God Mode puede marcar entregado sin contestar.
- **God Mode:** el detalle del pedido dice «Publicidad: volante entregado» o «no traía volantes».
- **Para apagarlo** cuando no haya volantes: `PEDIR_VOLANTE = false` en `src/volantes.js`.
- **Supabase, aplicado:** `supabase_volantes.sql`. Agrega la columna `pedidos.volante` y la función `registrar_volante` (solo contesta el repartidor asignado). No cambia permisos de la tabla; el SQL del PR #5 se puede correr después sin problema.
- Toca `RepasDashboard.tsx` y `AdminGodMode.tsx` en líneas distintas a las de los PR #5 y #10.
- **Falta:** verlo en un celular con una cuenta de repartidor. Solo sirve en pedidos que el repartidor cierra desde la app; al 31 dic hay una sola cuenta de repartidor.
- La otra mitad, la sección «Anunciantes» de la página web, sigue en borrador (PR #2 de `changuito-qr-web`) hasta tener negocios reales.

### Regla nueva: auditor antes de entregar (Claude Duet, con el sí de Gallo del 31 dic 2026)
- Los trabajos grandes los revisa y califica un subagente aparte antes de entregarlos, con máximo tres revisiones (Gallo lo subió de dos a tres el mismo día). La regla está en `CLAUDE.md`, aquí y en `changuito-qr-web`. No cambia la app ni los permisos.

### Fusionados la noche del 29 dic 2026 (PR #4, #9 y #8)
- **PR #4, ChanguiBot y Mandaditos:** al nombrar una tienda («ve al Walmart»), el chat abre el encargo de esa tienda con el texto del cliente. Nada entra al carrito hasta que la persona toca «Agregar al carrito». Si nombra dos tiendas, pide una a la vez.
- **PR #9, rediseño segunda etapa:** panel del repartidor con un botón grande por estado, cuánto cobrar y «Cómo llegar»; panel de administración con lo urgente arriba; la app abre más ligera (fotos ligeras y solo cuando se van a ver); carga, entrada y pedido confirmado siguen la hora de Puebla (`?hora=18:00` para probar otra); seguimiento con la moto avanzando según el estado real.
- **PR #8, monedero y arranque:** ChanguiMonedero vuelve a la tarjeta dorada (como la pidió Gallo); arranque de Android en blanco con el logotipo; escena de carga con Lomas y los volcanes, de día o de noche.
- Los tres son presentación o ChanguiBot: no cambian precios, envío, pagos, `api/`, `server/` ni la base de datos. Para deshacer, se revierte la fusión.
- **Falta:** que Gallo los pruebe en su celular con su cuenta y haga un pedido de prueba verdadero. Ningún PR se probó en un teléfono real.
- Pruebas que ya fallaban en `main` según el PR #8: God Mode, dictado y CRM de WhatsApp (3 de 103). La de YARVIS «tampered action approvals» falla a veces (según el PR #9).
- Propuesta del PR #9, sin hacer: borrar `src/Dashboard.bak.tsx`, que nada usa.

### PR #6: rediseño visual (fusionado el 28 dic 2026)
- La app tiene ahora la cara de la página web: colores nuevos, letra de títulos, piezas 3D, modo oscuro azul noche, panel del negocio con encabezado verde.
- Solo presentación: no cambió pedidos, pagos, precios, base de datos ni WhatsApp.
- Reglas para seguir y detalle archivo por archivo: `docs/rediseno-visual.md`.
- El panel del repartidor quedó con la cara nueva en el PR #9.

### PR #3: pedidos en vivo y comisión real (fusionado el 28 dic 2026)
- `DashboardNegocio`: pestaña "Pedidos" (la primera), se actualiza sola (cada 15 s + realtime de Supabase) y avisa de pedidos nuevos. "Ventas" filtra por `negocio_id` y muestra venta, comisión y lo que le queda al negocio.
- `AdminGodMode`: la comisión usa la tasa de cada negocio (`merchants.commission`) y ya no cobra sobre el envío. Se quitó la constante fija `COMISION_PCT`.
- Lógica en `src/comisiones.js` (+ `.d.ts`), pruebas en `tests/comisiones.test.js`.
- Supabase (aplicado): trigger `pedidos_calcular_comision` llena `ganancia_admin` y `ganancia_negocio` en cada pedido nuevo (subtotal × comisión del negocio). La tabla `pedidos` está en `supabase_realtime`. Ejemplo probado: $200 al 10% = $20 para Changuito, $180 para el negocio.
- Para ver la pestaña Pedidos, la cuenta tiene que estar ligada a un negocio en `merchant_admins`.

### Antes
- PR #2: rediseño de la app (misma familia que la web QR, cada negocio con su identidad en `src/marcas.ts`).

## En borrador, sin publicar

### PR #10: Restaurantes, barra nueva y registro de negocios (rama `claude/keen-gates-xg6fpt`, 31 dic 2026)
- Barra de abajo sin Directorio (sigue en el menú) y con Súper grande al centro. Restaurantes con portada, «Abiertos ahora», categorías en círculo con iconos 3D (`src/components/IconoCategoria.tsx`) y anuncios hasta abajo, cada uno con su destino.
- ChanguiBot en botón flotante y solo con dictado: Gallo pidió quitar la conversación por voz.
- Registro de negocios (`src/RegistroNegocio.tsx`) con validación de zona, y «Negocios que quieren entrar» en God Mode, pestaña Restaurantes (`src/admin/AdminSolicitudes.tsx`).
- **Supabase, sin aplicar:** `supabase_solicitudes_negocio.sql`. Solo agrega una tabla, un bucket privado y tres funciones. Se aplica junto con la publicación, con el sí de Gallo.
- Corrige God Mode: guardar un negocio fallaba por usar columnas de horario que no existen.
- Repartidor: la pantalla no se apaga con una entrega en camino (una línea en `RepasDashboard.tsx`; se une sin conflictos con el PR #5).
- Las 3 pruebas de navegador que fallaban en `main` (God Mode, dictado y CRM) pasan: necesitan el servidor de pruebas encendido en el puerto 5173.
- Por decidir: en God Mode, el interruptor abierto/cerrado no cambia lo que ve el cliente cuando el negocio tiene horario; manda el horario.

### PR #5: bot de WhatsApp que toma pedidos (rama `whatsapp-bot-pedidos`)
Montado sobre el CRM de WhatsApp que ya existía (`server/whatsapp`, `api/whatsapp`, `WhatsAppCrm.tsx`, `docs/whatsapp-crm.md`; Cloud API directa de Meta).
- `bot.js`: etapas armando, direccion, pago, confirmar, en_curso, humano. Usa catálogo y precios reales. Solo crea el pedido cuando el cliente confirma. Se calla si alguien del equipo atiende o el cliente pide una persona.
- RPC `whatsapp_crear_pedidos`: crea el pedido con canal `'whatsapp'` y guarda subtotal y costo de envío (para que funcione el trigger de comisión). Envío estimado: $50 + $15 por negocio extra; el repartidor lo confirma.
- Trigger `whatsapp_pedido_tomado`: cuando un repartidor toma el pedido, la conversación se le asigna sola.
- `notify` en `crm.js`: avisa al cliente por WhatsApp en cada cambio de estatus.
- `whatsapp_bot_reserve_send` evita mensajes duplicados.
- Apagado salvo `WHATSAPP_BOT_ENABLED=true`. El número real está bloqueado en código; solo funciona con el número de prueba de Meta.
- Pruebas: 13 del bot pasan; SQL probado en Postgres 16 local; tipos y build pasan.
- Ya está actualizado sobre el `main` actual (`5dfd07d`, con #4, #9 y #8) y GitHub lo marca sin conflictos. También guarda los productos del pedido en `items_detalle`, igual que el checkout de la app. Revisado el 31 dic 2026.

## Qué sigue, en orden (31 dic 2026)
1. Gallo da el sí al PR #10. Claude Code aplica `supabase_solicitudes_negocio.sql`, publica y revisa en vivo.
2. Gallo prueba en su celular: un pedido de prueba, un registro de negocio y el ChanguiBot, escrito y dictado.
3. Claude Duet actualiza el PR #5 sobre el `main` nuevo, corre todas las pruebas y le dice a Gallo qué cambia.
4. Sigue el bot de WhatsApp, solo con el número de prueba de Meta y con el sí de Gallo en cada paso (ver la lista de abajo).
5. Widget de Android de Jarvis: lo lleva Claude Code y espera la aprobación de Gallo.

### Quién lleva qué
- **Claude Code:** coordina la programación; la app (PR #10), la página web y el dashboard Jarvis.
- **Claude Duet:** el bot de WhatsApp (PR #5) y este archivo al día.
- **Programador de la app:** otra sesión de Claude Code, con permiso de Gallo. No cambiar `DashboardNegocio.tsx` sin avisarle.

### Encargo para Claude Duet
- Revisar el PR #10 sin modificarlo y decirle a Gallo si hay un error o algo que choque con el bot.
- Mientras el PR #10 no se publique, no cambiar sus archivos. Si el bot necesita `AdminGodMode.tsx` o `RepasDashboard.tsx`, que sea lo mínimo y avisar.
- Preparar, en español sencillo, los pasos que le tocan a Gallo en Meta.

## Pendientes del bot de WhatsApp (nada de esto está hecho)
1. Gallo crea la app y el número de prueba en Meta. (Gallo eligió empezar con el número de prueba.)
2. Aplicar en Supabase el SQL del PR #5. Al 30 dic, la función `whatsapp_crear_pedidos` todavía no existe en la base.
3. Poner las variables del servidor en Vercel (tokens de Meta, `WHATSAPP_BOT_ENABLED`).
4. Publicar el webhook y registrarlo en Meta.
5. Plantillas de mensaje de Meta: **no creadas todavía**. Los avisos fuera de la ventana de 24 h las van a necesitar.
6. Número real: después, cuando el negocio esté verificado en Meta Business (todavía no lo está).

Ya revisado el 29 dic: en `pedidos`, `cliente_id`, `cliente_email` y `canal` aceptan NULL, y `canal` no tiene restricción, así que acepta `'whatsapp'`.

## Decisiones abiertas de Gallo (no cambiar sin su sí)
- Comisión: 95 negocios tienen 15% y 51 tienen 10% (`merchants.commission`). Gallo lo va a decidir.
- Ligar la cuenta de Gallo a un negocio en `merchant_admins` para que vea la pestaña Pedidos.
- Alta en el SAT y verificación en Meta Business: Gallo las deja para el final.
- Qué número de WhatsApp recibe los mensajes de publicidad.
- Horarios sin confirmar: Philly Steak, Chuchos Special, Delicias Cabo San Lucas y Tacos Trípoli.
- En God Mode, qué manda cuando un negocio tiene horario: el interruptor abierto/cerrado o el horario.

## Cómo mantener este archivo
- Quien cambie algo importante (Claude Code o Claude Duet) actualiza este archivo en el mismo PR: qué cambió, en qué PR y con fecha. Cambia también la línea de "Última actualización".
- Cuando un PR se fusione, pásalo de "En borrador" a "Publicado". Cuando Gallo decida algo, muévelo de "Decisiones abiertas" a donde toque, con su respuesta.
- Escribe en español sencillo y corto. Nada de tokens, claves, correos ni datos personales.
- Claude Duet es el asistente de Gallo en la app de Claude: también trabaja en este repo y lee este archivo.

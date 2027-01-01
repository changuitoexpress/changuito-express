# WhatsApp CRM — fase de prueba directa con Meta

## Alcance y límites

El CRM no usa `pedidos`, `mensajes_chat` ni la asignación por pedido.
Los contactos se identifican por teléfono internacional, sin cuenta en la app.
El administrador ve la bandeja completa del canal de prueba y puede asignar,
reasignar, retirar la asignación y archivar. Cada repartidor solo accede a sus
conversaciones asignadas. El historial incluye cambios de responsable.

El número real de atención permanece en WhatsApp Business del celular.
Este código no registra, elimina, migra ni configura números en Meta.
Solo usa lectura de metadatos, carga/descarga de medios y envío de mensajes.
El modo habilitado es exclusivamente `test`, con una lista explícita de
destinatarios de prueba. El backend rechaza el número real como emisor.

La integración es directa con Graph API, sin intermediario ni suscripción a
un proveedor de mensajería. Esto no garantiza que Meta, el alojamiento o la
base de datos sean gratuitos fuera de los límites de prueba de sus cuentas.
El número de prueba y los destinatarios deben estar autorizados por Meta.
El nombre que vea el destinatario será el del perfil del número de prueba
de Meta; este código no puede aprobar un nombre comercial.

## Tablas y almacenamiento

El SQL aditivo está dentro de `supabase_admin_upgrade.sql`, delimitado por
`WHATSAPP_CRM_BEGIN` y `WHATSAPP_CRM_END`. Para una instalación nueva del CRM,
aplicar solo ese bloque en una transacción con la herramienta de migraciones;
no es necesario volver a ejecutar todo el historial de administración.

- `whatsapp_contactos`: teléfono internacional único, nombre mostrado.
- `whatsapp_conversaciones`: contacto + identificador del número empresarial
  únicos; estado, responsable, última entrada y bloqueo corto de envío.
- `whatsapp_mensajes`: contenido, dirección, autor, medio privado,
  identificador Meta único, nonce de envío y estado.
- `whatsapp_asignaciones`: responsable anterior/nuevo, actor y evento.
- `whatsapp_webhook_events`: eventos persistentes, intentos y lease de proceso.
- Bucket privado `whatsapp-crm`: JPEG/PNG. No hay política de lectura pública.

Todas las tablas tienen RLS. Los navegadores no tienen permisos de escritura
ni de ejecución sobre los RPC privilegiados. El backend autentica la sesión,
consulta el rol real y verifica la conversación; los RPC vuelven a comprobar
los permisos de mutación. Las fotos se entregan con URLs firmadas de 60 segundos.
Revocar acceso evita nuevas consultas/URLs, pero no puede retirar bytes que
un usuario ya recibió o descargó.

Cerrar archiva sin borrar. Un mensaje nuevo posterior al cierre reabre la
conversación sin responsable y registra el evento; una repetición antigua del
webhook no reabre el caso. No se importan automáticamente conversaciones
históricas del WhatsApp Business del celular.

## Configuración exclusiva del servidor

No poner credenciales de Meta ni la clave service-role en variables `VITE_`.
Las dos variables Supabase `VITE_` existentes son las públicas que ya usa la app.

| Variable | Uso |
| --- | --- |
| `WHATSAPP_MODE` | Debe ser `test` |
| `WHATSAPP_GRAPH_VERSION` | Versión habilitada de Graph; por defecto `v27.0` |
| `WHATSAPP_TEST_PHONE_NUMBER_ID` | Phone Number ID del número de prueba de Meta, no el teléfono ni el WABA ID |
| `WHATSAPP_ALLOWED_RECIPIENTS` | Teléfonos internacionales autorizados para la prueba, separados por comas, solo dígitos con código de país |
| `WHATSAPP_BOT_ENABLED` | Opcional. `true` enciende ChanguiBot en el número de prueba; cualquier otro valor lo deja apagado |
| `GEMINI_API_KEY` | La misma clave del servidor que ya usa ChanguiBot en la app; la necesita el bot de WhatsApp |
| `WHATSAPP_ACCESS_TOKEN` | Token de prueba obtenido en Meta; puede caducar |
| `WHATSAPP_APP_SECRET` | App Secret de la misma aplicación Meta; valida firmas POST |
| `WHATSAPP_VERIFY_TOKEN` | Cadena privada elegida para la verificación inicial del webhook |
| `SUPABASE_SERVICE_ROLE_KEY` | Acceso exclusivo del backend a tablas y almacenamiento |
| `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` | Proyecto existente y autenticación de sesiones |

Guardar las credenciales mediante el formulario de secretos, nunca en código,
capturas, issues ni chat. Las variables de Replit no se trasladan a Vercel.
Configurar el entorno de destino antes de publicar.

## Alta de la prueba sin tocar el número real

1. En la aplicación de Meta para desarrolladores, abrir la configuración/API
   de WhatsApp y seleccionar su **número de prueba**. No elegir agregar,
   registrar o migrar el número real.
2. Autorizar un teléfono receptor en la lista de destinatarios de prueba de
   Meta. Copiar el Phone Number ID del número de prueba al formulario seguro.
3. Configurar las variables del servidor. El token debe tener los permisos
   de WhatsApp correspondientes al número de prueba.
4. Publicar este código en un backend HTTPS accesible públicamente. No
   usar una vista previa privada o efímera como callback permanente.
5. Configurar en Meta la URL pública verificada más `/api/whatsapp/webhook`
   y el mismo `WHATSAPP_VERIFY_TOKEN`. Suscribir la aplicación/cuenta al
   campo `messages`; el webhook debe incluir el Phone Number ID esperado.
6. Desde el WhatsApp del receptor autorizado, escribir al número de prueba.
   Abrir God Mode → WhatsApp (o su acceso en Resumen), asignar un repartidor
   y comprobar el recorrido de texto y fotos en ambos sentidos.
7. En el panel del repartidor → WhatsApp, comprobar que solo aparece el caso
   asignado. Reasignarlo y verificar pérdida de acceso del anterior.
8. Comprobar estados de Meta, historial, archivo y reapertura con una entrada
   nueva. No confundir aceptación del API con entrega al teléfono.

No hay URL de webhook operativo hasta publicar y comprobar el dominio
real. Que el código exista o que la verificación GET funcione no confirma
la suscripción ni la llegada de mensajes POST reales.

## Rutas y procesamiento

- `GET /api/whatsapp/webhook`: responde al challenge válido de Meta.
- `POST /api/whatsapp/webhook`: verifica `X-Hub-Signature-256` sobre los
  bytes originales; por eso `api.bodyParser` está deshabilitado.
- `/api/whatsapp/crm?action=list|detail|media`: lecturas autenticadas.
- `POST /api/whatsapp/crm?action=assign|archive`: administrador.
- `POST /api/whatsapp/crm?action=send`: administrador o responsable vigente.
- `POST /api/whatsapp/crm?action=retry`: reprocesa un evento pendiente.

El webhook guarda primero el evento antes de procesarlo. Las repeticiones
se deduplican por identificador Meta, y los estados no retroceden de leído
a enviado. Se procesa un evento por solicitud para acotar el tiempo de
funciones serverless; si faltan eventos o falla el proceso responde 503,
permitiendo el reintento de Meta. La bandeja muestra los eventos pendientes
y el administrador puede reprocesar uno por pulsación. No existe un worker
permanente o cron pagado; si Meta agota sus reintentos, hay que usar esa opción.

Los envíos salientes tienen un nonce y una reserva atómica. Un corte de red
después de enviar puede dejar resultado `unknown`; no se reenvía solo.
Un bloqueo vencido se convierte en desconocido al consultar la bandeja.
Reasignar o archivar se bloquea mientras existe un envío reservado vigente.

Texto hasta 4096 caracteres; descripción de foto hasta 1024. Fotos salientes
JPEG/PNG de hasta 2 MB; entrantes hasta 5 MB. Otros tipos de mensaje se
registran como no compatibles. Solo respuestas libres dentro de las 24 horas
desde la última entrada; fuera de esa ventana se bloquea el envío y se informa
que hace falta una plantilla aprobada. Esta base no gestiona plantillas.

## Verificación y evidencia

- `node --test tests/whatsappCrm.test.js`: backend y Graph simulados, sin
  envíos externos reales.
- `tests/whatsappCrm.database.sql`: prueba transaccional contra PostgreSQL
  de permisos/RLS, idempotencia, asignación y archivo; revierte sus fixtures.
- `node --test tests/whatsappCrm.browser.test.js`: pantallas con fixtures
  aislados; bloquea acceso a Graph y no escribe datos reales.
- `npm run check`: revisión global del proyecto.

Las pruebas simuladas no prueban entrega de Meta a un WhatsApp real.
La comprobación real requiere credenciales válidas, número de prueba,
receptor autorizado, despliegue y webhook suscrito.

## Referencias oficiales

## Publicación en Replit

El servidor de producción es `npm start` (`server/production.js`), no
`vite preview`: sirve `dist` y las rutas API con los cuerpos originales para
verificar firmas. Construir con `npm run build` y publicar como Autoscale.
El servidor escucha en `PORT` o 5000 y no arranca si falta la configuración
de WhatsApp de prueba o de Supabase. No registrar claves en archivos.

Antes de publicar, revisar **Publishing → Production app secrets** para
incluir `WHATSAPP_TEST_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`,
`WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`,
`WHATSAPP_ALLOWED_RECIPIENTS`, `SUPABASE_SERVICE_ROLE_KEY`,
`VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
Conservar `WHATSAPP_MODE=test` y `WHATSAPP_GRAPH_VERSION=v27.0`.
La existencia de secretos en desarrollo no acredita su instalación en el
proceso publicado. Los asistentes y pagos mantienen sus variables actuales.

El usuario confirma Publish en el panel. Después obtener el dominio real
desde el estado del despliegue y verificar por HTTPS el challenge con el
verify token (sin imprimirlo) y rechazo de POST sin firma antes de entregar
`<dominio-publicado>/api/whatsapp/webhook`. No usar la URL de desarrollo ni
afirmar publicación o suscripción de Meta a partir de una prueba local.
El webhook debe ser accesible para Meta, sin una pantalla de acceso del
alojamiento; la bandeja conserva la autenticación de la aplicación.

### Referencias oficiales

- [Mensajes y ventana de atención](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/send-messages)
- [Inicio con Cloud API](https://developers.facebook.com/docs/whatsapp/cloud-api/get-started)
- [Webhooks](https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks)

## ChanguiBot por WhatsApp (fase de prueba)

Se activa solo con `WHATSAPP_BOT_ENABLED=true` en el servidor, además de la
configuración de prueba de arriba y `GEMINI_API_KEY`. Sin esa variable, el
CRM se comporta exactamente igual que antes. Sigue bloqueado al número de
prueba de Meta y a la lista `WHATSAPP_ALLOWED_RECIPIENTS`.

Recorrido para el cliente (todo por WhatsApp, sin cuenta en la app):

1. Escribe lo que quiere. ChanguiBot (el mismo modelo del asistente de la app)
   arma una propuesta con IDs del catálogo; el servidor calcula precios con
   `products` y `merchants`, nunca con el modelo.
2. Responde **SÍ** → el bot pide la dirección → pide forma de pago
   (efectivo o transferencia) → muestra el resumen final.
3. Con el **SÍ** final, el servidor vuelve a revisar precios y disponibilidad.
   Si algo cambió, muestra la propuesta otra vez y no crea nada.
4. Si todo coincide, `whatsapp_crear_pedidos` crea un pedido `pendiente` por
   negocio con `canal='whatsapp'`, `detalle` (productos, envío estimado y
   teléfono del cliente) y lo liga a la conversación en `whatsapp_pedidos`.
   El envío es estimado: $50 base + $15 por negocio extra (máximo 4 negocios).
5. El pedido aparece en **Disponibles** de los repartidores. Cuando uno lo toma,
   el trigger `whatsapp_pedido_tomado` le asigna la conversación (queda en el
   historial de asignaciones) y el repartidor habla directo con el cliente
   desde su pestaña WhatsApp. El bot deja de contestar en esa conversación.
6. Cada cambio de estatus hecho desde el panel del repartidor o God Mode llama
   `POST /api/whatsapp/crm?action=notify`, que avisa al cliente una sola vez
   por etapa (preparando, en camino, entregado, cancelado).

Reglas de seguridad del bot:

- El catálogo del bot sigue las reglas de la app, copiadas en
  `server/whatsapp/reglasCatalogo.js`: solo negocios abiertos (`horarioNegocio.ts`),
  precios mayores a $0 (`priceGuard.ts`) y sin productos ocultos
  (`productOptions.ts`). Una prueba compara la copia con los archivos `.ts`.
  Se vuelve a revisar en el sí final.
- Los productos con salsa incluida (Wings Army) piden las salsas antes de la
  dirección; van en el nombre del producto: «2 × Alitas x6 (Buffalo, BBQ Clásica) ($240)».
- Si Meta rechaza una respuesta del bot, el reintento del mismo evento manda el
  mismo texto otra vez. Un envío sin confirmación (`unknown`) no se repite.

- Nada se crea sin un "sí" explícito; las respuestas del modelo nunca llevan
  precios ni IDs.
- Cada mensaje entrante se contesta una sola vez (nonce determinista por
  `wamid`); los reintentos de Meta no duplican respuestas ni pedidos.
- Si alguien del equipo tiene la conversación asignada, o escribió en ella en las
  últimas 2 horas, el bot no contesta.
  Si el cliente pide "una persona" o "asesor", el bot se pausa 12 horas.
- Los avisos de estatus solo salen dentro de la ventana de 24 horas; fuera de
  ella se informa que hace falta una plantilla aprobada (no se gestionan aquí).

SQL: bloque aditivo `WHATSAPP_BOT_BEGIN` … `WHATSAPP_BOT_END` dentro de
`supabase_admin_upgrade.sql`, después del bloque del CRM. Agrega la columna
`pedidos.detalle` si no existe, las tablas `whatsapp_bot_estado` y
`whatsapp_pedidos`, dos RPC solo para el backend y el trigger. Prueba
transaccional: `tests/whatsappBot.database.sql`. Prueba simulada del flujo:
`node --test tests/whatsappBot.test.js`.

Antes de aplicarlo en la base real, confirmar que `pedidos.cliente_id` y
`pedidos.cliente_email` aceptan NULL y que `canal` acepta `'whatsapp'`; el
bot crea pedidos sin cuenta de cliente.

## Canales: prueba, app propia o coexistencia (enero 2027)

El bot, el CRM y los pedidos son los mismos en los tres canales; solo cambia
por dónde entran y salen los mensajes. Se elige con `WHATSAPP_CANAL`:

| Canal | Para qué | Variables |
|---|---|---|
| `meta_prueba` (predeterminado) | Número de prueba de Meta, hasta 5 destinatarios | Las de arriba, con `WHATSAPP_MODE=test` |
| `meta` | App propia en Meta con un número nuevo, sin coexistencia | `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ALLOWED_RECIPIENTS` |
| `360dialog` | Coexistencia: el mismo WhatsApp Business del celular y el bot a la vez | `WHATSAPP_360DIALOG_API_KEY`, `WHATSAPP_WEBHOOK_TOKEN` (32+ caracteres), `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_DISPLAY_NUMBER`, `WHATSAPP_ALLOWED_RECIPIENTS` |

- `WHATSAPP_ALLOWED_RECIPIENTS=todos` deja que el bot atienda a cualquier
  cliente. No se acepta en el número de prueba. Para la primera prueba de
  coexistencia conviene dejar una lista corta de números de confianza.
- El número de pedidos (222 333 9999) sigue bloqueado en todo el código. Solo se
  puede usar por `meta` o `360dialog`, y solo si además se pone ese mismo número
  en `WHATSAPP_NUMERO_REAL_AUTORIZADO`. Esa variable es el sí de Gallo: nadie más
  la pone. En `meta_prueba` nunca se permite.
- 360dialog no firma sus webhooks como Meta. Al configurar su webhook se agrega
  el encabezado `x-changuito-token` con el valor de `WHATSAPP_WEBHOOK_TOKEN`
  (API de 360dialog: `POST /v1/configs/webhook` con `url` y `headers`). Sin ese
  encabezado el servidor responde 401.
- 360dialog espera la respuesta en 5 segundos: el webhook guarda el evento,
  contesta 200 y el bot trabaja en segundo plano (`waitUntil` de Vercel). Por eso
  el canal `360dialog` necesita Vercel; en `server/production.js` no hay segundo
  plano y una respuesta lenta hace que 360dialog reintente (sin duplicar nada).
  Si algo falla, el evento queda guardado. Cada webhook nuevo reintenta un estado
  de entrega viejo (hasta 5 intentos); los mensajes de clientes viejos no se
  reintentan solos, para que el bot no conteste horas tarde. El admin puede
  reintentar desde el CRM.
- 360dialog liga una clave a un número, y el número de `WHATSAPP_DISPLAY_NUMBER`
  debe ser el mismo de esa clave: es con el que se revisa la protección del número
  real antes de enviar. Los eventos que no dicen su número se rechazan.
- Orden al publicar: primero el SQL de este bloque en Supabase y después el
  código. Si el código llega antes, el bot sigue contestando, pero los ecos del
  celular fallan hasta que exista la columna `origen`.
- Lo que Gallo manda desde el celular llega como `smb_message_echoes`. Se guarda
  como mensaje de salida con `origen = 'celular'` (el CRM lo marca "Desde el
  celular") y pausa al bot 12 horas en ese chat, para no contestar encima de él.
- Lo que cambia en el celular con la coexistencia (según la guía de Meta): no hay
  listas de difusión, mensajes temporales, "ver una vez" ni ubicación en vivo; se
  desligan los dispositivos vinculados y WhatsApp para Windows no funciona; hay
  que abrir la app al menos cada 13 días. Se deshace en WhatsApp Business >
  Ajustes > Cuenta > Plataforma empresarial > Desconectar.

## Pedidos por HTTP (`POST /api/whatsapp/pedido`)

Para que otro bot que ya tomó el pedido lo meta a la app. Apagado salvo
`PEDIDOS_HTTP_ACTIVO=true`.

- Firma: `X-Changuito-Tiempo` (segundos Unix, vale 5 minutos) y
  `X-Changuito-Firma: sha256=<hex>`, HMAC-SHA256 con `PEDIDOS_HTTP_SECRETO`
  (32+ caracteres) sobre `"<tiempo>.<cuerpo exacto>"`.
- Cuerpo: `{ "clave", "telefono", "nombre", "direccion", "forma_pago",
  "productos": [{ "id", "cantidad", "salsas"? }] }`. `clave` es única por pedido
  (8 a 100 caracteres: letras, números, `: . _ -`). Si la misma clave llega dos
  veces, se crea una vez y la respuesta dice `"repetido": true`.
- Los precios nunca vienen en la solicitud: se calculan con el catálogo real
  (negocios abiertos, precio confirmado, salsas de Wings Army), igual que el bot.
- Respuesta: `{ ok, repetido, pedidos: [ids], total, envio }`. Errores: 401 firma
  u hora, 409 producto cerrado o inexistente, salsas o más de 4 negocios.
- Se guarda con el mismo formato del tablero: `detalle` «2 × Nombre ($50)» y
  «Cliente por WhatsApp: Nombre · +52…», `items_detalle` [{nombre,cantidad,importe}].
  Cuando un repartidor lo toma, la conversación se le asigna igual que con el bot.
- El pedido queda en la bandeja del canal configurado (`WHATSAPP_TEST_PHONE_NUMBER_ID`
  o `WHATSAPP_PHONE_NUMBER_ID`); si no hay canal, en una bandeja "http" que el CRM
  no muestra. En México reusa el chat del cliente aunque llegue como 52… o 521….
- Los avisos de estatus por WhatsApp solo salen si el cliente escribió en las
  últimas 24 horas (regla de Meta). Un pedido de un cliente que nunca escribió a
  ese número no recibe avisos.
- Una clave repetida regresa los pedidos y totales guardados, aunque el catálogo
  haya cambiado.

# Estado de Changuito Express

Última actualización: 1 ene 2027, por Claude Duet (junta los PR #14, #18, #19, #21 y las cinco animaciones).

## Publicaciones en Vercel
- La app real es solo `changuito-express-369` (www.changuitoexpress.com). `changuito-express`, `-92o6` y `-q372` son copias viejas del mismo repositorio.
- El plan gratis acepta 100 publicaciones al día en toda la cuenta, y se llenó el 1 ene 2027. Ese día, con el sí de Gallo, se apagaron en las tres copias las versiones de prueba (`previewDeploymentsDisabled`). Siguen publicándose cuando algo entra a `main`; para quitar eso hay que desconectar el repositorio en los ajustes de cada copia.
- Cada `git push` a una rama gasta una publicación: junten sus cambios antes de subirlos.

## Publicado en `main` (producción en Vercel)

### Animación propia de cada sección (rama `animaciones-secciones`, publicada el 1 ene 2027 en la noche)
Gallo la pidió el 1 ene en la noche y autorizó publicarla sin volver a preguntarle, si pasa las pruebas y el auditor. El auditor le puso 8.6 y, ya corregida, 9.1 de 10.
- **Súper:** sube la cortina del local y la despensa pasa por la banda de la caja hasta Changuito, que termina en un caballito.
- **Mandaditos:** Changuito llega en la moto y reparte tres encargos; en cada entrega se prenden las luces y sale una palomita.
- **Shopping:** un avión da dos vueltas y deja caer las cajas, que se apilan solas; al final cae el regalo.
- **Bazar:** se arma el puesto (mesa, postes, toldo y mercancía) y una moneda llega rodando a comprar.
- **Directorio:** salen las pestañas, suena el teléfono y contestan cuatro oficios.
- Duran de 4.5 a 7.5 segundos, pasan una vez al entrar y terminan en la portada de siempre. Solo usan `transform` y `opacity`, y dibujos que la app ya tenía: las piezas son la misma imagen recortada.
- Empiezan cuando ya bajaron los dibujos; si tardan más de 1.5 s, falla uno o el celular pide menos movimiento, sale la portada de siempre. En Súper no se repite al borrar una búsqueda.
- Código: `src/components/Actos.tsx` y `src/actos.css`; `Portada` (`Changuito.tsx`) y `Cabecera` (`Mundo.tsx`) solo eligen cuál toca. Restaurantes usa el mismo arranque y se ve igual que antes. Autos y Bienes Raíces siguen con la entrada de siempre.
- Si se cambia un dibujo de `public/arte` (`super`, `casas`, `cajas`, `puesto`, `guia`), hay que volver a medir sus recortes en `Actos.tsx`.
- **Para deshacer:** revertir solo su fusión con `git revert -m 1`.

### PR #21: ChanguiBot reparte un pedido entre varios negocios (PR #21, publicado el 1 ene 2027 en la noche, pedido por Gallo)
Lo pidió Gallo: al decir «una Coca de 3 litros, de la Oriental un kilo de carne árabe, de Panareo una pizza», el bot mandaba todo a la Oriental.
- **Reparto:** el asistente recibe los menús y también las tiendas de Mandaditos (renglones `MANDADITO`), y contesta `items` y `mandaditos`. La app arma un solo pedido en pantalla y, al confirmar, pone cada cosa en el carrito con su negocio. El bot nunca envía el pedido.
- **Un solo encargo** sigue abriendo la hoja de esa tienda. Lo de súper sin negocio sale de ChanguiSuper. Lo de un negocio cerrado no entra y se avisa.
- **Redes de seguridad:** si un negocio nombrado no quedó, lo dice; una respuesta vacía no borra lo armado; si la IA falla, regresa el texto o abre el encargo cuando es claramente de una sola tienda.
- **Trato:** reglas en `server/guiaChanguiBot.js`. Dice que es un asistente, no una persona. La plática se guarda tres horas en el celular y se borra al cerrar sesión.
- Lógica en `src/changuiBot.js` y `src/detectarMandadito.js`, con pruebas. No cambia base de datos, precios, cobros ni claves.
- **Choca con el PR #5** en `server/geminiChat.js`: los dos tocan las instrucciones. Al unir, queda la función `consultarChanguiBot` del PR #5 con las instrucciones y el esquema de aquí.
- **Falta:** probar con el asistente real (la clave solo existe en producción) y en un celular.
- **Para deshacer:** revertir solo su fusión («Une changuibot-varios-negocios») con `git revert -m 1`.

### PR #14: pedido completo, avisos y pago en línea escondido (publicado el 1 ene 2027 en la noche, con el sí de Gallo)
Salió de la auditoría de la app.
- **Pedido completo:** las dos cajas (la general y la de cada negocio) piden fraccionamiento y celular a 10 dígitos, y guardan productos en `items_detalle` `[{nombre, cantidad, importe}]`, subtotal, envío, fraccionamiento y teléfono. El fraccionamiento queda en la dirección guardada, así el envío correcto sale también la siguiente vez. La caja de cada negocio ya separa un pedido por negocio.
- **`pedidos.detalle`** sigue el formato del bot («2 × Nombre ($50)»). Lo arma la base. El último renglón dice «Cliente por la app: Nombre», sin teléfono. Un mandadito sale como «1 × … · por cotizar ($0)».
- **Teléfono, referencias e instrucciones aparte:** van en la tabla `pedido_contacto`. Lo leen el administrador, el cliente y el repartidor que lleva el pedido, mientras lo lleva.
- **Avisos:** administrador y repartidores ven una franja con sonido y vibración al entrar un pedido, en cualquier pantalla de la app (`src/components/AvisoPedidos.tsx`). Revisa en vivo y cada 30 s. **Solo funciona con la app abierta**; avisar con la app cerrada necesita otra pieza (notificaciones push con claves).
- **Paneles:** repartidor y God Mode se actualizan solos, y muestran productos y botón para llamar al cliente.
- **Pago en línea:** la app pregunta a `/api/mercadopago/status?disponible=1` y solo muestra Mercado Pago cuando todas las claves están puestas. En producción pide además `MERCADOPAGO_MODE=production`.
- **Supabase, aplicado el 1 ene 2027 antes que la app:** `supabase_pedido_completo.sql` (columnas `detalle` y `fraccionamiento`, tablas `pedido_contacto` y `pedido_intentos`, función `crear_pedidos_app`). Probado en Postgres 16 local con `tests/pedidoCompleto.database.sql`. Se puede correr antes o después del SQL del PR #5.
- **Pedidos anteriores:** los 38 que ya estaban no cambiaron y siguen sin lista de productos; solo la traen los nuevos.
- **Para deshacer:** revertir la fusión del PR #14. Las columnas y tablas nuevas pueden quedarse; no estorban.
- La rama `pedido-completo-demo` es solo para probar con datos inventados: **no fusionar**.
- **Falta:** oír el aviso en un celular real y un pedido de prueba verdadero.
- **Sin duplicados:** con el SQL aplicado, si se corta la señal y el cliente vuelve a confirmar lo mismo en los siguientes 15 minutos, la base contesta con el pedido que ya entró.
- **Pendiente para cuando haya claves de Mercado Pago:** que el pago en línea guarde también teléfono e instrucciones.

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

### PR #19: menú de la esquina, orden nuevo (Claude Duet, pedido por Gallo en la llamada del 1 ene 2027)
- **Hasta arriba:** Directorio Telefónico, Bienes Raíces y Venta de Autos, con su dibujo. Siguen ChanguiMonedero, Sube tu negocio, los paneles según la cuenta y Dispositivos conectados.
- **Al final:** un acceso chico a los cinco de la barra de abajo. Usa la misma lista (`DESTINOS` en `Mundo.tsx`) y la misma navegación que la barra.
- Cerrar sesión sigue abajo, igual. No cambia pedidos, precios ni base de datos. Para deshacer, se revierte la fusión.
- **Falta:** verlo en un celular real.

### PR #10: Restaurantes, barra nueva y registro de negocios (publicado el 1 ene 2027, con el sí de Gallo: «Publica todo»)
- **Barra de abajo:** Restaurantes, Mandaditos, **Súper grande al centro**, Shopping y Bazar. Salió primero con Restaurantes al centro y Gallo lo corrigió el mismo día: el botón de en medio es el Súper. El Directorio sigue en el menú de la esquina. La app sigue abriendo en Súper.
- **Restaurantes:** portada propia, «Abiertos ahora», categorías en círculo con iconos 3D (`src/components/IconoCategoria.tsx`) y anuncios hasta abajo, que se deslizan solos y llevan cada uno a su lugar. La portada tiene animación propia (PR #17).
- **ChanguiBot** en botón flotante y solo con dictado: Gallo pidió quitar la conversación por voz.
- Monedero en una tarjeta de un renglón, volcanes nuevos en la entrada y fotos al publicar en el Bazar.
- **Bazar:** el anuncio solo lleva a ver el Bazar. Publicar sigue limitado a los mismos permisos de antes. El PR lo abría a cualquier cliente, sin revisión; falta que Gallo lo decida.
- **Registro de negocios** (`src/RegistroNegocio.tsx`) con validación de zona, y «Negocios que quieren entrar» en God Mode, pestaña Restaurantes (`src/admin/AdminSolicitudes.tsx`).
- **Supabase, aplicado el 1 ene 2027:** `supabase_solicitudes_negocio.sql`. Solo agrega una tabla, un bucket privado y tres funciones.
- Corrige God Mode: guardar un negocio fallaba por usar columnas de horario que no existen.
- Repartidor: la pantalla no se apaga con una entrega en camino.
- Pruebas: las 110 pasan. Las de navegador necesitan el servidor de pruebas encendido en el puerto 5173.
- **Para deshacer:** revertir la fusión del PR #10 (antes estaba `a9099ef`). La tabla nueva puede quedarse; no estorba.
- **Falta:** que Gallo lo pruebe en su celular. Por decidir: en God Mode, el interruptor abierto/cerrado no cambia lo que ve el cliente cuando el negocio tiene horario; manda el horario.

### PR #18: pantalla de carga, volcanes más lejos y cielo discreto (publicado el 1 ene 2027 en la noche, con el sí de Gallo: «públicalo»)
- El Popo y el Izta se ven más chicos y con bruma, como desde Puebla. De noche, Orión y las Pléyades ya no resaltan, y se agregó Tauro; las tres en su posición real (solo las Pléyades van ampliadas).
- El cielo de noche es la misma imagen en la entrada, el pedido confirmado y el fondo de computadora, así que también cambió ahí. Los volcanes solo cambiaron en la carga.
- Solo presentación: `index.html`, `public/arte/estrellas.svg` y la dirección de esa imagen en `src/presentacion.css` y `public/sw.js`. Detalle en `docs/rediseno-visual.md`. Para deshacer, se revierte la fusión.

### PR #17: animación propia de Restaurantes (publicado el 1 ene 2027 en la noche, con el sí de Gallo después de verla)
- El local brota del piso y cuatro antojos salen del techo y le caen a Changuito, que ya los espera estacionado. Dura unos siete segundos y termina en la portada quieta. Empieza cuando ya bajaron los dibujos; si tardan más de 1.5 s o uno da error, sale la portada quieta.
- Solo cambia `Changuito.tsx` (`Portada`, `Antojos`) y `presentacion.css` (`.ce-festin`). Usa dibujos que la app ya tenía. Con «menos movimiento» se ve la portada quieta.
- La rama `animacion-restaurantes-demo` fue solo para enseñarla, con base inventada: **no fusionar**.
- **Para deshacer:** revertir la fusión del PR #17. **Falta:** verla en un celular real.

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

### Interruptor de comisión por negocio (rama `comision-por-negocio`, Claude Duet, 1 ene 2027)
Lo pidió Gallo: a unos negocios les va a cobrar comisión y a otros no. Él dirá cuáles; **nadie más los escoge**. Espera su sí para publicarse y para su SQL.
- **God Mode:** cada tarjeta de las pestañas Restaurantes y Mandaditos lleva «Cobra comisión: Sí, 15% / No» (`src/admin/InterruptorComision.tsx`). Todos empiezan encendidos, como hoy.
- **Panel del negocio:** sin comisión no aparecen «Comisión Changuito» ni «Te queda»; con comisión se ve igual que siempre, salvo un pedido que se guardó cuando no pagaba: ese sale sin comisión. Toca `DashboardNegocio.tsx`: el programador de la app pidió aviso antes de cambiarlo.
- **Supabase, sin aplicar:** `supabase_comision_por_negocio.sql`. Tabla nueva `negocio_comision` (empieza vacía; cada negocio ve solo su renglón) y el trigger de comisión guarda 0 para Changuito en los pedidos nuevos de un negocio apagado. No cambia pedidos ya guardados ni `merchants.commission`.
- **Números viejos:** los pedidos anteriores al 28 dic no guardaron comisión; la app la estima. Al apagar un negocio, esa estimación baja en God Mode. Lo guardado no cambia.
- **Mandaditos por cotizar:** se guardan con importe 0, así que su comisión sale en $0 aunque el interruptor diga Sí. Ya era así.
- **Orden al publicar:** primero el SQL y luego la fusión. Sin el SQL la app sigue como hoy, pero los interruptores no guardan.
- El Resumen de God Mode decía «Comisión estimada (15%)» fijo y con el envío; ahora usa la comisión de cada negocio sin el envío, igual que Gestión. El número baja.

## Qué sigue, en orden (1 ene 2027)
1. Gallo prueba en su celular: la barra nueva, un pedido de prueba, un registro de negocio y el ChanguiBot, escrito y dictado.
2. PR #14 (pedido completo y avisos): publicado. Gallo prueba en su celular un pedido y el sonido del aviso.
3. PR #5, bot de WhatsApp: espera que Gallo escoja proveedor. Publicar y aplicar su SQL necesitan otro sí.
4. Widget de Android de Jarvis: lo lleva Claude Code y espera la aprobación de Gallo.

### Quién lleva qué
- **Claude Code:** coordina la programación; la app, la página web y el dashboard Jarvis.
- **Claude Duet:** el bot de WhatsApp (PR #5) y este archivo al día.
- **Programador de la app:** otra sesión de Claude Code, con permiso de Gallo. No cambiar `DashboardNegocio.tsx` sin avisarle.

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

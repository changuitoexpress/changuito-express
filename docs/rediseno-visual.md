# Rediseño visual: la app con la misma cara que la página web

Solo presentación. No cambia pedidos, pagos, precios, cuentas, base de datos, funciones de servidor, mensajes de WhatsApp ni rutas.

## Qué cambió

| Tema | Antes | Ahora | Dónde |
| --- | --- | --- | --- |
| Colores de Changuito | `#07792C` `#FED711` `#D9000D` `#015AB4` | `#14784A` `#F6C62F` `#CF2128` `#0B4FA8` | variables en `src/index.css`, `src/presentacion.css`, `src/mundos.css` |
| Fondo claro | blanco | crema muy suave `#FFFCF6`, tarjetas blancas | `src/index.css` |
| Modo oscuro | negro | azul noche `#080F1E`, tarjetas `#111B2F` | `src/index.css` |
| Letra de títulos | Lilita One | Archivo cursiva 850 (`/fonts/archivo.woff2`, licencia incluida) | `src/presentacion.css` |
| Logotipo e íconos de instalación | la moto traía marca y modelo de un tercero | mismo arte oficial, sin esa marca | `public/brand`, `public/icon-*`, `public/apple-touch-icon.png` |
| Carga, entrada y pedido registrado | fondo verde plano | cielo y entrada de Lomas en 3D; de noche con el tema oscuro | `index.html`, `src/App.tsx`, `PedidoConfirmado.tsx`, `Changuito.tsx` (`Escena cielo`) |
| Encabezados de sección | dibujos planos en SVG | piezas 3D: tienda, casas, cajas, puesto, guía, auto, monedero | `public/arte`, `Changuito.tsx` (`Arte`), `Mundo.tsx` |
| Anuncios de Restaurantes | siempre el logotipo | cada anuncio con su pieza: logotipo, chef, maqueta de Lomas, puesto | `src/Dashboard.tsx` (`Banner`) |
| Nombres de pasillos del Súper | se cortaban con «…» | se leen completos | `src/components/SuperCatalog.tsx` |
| Buscar en el Súper | los resultados quedaban debajo de la portada y el monedero | al escribir, los resultados salen primero | `src/components/SuperCatalog.tsx` (`buscando`) |
| Fotos de productos | marco gris alrededor de la foto | fondo blanco, sin marco, en claro y oscuro | `SuperCatalog.tsx` (`fondoFoto`), `src/ChanguiShopping.tsx` |
| Computadora | la app al centro con franjas vacías | la ciudad de Lomas a los lados, de día o de noche | `src/presentacion.css` (`.ce-columna`), `public/arte/lomas-ancha-*` |
| Panel del negocio | letra del sistema, textos de 9 a 13 px, emojis | encabezado verde, letra de la app, textos de 14 px o más, íconos propios | `src/DashboardNegocio.tsx` |

Textos modificados: en la portada del Súper dice «Elige y te lo llevamos a tu puerta.» para no encimarse con el dibujo. En el panel del negocio, los estados salen con mayúscula («En camino») y «Contactar a Changuito». El anuncio «LOMAS 1 ● 2 ● 3 ● LA VISTA» dice «Lomas 1, 2, 3 y La Vista». En teléfono, la entrada ya no repite «Lomas de Angelópolis» arriba del título.

## Reglas para seguir trabajando

- **Colores:** usa las variables (`--color-*` en fondos, `--tinta-*` en letras, `--boton-*` en botones con letra blanca). No escribas colores a mano.
- **Negocios:** cada uno conserva sus colores, su letra y su portada. `src/marcas.ts` no se tocó. Solo cambió la identidad de respaldo de Changuito en `src/merchantBrand.ts`.
- **Lilita One** sigue en `public/fonts` porque siete negocios la usan. No la borres.
- **Changuito:** siempre como imagen oficial; nunca se dibuja en código.
- **Pieza 3D nueva:** WebP transparente de 480 px de ancho en `public/arte`, y su nombre y alto en `PiezaArte` y `MEDIDAS_ARTE` (`Changuito.tsx`).
- **Pantalla nueva de 480 px:** ponle la clase `ce-columna` a su contenedor para que en computadora salga la ciudad a los lados. La imagen solo se descarga desde 760 px de ancho.
- **Títulos:** clase `ce-display`. La fuente incluye español completo; un símbolo raro sale con otra letra.
- **Caché:** `public/sw.js` pasó a `changuito-v7`. Si cambias un archivo de la lista `PRECACHE`, sube el número.

## Qué se probó

- Tipos y compilación sin errores.
- 74 de 75 pruebas pasan (72 directas y 2 de navegador con su servidor levantado). La que falta, `changuiAssistant.browser.test.js`, espera un menú «Accesos rápidos» que ya no existe en la app y falla igual en `main`.
- Las pruebas de navegador necesitan Chromium en `/repl/tools/bin/chromium` y la app en `127.0.0.1:5173`.
- Pedido completo simulado en la app original y en esta, sin mandar nada: uno del Súper, un mandadito y uno de dos negocios. Lo que se guarda y el mensaje de WhatsApp salen idénticos.
- Vista en 320, 360, 390, 430, 820, 1024, 1366 y 1920 px, en claro y oscuro, con sesión de invitado simulada, catálogo real en solo lectura y toda escritura bloqueada.
- Contraste revisado en las seis secciones, sin desborde horizontal.
- Primera carga: de 220 a 292 KB.

Falta probar en un teléfono real y hacer un pedido de prueba verdadero antes de publicar.

## Segunda etapa: paneles, peso, hora y seguimiento

| Tema | Antes | Ahora | Dónde |
| --- | --- | --- | --- |
| Panel del repartidor | textos de 9 a 13 px, emojis, botones chicos | un botón grande por estado, cuánto cobrar a la vista y «Cómo llegar» | `src/RepasDashboard.tsx`, piezas en `src/components/Panel.tsx` |
| Panel de administración | métricas primero | arriba lo que necesita atención; los números, después | `src/AdminGodMode.tsx`, `src/admin/` |
| Peso al abrir con sesión (390x844) | 2,909 KB | 426 KB | `SmartImg.tsx`, `src/fotosLigeras.ts`, `public/productos`, logotipo de 384 px |
| Carga, entrada y pedido confirmado | día o noche según el tema | mañana, día, tarde o noche según la hora de Puebla | `index.html` (`ceHora`), `--ce-cielo-hora` y `--ce-ciudad-hora` en `src/presentacion.css` |
| Seguimiento del pedido | cuatro círculos | la moto oficial avanza por la calle según el estado real | `src/components/CalleDelPedido.tsx` |

- **Ver otra hora:** agrega `?hora=18:00` a la dirección.
- **Fotos del Súper:** `fotosLigeras.ts` lista las que tienen copia ligera (WebP de 480 px, hasta 39 KB). La original no se tocó y se usa si la copia falla. Si alguien reemplaza una foto en Supabase con el mismo nombre de archivo, hay que rehacer su copia; con nombre nuevo no hace falta nada.
- **Fotos en listas:** usa `SmartImg`. Pide cada foto cuando está por verse.
- **Propuesta:** `src/Dashboard.bak.tsx` (139 KB) no lo usa nadie. Se puede borrar; no llega al teléfono del cliente.

## Pantallas de arranque

1. **Arranque de Android:** lo arma el sistema con `public/manifest.json`: fondo blanco e ícono oficial a todo color (antes eran 256 colores). Un acceso ya instalado puede tardar días en tomar el cambio; quitarlo y volverlo a agregar lo muestra enseguida.
2. **Escena de carga:** está en `index.html` (`.ce-arranque`) y sigue en `src/components/ChanguitoLoader.tsx` con las mismas clases. Solo se mueven capas con `transform` y `opacity`, y se queda quieta con «reducir movimiento». No agrega espera: se ve lo que tarda en abrir la app.

- **Capas:** cielo y sol en CSS; `volcanes-*`, `autopista-*` (Lomas, se repite sin costura cada 800 px) y `autopista-flores` en `public/arte`, en AVIF y con copia WebP para teléfonos viejos. El logotipo es siempre la imagen oficial.
- **Hora:** sigue `data-momento` (mañana, día, tarde y noche, con la hora de Puebla). Para ver la noche: `?hora=22:00`.
- **Estrellas (`estrellas.svg`):** Orión, Tauro y las Pléyades en su posición real entre sí (coordenadas J2000, vistas al poniente desde Lomas). Solo las Pléyades van ampliadas, 2.4 veces, para que se distingan. Brillan casi igual que las demás, sin líneas ni halos: así lo pidió Gallo el 1 ene 2027, que solo las note quien sepa. Es la misma imagen en la carga, la entrada, el pedido confirmado y el fondo de computadora. Si cambia, sube el `?v=` en `index.html`, `src/presentacion.css` y `public/sw.js` para que el teléfono no use la guardada.
- **Volcanes:** dibujados a partir del relieve real del Popocatépetl y el Iztaccíhuatl, con la altura exagerada. En la carga van a 73% de su tamaño anterior, levantados y con bruma (`opacity`), para que se vean lejos. Datos: Terrain Tiles en AWS (Mapzen/Tilezen), con SRTM cortesía del U.S. Geological Survey.
- **Peso:** unos 60 KB en la primera visita, y solo la hora que toca. Después sale de la memoria del teléfono (`ARRANQUE` en `public/sw.js`).

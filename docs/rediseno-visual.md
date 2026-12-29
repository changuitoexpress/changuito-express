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

Único texto modificado: el anuncio «LOMAS 1 ● 2 ● 3 ● LA VISTA» dice «Lomas 1, 2, 3 y La Vista». En teléfono, la entrada ya no repite «Lomas de Angelópolis» arriba del título.

## Reglas para seguir trabajando

- **Colores:** usa las variables (`--color-*` en fondos, `--tinta-*` en letras, `--boton-*` en botones con letra blanca). No escribas colores a mano.
- **Negocios:** cada uno conserva sus colores, su letra y su portada. `src/marcas.ts` no se tocó. Solo cambió la identidad de respaldo de Changuito en `src/merchantBrand.ts`.
- **Lilita One** sigue en `public/fonts` porque siete negocios la usan. No la borres.
- **Changuito:** siempre como imagen oficial; nunca se dibuja en código.
- **Pieza 3D nueva:** WebP transparente de 480 px de ancho en `public/arte`, y su nombre y alto en `PiezaArte` y `MEDIDAS_ARTE` (`Changuito.tsx`).
- **Títulos:** clase `ce-display`. La fuente incluye español completo; un símbolo raro sale con otra letra.
- **Caché:** `public/sw.js` pasó a `changuito-v5`. Si cambias un archivo de la lista `PRECACHE`, sube el número.

## Qué se probó

- Tipos y compilación sin errores.
- 74 de 75 pruebas pasan (72 directas y 2 de navegador con su servidor levantado). La que falta, `changuiAssistant.browser.test.js`, espera un menú «Accesos rápidos» que ya no existe en la app y falla igual en `main`.
- Las pruebas de navegador necesitan Chromium en `/repl/tools/bin/chromium` y la app en `127.0.0.1:5173`.
- Vista en 320, 360, 390 y 1366 px, en claro y oscuro, con sesión de invitado simulada, catálogo real en solo lectura y toda escritura bloqueada.
- Contraste revisado en las seis secciones, sin desborde horizontal.
- Primera carga: de 220 a 292 KB.

Falta probar en un teléfono real y hacer un pedido de prueba completo antes de publicar.

---
name: Premium redesign direction
description: The user's visual goal and workflow for redesigning Changuito Express.
---

The user wants Changuito Express to feel like a premium, carefully crafted app and gives the agent discretion on visual decisions. Work on one screen at a time so the user can review each change.

**Why:** the user asked for a high-quality result while avoiding scattered changes and repeated alignment questions.

**How to apply:** make a coherent visual pass on one screen, preserve its existing behavior, verify desktop and mobile, then present it for review before redesigning another screen.

The user wants work handled directly by the main agent, without intermediaries, and prefers free options; do not introduce paid services or external provider costs without discussing them first.

**Why:** the user explicitly asked to collaborate directly and keep the work in free mode.

**How to apply:** do not delegate project work unless the user asks; explain any paid-service requirement before integrating it.

La marca usa verde, amarillo, rojo y azul, y el usuario quiere ver los cuatro activados en la aplicación, no dejarlo para después ni limitar la identidad al dorado.

**Why:** el usuario repitió la petición de aplicar ya los cuatro colores de la marca.

**How to apply:** conservar una presencia visible de los cuatro colores al modificar la interfaz, tanto en claro como en oscuro.

## Rediseño «misma familia que la web QR» (rama rediseno-app)

- **Colores:** los `--color-*` son los exactos (fondos, bandas, íconos grandes). Para letra usa `--tinta-verde|roja|azul|amarilla`; para botones con texto blanco, `--boton-verde|rojo|azul`. Nunca letra amarilla sobre blanco.
- **Secciones:** `data-seccion` en el inicio y los mundos de `src/mundos.css` (`Mundo`, `Cabecera`, `Vacio`, `Fallo`, `Aviso`, `BarraInferior` en `src/components/Mundo.tsx`). Súper verde, Restaurantes rojo, Mandaditos amarillo, Directorio azul, Shopping cartón, Bazar azul con toldo.
- **Negocios:** los 146 tienen identidad. Once con portada hecha a mano en `src/merchantBrand.ts` + `src/negocio.css`; el resto en la tabla `src/marcas.ts` (colores de su logo real, letra, ambiente, marco). `merchantBrand.ts` calcula tintas y botones con contraste; `src/ambientes.ts` dibuja fondo y cenefa del giro con los colores del negocio; `src/components/LogoMarca.tsx` pone el logo en su marco. Se ve en la tarjeta, la hoja de pedido por escrito y la portada.
- **Logo cambiado o negocio nuevo:** la copia ligera de `public/negocios` solo se usa si `image_url` conserva el archivo original; si cambia, gana la imagen de la base. Un negocio nuevo usa colores de Changuito con el ambiente de su giro. Sin logo va un ícono del giro: no se inventa marca.
- **Letras de negocio:** en `public/fonts/negocios` (OFL, ver LICENCIAS.txt); solo carga la del negocio abierto.
- **Letra:** mínimo 14 px. Única excepción: los rótulos de la barra inferior, porque son seis en 320 px.
- **WhatsApp:** los enlaces de contacto salen de `src/enlaceWhatsApp.ts`, siempre con la solicitud escrita. Los mensajes de pedido y pago no pasan por ahí.
- **Encabezado del inicio:** al bajar se recoge el saludo (`SALUDO_QUE_SE_RECOGE`); `src/sectionScroll.ts` descuenta ese alto.

## Paleta y arte de la web (rediseño posterior)

Los `--color-*` ya no son los exactos del logotipo: el dueño pidió los tonos más suaves de la página web, con azul más oscuro. Títulos en Archivo cursiva 850, piezas 3D en `public/arte` y entrada de Lomas de día y de noche. Detalle y reglas en `docs/rediseno-visual.md`.

---
name: Customer navigation intent
description: User-defined distinctions between Changui Súper, restaurant menus and written Mandaditos orders.
---

Changui Súper debe abrir directamente los productos y sus categorías, sin obligar a seleccionar otra vez el negocio de Changui Súper.

La pantalla principal debe abrir en Changui Súper y mantener este orden de secciones: Changui Súper, Restaurantes y Mandaditos.

Los accesos rápidos de Restaurantes van arriba de los de Mandaditos. Mandaditos también debe dar acceso a restaurantes que reciben pedidos por escrito y no tienen menú de productos.

**Why:** el usuario pidió reducir pasos para comprar y diferenciar claramente los pedidos con menú de los pedidos escritos.

**How to apply:** mantener este orden en las pestañas principales (la barra inferior y el menú de la esquina tienen su propio orden, abajo), y conservar estas entradas diferenciadas al reorganizar el inicio. Al desplazar hacia una categoría, su título debe quedar visible debajo del encabezado fijo.

La barra inferior va: Restaurantes, Mandaditos, Súper al centro, Shopping y Bazar. El menú de la esquina empieza con lo que no está en la barra (Directorio, Bienes Raíces, Autos, monedero, registro, paneles y dispositivos) y termina con un acceso chico a esos cinco.

**Why:** Gallo lo pidió el 1 ene 2027: lo que no tiene botón en la barra necesita su propio espacio.

**How to apply:** una sección nueva sin botón en la barra entra arriba en el menú; los cinco salen de `DESTINOS` en `src/components/Mundo.tsx`.

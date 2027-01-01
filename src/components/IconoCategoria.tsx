/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React from "react";
import { Icono } from "./Icono";

// Dibujos 3D propios de cada categoría (public/arte/i, unos 4 KB cada uno).
// El nombre de la sección elige el dibujo; si no hay, queda el icono de línea.
const DIBUJOS: [RegExp, string][] = [
  [/por escrito/, "lista"], [/supermercado/, "super"], [/verdura/, "verduras"], [/carnicer/, "carne"], [/poller/, "polleria"],
  [/marisco/, "camaron"], [/pescader/, "pez"], [/lacteo/, "queso"], [/farmacia/, "farmacia"], [/vino|licor/, "vino"], [/papeler/, "papeleria"],
  [/lavander/, "lavanderia"], [/desayuno/, "desayuno"], [/taquer/, "taco"], [/pizz/, "pizza"], [/asiatica/, "ramen"], [/hamburguesa/, "hamburguesa"],
  [/barbacoa/, "barbacoa"], [/birria/, "birria"], [/alitas/, "alitas"], [/pollo/, "pollo"], [/sandwich/, "sandwich"], [/cemita/, "cemita"],
  [/cochinita/, "cochinita"], [/carnitas/, "carnitas"], [/memela/, "memela"], [/torta/, "torta"], [/pozol/, "pozole"], [/elote/, "elote"],
  [/fresas/, "fresas"], [/marquesita/, "marquesita"], [/waffle/, "waffle"], [/crepa/, "crepa"], [/cheesesteak/, "cheesesteak"], [/cafeter/, "cafe"],
  [/saludable/, "ensalada"], [/panader/, "pan"], [/pasteler/, "pastel"], [/helader|postre/, "helado"], [/bebidas/, "bebida"], [/libanesa/, "libanesa"],
  [/mascota/, "mascotas"], [/conveniencia/, "conveniencia"], [/cosmetico/, "cosmeticos"],
];

function dibujoDe(nombre: string): string | null {
  const n = nombre.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return DIBUJOS.find(function (d) { return d[0].test(n); })?.[1] ?? null;
}

export function IconoCategoria(props: { nombre: string; emoji: string; size: number; style?: React.CSSProperties }) {
  const dibujo = dibujoDe(props.nombre);
  if (!dibujo) return <Icono e={props.emoji} size={Math.round(props.size * 0.8)} style={props.style} />;
  return (
    <picture style={{ display: "block", flexShrink: 0, lineHeight: 0 }}>
      <source type="image/avif" srcSet={"/arte/i/" + dibujo + ".avif"} />
      <img src={"/arte/i/" + dibujo + ".webp"} width={props.size} height={props.size} alt="" aria-hidden="true" loading="lazy" decoding="async" draggable={false} style={{ display: "block", width: props.size + "px", height: props.size + "px" }} />
    </picture>
  );
}

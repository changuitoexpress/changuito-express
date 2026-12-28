/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React, { useState } from "react";
import { Apple, Beef, CakeSlice, Coffee, Croissant, CupSoda, Drumstick, EggFried, Fish, Flame, IceCreamCone, Milk, PawPrint, PencilRuler, Pill, Pizza, Salad, Sandwich, ShoppingBasket, Soup, Sparkles, Store, Utensils, WashingMachine, Wheat, Wine, type LucideIcon } from "lucide-react";
import type { Giro, MerchantBrand } from "../merchantBrand";
import "../marcas.css";

// El logo de cada negocio con su marco (merchantBrand.ts: marco). Lo usan la
// tarjeta, la hoja de pedido por escrito y la portada, cada una con su tamaño.
// Sin logo, un ícono de su giro: no se inventa una marca.
const ICONOS: Record<Giro, LucideIcon> = {
  alitas: Drumstick, antojo: Utensils, barbacoa: Flame, bebida: CupSoda, belleza: Sparkles, burger: Sandwich, cafe: Coffee, carne: Beef, cemitas: Sandwich, cochinita: Soup, crepas: CakeSlice,
  desayuno: EggFried, elote: Wheat, farmacia: Pill, fresas: CakeSlice, fruta: Apple, helado: IceCreamCone, lacteo: Milk, lavanderia: WashingMachine, libanesa: Utensils, mar: Fish, mascota: PawPrint,
  pan: Croissant, papel: PencilRuler, pizza: Pizza, pollo: Drumstick, postre: CakeSlice, pozole: Soup, sano: Salad, super: ShoppingBasket, sushi: Soup, tacos: Utensils, tienda: Store, torta: Sandwich, vino: Wine,
};

export default function LogoMarca(props: {
  brand: MerchantBrand;
  foto: string | null;
  /** Ancho y alto máximos (cualquier medida CSS). */
  ancho: string;
  alto: string;
  alt?: string;
  pronto?: boolean;
}) {
  const b = props.brand;
  const [fallo, setFallo] = useState(0);
  const opciones = [b.logo, props.foto].filter(Boolean) as string[];
  const src = opciones[fallo];
  const Dibujo = b.giro ? ICONOS[b.giro] : Store;
  // Si falló la copia ligera se muestra la imagen original, ya sin recorte.
  const marco = !src ? "icono" : src === b.logo ? b.marco : "circulo";
  const cuadrado = marco === "icono" || src !== b.logo;
  // La placa suma su margen blanco (7% por lado) a la proporción del logo.
  const razon = cuadrado ? 1 : marco === "placa" ? Number((1 / (0.86 / b.razon + 0.14)).toFixed(3)) : b.razon;
  const medidas = {
    width: "min(" + props.ancho + ", calc(" + props.alto + " * " + razon + "))",
    aspectRatio: String(razon),
    "--ma": b.accent, "--mb": b.accent2, "--mt": b.titulo, "--mh": b.vitrina,
  } as React.CSSProperties;
  return (
    <span className={"lm lm-" + marco} style={medidas}>
      {src
        ? <img src={src} alt={props.alt ?? ""} loading={props.pronto ? "eager" : "lazy"} decoding="async" onError={function () { setFallo(fallo + 1); }} />
        : <Dibujo aria-hidden="true" strokeWidth={1.7} />}
    </span>
  );
}

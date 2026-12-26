/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Juego de íconos Changuito: SVG vectorial, línea redondeada, mismo trazo (2px a
// 24px), esquinas suaves y color heredado (currentColor) para tomar el verde de
// Changuito o el color de marca de cada negocio. Los propios (carrito, moto de
// reparto, casitas, taco, elote…) se dibujan aquí; el resto parte de
// la geometría abierta de Lucide (ISC) con el mismo trazo.
import React from "react";
import { CARA_SRC } from "../brandAssets";
import {
  Apple, Banknote, Beef, Beer, BookOpen, BookUser, Bug, Cake, CakeSlice, Calendar, Camera, Car,
  Check, Cherry, Coffee, CookingPot, CreditCard, CupSoda, Dog, Drumstick, EggFried,
  Fish, Flame, Gem, Gift, Globe, Ham, House, IceCreamCone, Key, Leaf, MapPin, Megaphone,
  MessageCircle, Milk, NotebookPen, Package, Palette, PartyPopper, PawPrint, PenLine, Phone,
  Pill, Pizza, Rocket, Route, Salad, Sandwich, Scale, Search, Settings, Shirt, ShoppingBag,
  ShoppingBasket, ShowerHead, Smartphone, Snowflake, Sofa, Sparkles, Star, Stethoscope, Store,
  Timer, TriangleAlert, Truck, User, UtensilsCrossed, Wallet, Wine, Wrench, Zap, Bed, Paperclip,
  ChartColumn, Soup, type LucideIcon,
} from "lucide-react";

export const TRAZO = 2;

type IconProps = { size?: number; strokeWidth?: number; className?: string; style?: React.CSSProperties; "aria-label"?: string };

function Svg(props: IconProps & { children: React.ReactNode }) {
  const size = props.size ?? 20;
  const etiqueta = props["aria-label"];
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth={props.strokeWidth ?? TRAZO} strokeLinecap="round" strokeLinejoin="round"
      className={props.className} style={{ flexShrink: 0, display: "inline-block", verticalAlign: "middle", ...props.style }}
      role={etiqueta ? "img" : undefined} aria-label={etiqueta} aria-hidden={etiqueta ? undefined : true} focusable="false"
    >
      {props.children}
    </svg>
  );
}

// ─── Íconos propios ──────────────────────────────────────────────────────────
export function IcCarrito(p: IconProps) {
  return <Svg {...p}><path d="M2.5 4h2.3l2.4 10.3a1.7 1.7 0 0 0 1.7 1.3h8.3a1.7 1.7 0 0 0 1.6-1.2L20.8 8H6" /><path d="M9.4 11.6h7.4" /><circle cx="9.6" cy="19.6" r="1.5" /><circle cx="17.2" cy="19.6" r="1.5" /></Svg>;
}
export function IcMoto(p: IconProps) {
  // Scooter de reparto de Changuito: caja térmica atrás, manubrio al frente.
  return <Svg {...p}><circle cx="6" cy="17.5" r="2.5" /><circle cx="18" cy="17.5" r="2.5" /><path d="M8.5 17.5H14c.6-2.8 2.4-4.6 5.2-4.6" /><path d="M19.2 12.9 17.4 6.5h-2.2" /><path d="M3.6 15.6c.5-1.6 1.9-2.6 3.6-2.6h4.4l1.6 4.5" /><path d="M4.5 10V6.8A1.3 1.3 0 0 1 5.8 5.5h3.9a1.3 1.3 0 0 1 1.3 1.3V10" /><path d="M3.8 10h7.9" /></Svg>;
}
export function IcCemita(p: IconProps) {
  return <Svg {...p}><path d="M4 12.2a8 6.2 0 0 1 16 0Z" /><path d="M9 8.6h.01M12 7.6h.01M15 8.6h.01" strokeWidth={2.6} /><path d="M3.5 15h17" /><path d="M4.5 17.6h15a1.8 1.8 0 0 1-1.8 2.2H6.3a1.8 1.8 0 0 1-1.8-2.2Z" /></Svg>;
}
export function IcCasitas(p: IconProps) {
  return <Svg {...p}><path d="M2.5 20.5V11l5-4 5 4v9.5" /><path d="M12.5 20.5v-7.3l4.5-3.7 4.5 3.7v7.3" /><path d="M1.5 20.5h21" /><path d="M6 20.5v-4h3v4" /><path d="M15.5 20.5v-3h3v3" /></Svg>;
}
// El Changuito nunca se dibuja en código: es un recorte del logotipo oficial.
export function IcChanguito(p: IconProps) {
  const size = p.size ?? 20;
  return <img src={CARA_SRC} alt={p["aria-label"] ?? ""} width={size} height={size} className={p.className} style={{ flexShrink: 0, display: "inline-block", verticalAlign: "middle", borderRadius: "50%", ...p.style }} />;
}
export function IcTaco(p: IconProps) {
  return <Svg {...p}><path d="M2.8 17.5a9.2 9.2 0 0 1 18.4 0Z" /><path d="M5.6 12.6c.9-.8 1.8-.8 2.7 0s1.8.8 2.7 0 1.8-.8 2.7 0 1.8.8 2.7 0 1.4-.5 2 .1" /><path d="M2.8 17.5h18.4" /></Svg>;
}
export function IcElote(p: IconProps) {
  return <Svg {...p}><path d="M12 2.8c2.1 0 3.4 2.6 3.4 6.6S14.1 17 12 17s-3.4-3.6-3.4-7.6S9.9 2.8 12 2.8Z" /><path d="M10.2 6.6h3.6M9.7 9.6h4.6M10.1 12.6h3.8" /><path d="M8.7 11.2C6.1 12.3 5.2 15.8 6 20.8c2.2-.9 4.6-2.5 6-4.3" /><path d="M15.3 11.2c2.6 1.1 3.5 4.6 2.7 9.6-2.2-.9-4.6-2.5-6-4.3" /></Svg>;
}
export function IcHamburguesa(p: IconProps) {
  return <Svg {...p}><path d="M4 11a8 6 0 0 1 16 0Z" /><path d="M3.5 14.2c1.4 1 2.8 1 4.2 0s2.8-1 4.3 0 2.8 1 4.3 0 2.8-1 4.2 0" /><path d="M4.5 17.3h15a1.8 1.8 0 0 1-1.8 2.2H6.3a1.8 1.8 0 0 1-1.8-2.2Z" /></Svg>;
}
export function IcCrepa(p: IconProps) {
  return <Svg {...p}><path d="M3.5 6.5h17l-8.5 13Z" /><path d="M3.5 6.5c3.5 2.6 13.5 2.6 17 0" /><path d="M9.5 12.5h.01M13.5 13.5h.01" strokeWidth={2.6} /></Svg>;
}
export function IcWaffle(p: IconProps) {
  return <Svg {...p}><rect x="3.5" y="3.5" width="17" height="17" rx="4.5" /><path d="M9.2 3.5v17M14.8 3.5v17M3.5 9.2h17M3.5 14.8h17" /></Svg>;
}
export function IcLabial(p: IconProps) {
  return <Svg {...p}><path d="M9 13h6v7.5H9z" /><path d="M10 13V8.2l4-3.7V13" /><path d="M8 20.5h8" /></Svg>;
}
export function IcTortilla(p: IconProps) {
  return <Svg {...p}><ellipse cx="12" cy="13" rx="9" ry="5.5" /><path d="M8 12h.01M12 11h.01M15.5 13h.01M10.5 15h.01" strokeWidth={2.6} /></Svg>;
}
export function IcRamen(p: IconProps) {
  return <Svg {...p}><path d="M3 12h18a9 8 0 0 1-18 0Z" /><path d="M15 3.2 12 12M19.5 4 14.5 12" /><path d="M7 20.3h10" /></Svg>;
}
export function IcPunto(p: IconProps) {
  return <Svg {...p}><circle cx="12" cy="12" r="5" fill="currentColor" stroke="none" /></Svg>;
}

// ─── Traducción de emoji (dato) a ícono (presentación) ─────────────────────────
type Comp = (p: IconProps) => React.ReactElement;
function deLucide(L: LucideIcon): Comp {
  return function (p: IconProps) { return <L size={p.size ?? 20} strokeWidth={p.strokeWidth ?? TRAZO} className={p.className} style={{ flexShrink: 0, display: "inline-block", verticalAlign: "middle", ...p.style }} aria-hidden={p["aria-label"] ? undefined : true} aria-label={p["aria-label"]} />; };
}

const MAPA: Record<string, Comp> = {
  "🛒": IcCarrito, "🛵": IcMoto, "🏘": IcCasitas, "🐒": IcChanguito, "🐵": IcChanguito,
  "🌮": IcTaco, "🌽": IcElote, "🍔": IcHamburguesa, "🥞": IcCrepa, "🧇": IcWaffle, "💄": IcLabial,
  "🫓": IcCemita, "🫔": IcTortilla, "🍜": IcRamen, "🔴": IcPunto,
  "🍽": deLucide(UtensilsCrossed), "🛍": deLucide(ShoppingBag), "📞": deLucide(Phone), "📇": deLucide(BookUser),
  "🍳": deLucide(EggFried), "🥖": deLucide(Sandwich), "🍕": deLucide(Pizza), "🍗": deLucide(Drumstick),
  "🦐": deLucide(Fish), "🐠": deLucide(Fish), "🐟": deLucide(Fish), "🍲": deLucide(Soup), "🐽": deLucide(Ham),
  "🐖": deLucide(Ham), "🫕": deLucide(CookingPot), "🌶": deLucide(Flame), "☕": deLucide(Coffee),
  "🥩": deLucide(Beef), "🥦": deLucide(Apple), "🍎": deLucide(Apple), "🐓": deLucide(Drumstick),
  "🧀": deLucide(Milk), "💊": deLucide(Pill), "🍾": deLucide(Wine), "📎": deLucide(Paperclip),
  "👕": deLucide(Shirt), "👗": deLucide(Shirt), "🍓": deLucide(Cherry), "🥗": deLucide(Salad), "🎂": deLucide(Cake),
  "🍰": deLucide(CakeSlice), "🍦": deLucide(IceCreamCone), "🍻": deLucide(Beer), "🐾": deLucide(PawPrint),
  "🏪": deLucide(Store), "📝": deLucide(NotebookPen), "📚": deLucide(BookOpen), "🧺": deLucide(ShoppingBasket),
  "🐕": deLucide(Dog), "🥙": deLucide(Sandwich), "🎉": deLucide(PartyPopper), "🧃": deLucide(CupSoda),
  "⭐": deLucide(Star), "★": deLucide(Star), "📦": deLucide(Package), "🫙": deLucide(Package),
  "💵": deLucide(Banknote), "💸": deLucide(Banknote), "💳": deLucide(CreditCard), "📲": deLucide(Smartphone),
  "📱": deLucide(Smartphone), "🌐": deLucide(Globe), "📍": deLucide(MapPin), "👤": deLucide(User),
  "✅": deLucide(Check), "✓": deLucide(Check), "⚠": deLucide(TriangleAlert), "🎁": deLucide(Gift),
  "🔍": deLucide(Search), "✍": deLucide(PenLine), "🚚": deLucide(Truck), "💰": deLucide(Wallet),
  "💎": deLucide(Gem), "🚀": deLucide(Rocket), "🏠": deLucide(House), "🏡": deLucide(House), "🏚": deLucide(House),
  "🚗": deLucide(Car), "📢": deLucide(Megaphone), "🐉": deLucide(Sparkles), "💬": deLucide(MessageCircle),
  "⏱": deLucide(Timer), "📷": deLucide(Camera), "📸": deLucide(Camera), "🔧": deLucide(Wrench), "⚡": deLucide(Zap),
  "🔑": deLucide(Key), "🌿": deLucide(Leaf), "🧹": deLucide(Sparkles), "🪲": deLucide(Bug), "🎨": deLucide(Palette),
  "❄": deLucide(Snowflake), "🩺": deLucide(Stethoscope), "⚖": deLucide(Scale), "📊": deLucide(ChartColumn),
  "🛏": deLucide(Bed), "🚿": deLucide(ShowerHead), "🛋": deLucide(Sofa), "📅": deLucide(Calendar),
  "🛣": deLucide(Route), "⚙": deLucide(Settings), "🍹": deLucide(CupSoda), "🥤": deLucide(CupSoda),
  "📖": deLucide(BookUser),
};

function limpiar(e: string): string {
  return String(e ?? "").replace(/[\uFE0E\uFE0F\u200D]/g, "").trim();
}

// Ícono a partir del emoji que guardan los datos. Nunca pinta un emoji: si no lo
// conoce, usa el ícono genérico de tienda.
export function Icono(props: IconProps & { e?: string | null }) {
  const C = MAPA[limpiar(props.e ?? "")] ?? deLucide(Store);
  return <C size={props.size} strokeWidth={props.strokeWidth} className={props.className} style={props.style} aria-label={props["aria-label"]} />;
}

// Ícono dentro de una pastilla redonda (categorías, accesos rápidos).
export function IconoFicha(props: { e?: string | null; size?: number; color?: string; fondo?: string; icono?: number }) {
  const size = props.size ?? 52;
  return (
    <span aria-hidden="true" style={{ width: size + "px", height: size + "px", borderRadius: "50%", display: "grid", placeItems: "center", color: props.color ?? "var(--tinta-verde)", background: props.fondo ?? "var(--color-green-dim)" }}>
      <Icono e={props.e} size={props.icono ?? Math.round(size * 0.46)} />
    </span>
  );
}

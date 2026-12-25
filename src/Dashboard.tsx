/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React, {
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
  useRef,
} from "react";
import {
  Search,
  Star,
  Clock,
  ChevronRight,
  WifiOff,
  RefreshCw,
  X,
  ChevronDown,
  ChevronUp,
  ShoppingBag,
  Plus,
  Minus,
  MessageCircle,
  Trash2,
  MapPin,
  CreditCard,
  Plus as PlusIcon,
  Check,
  Menu,
  LogOut,
  Store,
  Bike,
  ShoppingCart,
  Briefcase,
  Sparkles,
  Shield,
  Building2,
  Car,
  ShoppingBasket,
  Smartphone,
  Wallet,
} from "lucide-react";
import { supabase, ThemeToggle } from "./App";
import type { AppSession, Theme } from "./App";
import { iniciarPagoMercadoPago } from "./mercadoPagoCheckout";
import {
  listDeviceAuthSessions,
  revokeDeviceAuthSession,
  saveDeviceAuthSessionLabel,
  signOut,
  signOutEverywhere,
} from "./authFlows";
import type { DeviceAuthSession } from "./authFlows";
import {
  clearFormDraft,
  clearUserFormDrafts,
  readFormDraft,
  writeFormDraft,
} from "./formDrafts";
import VistaNegocio from "./VistaNegocio";
import ChanguitoAI from "./ChanguiAssistant";
import Monedero from "./Monedero";
import { getFreeShippingProgress, getShippingCharge } from "./freeShippingProgress";
import SmartImg from "./components/SmartImg";
import { Icono } from "./components/Icono";
import { negocioAbierto, type TurnoSemanal } from "./horarioNegocio";
import SalsaPicker from "./components/SalsaPicker";
import PedidoConfirmado from "./components/PedidoConfirmado";
import { Changuito, Portada, useAparicion } from "./components/Changuito";
import { esProductoOculto, salsasPorUnidad, salsasFaltantes, resumenSalsas, lineaSalsasWhatsApp, recortarSalsas, SALSAS_WINGS_ARMY } from "./productOptions";
import { tienePrecioConfirmado, esItemBloqueado, itemsBloqueados, PRECIO_POR_CONFIRMAR } from "./priceGuard";
import SuperCatalog from "./components/SuperCatalog";
import { scrollToSectionHeading } from "./sectionScroll";

// ─── Tipos ────────────────────────────────────────────────────────────────────
export interface Merchant {
  id: string;
  name: string;
  category: string;
  rating: number | null;
  delivery_time: string | null;
  image_url: string | null;
  is_open: boolean;
  phone_number: string | null;
  commission: number | null;
  horario_apertura: string | null;
  horario_cierre: string | null;
  horario_semanal?: TurnoSemanal[] | null;
}

export interface CartItem {
  id: string;
  nombre: string;
  precio: number;
  cantidad: number;
  negocio: string;
  negocio_id: string;
  phone_number: string;
  tipo: "producto" | "mandadito";
  emoji?: string;
  /** Opción sin costo elegida (p. ej. salsas de Wings Army), una por salsa incluida. */
  salsas?: string[];
}

interface Direccion {
  id: string;
  alias: string;
  calle: string;
  numero_casa: string;
  referencias: string | null;
  preferencias_entrega: string | null;
  es_principal: boolean;
}

interface Fraccionamiento {
  id: string;
  nombre: string;
  costo_envio: number;
}

interface DashboardProps {
  session: AppSession;
  theme: Theme;
  onThemeToggle: () => void;
  onIrBazar?: () => void;
  onIrServicios?: () => void;
  onIrAdmin?: () => void;
  onIrShopping?: () => void;
  onIrNegocio?: () => void;
  onIrRepas?: () => void;
  onIrBienes?: () => void;
  onIrAutos?: () => void;
  onIrMonedero?: () => void;
  carritoGlobal: CartItem[];
  onUpdateCarritoGlobal: (items: CartItem[]) => void;
  onAddToCart?: (items: any[]) => void;
}

// ─── Constantes ───────────────────────────────────────────────────────────────
const COSTO_ENVIO = 50;
const PHONE_OPERATIVO = "522223339999";

const FORMAS_PAGO = [
  { id: "efectivo", label: "Efectivo", emoji: "💵" },
  { id: "tarjeta", label: "Tarjeta", emoji: "💳" },
  { id: "transferencia", label: "Transferencia", emoji: "📲" },
  { id: "en_linea", label: "Pago en línea", emoji: "🌐" },
];

type CheckoutDraft = {
  cartSignature: string;
  paso: "carrito" | "direccion" | "pago" | "resumen";
  dirSeleccionadaId: string | null;
  formaNueva: boolean;
  alias: string;
  calle: string;
  numero: string;
  referencias: string;
  preferencias: string;
  formaPago: string;
  fraccionamientoId: string | null;
  fracSearch: string;
};

const CHECKOUT_DRAFT_ID = "customer-checkout";
const WRITTEN_ORDER_ACTIVE_DRAFT_ID = "customer-written-order-active";

type ActiveWrittenOrderDraft = {
  merchantId: string;
};

function writtenOrderDraftId(merchantId: string): string {
  return "customer-written-order:" + encodeURIComponent(merchantId);
}

function checkoutCartSignature(carrito: CartItem[]): string {
  return carrito
    .map(function (item) {
      return item.id + ":" + item.cantidad;
    })
    .sort()
    .join("|");
}

function getCheckoutDraft(userId: string, carrito: CartItem[]): CheckoutDraft | null {
  if (!carrito.length) return null;
  const draft = readFormDraft<CheckoutDraft>(userId, CHECKOUT_DRAFT_ID);
  if (!draft || draft.cartSignature !== checkoutCartSignature(carrito)) {
    if (draft) clearFormDraft(userId, CHECKOUT_DRAFT_ID);
    return null;
  }
  return draft;
}

function deviceDescription(userAgent: string | null): string {
  if (!userAgent) return "Dispositivo no identificado";

  const platform = /iphone|ipad|ipod/i.test(userAgent)
    ? "iPhone o iPad"
    : /android/i.test(userAgent)
      ? "Android"
      : /windows/i.test(userAgent)
        ? "Windows"
        : /macintosh|mac os/i.test(userAgent)
          ? "Mac"
          : /linux/i.test(userAgent)
            ? "Linux"
            : "otro dispositivo";
  const browser = /edg\//i.test(userAgent)
    ? "Edge"
    : /firefox\//i.test(userAgent)
      ? "Firefox"
      : /chrome\//i.test(userAgent) && !/chromium/i.test(userAgent)
        ? "Chrome"
        : /safari\//i.test(userAgent) && !/chrome\//i.test(userAgent)
          ? "Safari"
          : "Navegador";

  return `${browser} · ${platform}`;
}

function deviceActivityDate(value: string | null): string {
  if (!value) return "Actividad reciente no disponible";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Actividad reciente no disponible";
  return `Última actividad: ${date.toLocaleString("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
  })}`;
}

// ─── Secciones Restaurantes ───────────────────────────────────────────────────
function normalizarCategoriaRestaurante(
  value: string | null | undefined,
): string {
  const categoria = (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
  const alias: Record<string, string> = {
    "elotes y esquites": "elotes y antojitos",
    cafeterias: "cafeteria",
    pizzerias: "pizzeria",
    cheesesteaks: "cheesesteak",
  };
  return alias[categoria] ?? categoria;
}

const SECCIONES_REST = [
  { titulo: "Desayunos y Comidas", cats: ["desayunos y comidas"], emoji: "🍳" },
  { titulo: "Cemitas", cats: ["cemitas"], emoji: "🫓" },
  { titulo: "Tortas", cats: ["tortas"], emoji: "🥖" },
  { titulo: "Crepas", cats: ["crepas"], emoji: "🥞" },
  { titulo: "Memelas", cats: ["memelas"], emoji: "🫔" },
  { titulo: "Taquerías", cats: ["taqueria"], emoji: "🌮" },
  { titulo: "Pizzerías", cats: ["pizzeria"], emoji: "🍕" },
  { titulo: "Hamburguesas", cats: ["hamburguesas"], emoji: "🍔" },
  {
    titulo: "Comida Asiática",
    cats: ["comida asiatica"],
    emoji: "🍜",
    customId: "seccion-asiatica",
  },
  { titulo: "Pollos Preparados", cats: ["pollos preparados"], emoji: "🍗" },
  { titulo: "Pescados y Mariscos", cats: ["pescados y mariscos"], emoji: "🦐" },
  { titulo: "Pozolería", cats: ["pozoleria"], emoji: "🍲" },
  { titulo: "Cochinita Pibil", cats: ["cochinita pibil"], emoji: "🐽" },
  { titulo: "Carnitas", cats: ["carnitas"], emoji: "🐖" },
  { titulo: "Barbacoa", cats: ["barbacoa"], emoji: "🫕" },
  { titulo: "Birria", cats: ["birria"], emoji: "🌶️" },
  { titulo: "Alitas y Boneless", cats: ["alitas y boneless"], emoji: "🍗" },
  {
    titulo: "Elotes y Antojitos",
    cats: ["elotes y antojitos"],
    emoji: "🌽",
    customId: "seccion-elotes",
  },
  { titulo: "Cafeterías", cats: ["cafeteria"], emoji: "☕" },
  {
    titulo: "Cheesesteak",
    cats: ["cheesesteak"],
    names: ["philly steak"],
    emoji: "🥩",
    customId: "seccion-cheese",
  },
];

const SECCIONES_MAND = [
  {
    titulo: "Supermercados",
    keys: ["chedraui", "comer", "walmart"],
    emoji: "🛒",
  },
  { titulo: "Frutas y Verduras", keys: ["canasta", "mercadito"], emoji: "🥦" },
  {
    titulo: "Carnicerías",
    keys: ["lulu", "maravillas", "ryc", "wild fork", "norte", "san juan", "abastessen"],
    emoji: "🥩",
  },
  { titulo: "Pollerías", keys: ["gallo giro"], emoji: "🐓" },
  { titulo: "Pescadería", keys: ["almeja"], emoji: "🐠" },
  { titulo: "Lácteos", keys: ["pastora", "piccolina"], emoji: "🧀" },
  {
    titulo: "Farmacias",
    keys: [
      "farmacia",
      "farmacias",
      "farmadrogueria",
      "benavides",
      "similares",
      "ahorro",
      "pablo",
    ],
    emoji: "💊",
  },
  {
      titulo: "Vinos y Licores",
      keys: ["prissa", "vineria"],
      emoji: "🍾",
  },
  { titulo: "Papelerías", keys: ["papelomas", "depot", "ofix"], emoji: "📎" },
  { titulo: "Lavandería", keys: ["yumikos"], emoji: "👕" },
  {
    titulo: "Desayunos",
    keys: ["toks", "viejo", "ocho 30", "tagers", "almorzero", "asadoja", "cuetzalan"],
    emoji: "🍳",
  },
  { titulo: "Taquerías", keys: ["oriental", "don pastor", "salsa premier",  "suprema", "diego", "sirloncito", "toda", "activo", "rickis"], emoji: "🌮" },
  { titulo: "Pizzerías", keys: ["caesar", "domino", "angelotti", "vittorio"], emoji: "🍕" },
  {
    titulo: "Comida Asiática",
    keys: ["sushiitto", "sushi seven", "rock n wok", "domu", "stop by ramen", "obento"],
    emoji: "🍜",
  },
  {
    titulo: "Hamburguesas",
    keys: ["mcdonald", "carl", "burger", "mccarthy", "chido"],
    emoji: "🍔",
  },
  { titulo: "Barbacoa", keys: ["barbaquita", "zapata"], emoji: "🫕" },
  {
    titulo: "Pollos y Flautas",
    keys: ["kfc", "pollo feliz", "flautlan", "wingstop"],
    emoji: "🍗",
  },
  {
      titulo: "Sandwiches",
      keys: ["subway"],
      emoji: "🥖",
  },
  {
    titulo: " Cemitas",
    keys: ["catedral"],
    emoji: "🫓",
  },
  {
    titulo: "Cochinita Pibil",
    keys: ["koi koi"],
    emoji: "🐽",
  },
  {
      titulo: "Memelas",
      keys: ["resurreccion"],
      emoji: "🌮",
  },
  {
    titulo: "Elotes y Esquites",
    keys: ["danielote", "d skite"],
    emoji: "🌽",
  },
  {
    titulo: "Fresas con Crema",
    keys: ["mi rey fresas"],
    emoji: "🍓",
},
  {
      titulo: "Las Marquesitas",
      keys: ["las marquesitas"],
      emoji: "🧇",
  },
  {
    titulo: "Waffles",
    keys: ["wafflegg"],
    emoji: "🥞",
},
  { titulo: "Crepas", keys: ["crepa"], emoji: "🥞" },
  { titulo: "Cafeterías", keys: ["starbucks", "italian coffee", "milamour"], emoji: "☕" },
  { titulo: "Saludable", keys: ["greenbite"], emoji: "🥗" },
  { titulo: "Panaderías", keys: ["hackl", "rosario", "almendra"], emoji: "🥖" },
  { titulo: "Pastelerías", keys: ["la zarza", "la europea", "therese", "postreria", "tarlets", "karamella", "margu"], emoji: "🎂" },
  { titulo: "Heladerías", keys: ["santa clara", "queen", "moyo", "biancolatte"], emoji: "🍦" },
  { titulo: "Bebidas Preparadas", keys: ["rapichela", "clama"], emoji: "🍻" },
  { titulo: "Comida Libanesa", keys: ["biblos"], emoji: "🫔" },
  { titulo: "Pescados y Mariscos", keys: ["taco cabo", "marea"], emoji: "🦐" },
  { titulo: "Mascotas", keys: ["petco", "guau", "clinica", "hospital", "shop"], emoji: "🐾" },
  { titulo: "Conveniencia", keys: ["oxxo", "seven eleven", "circle", "3b", "rola", "waldo s"], emoji: "🏪" },
  {
      titulo: "Cosméticos",
      keys: ["el pequeño gigante"],
      emoji: "💄",
  },
];

// ─── Horario helpers ──────────────────────────────────────────────────────────
const MANDADITOS_FOOD_TITLES = new Set([
  ...SECCIONES_REST.map(function (section) { return section.titulo; }),
  "Desayunos", "Pollos y Flautas", "Sandwiches", "Elotes y Esquites",
  "Fresas con Crema", "Las Marquesitas", "Waffles", "Saludable",
  "Panaderías", "Pastelerías", "Heladerías", "Bebidas Preparadas", "Comida Libanesa",
]);
const SECCIONES_PEDIDOS_ESCRITOS = [
  {
    titulo: "Restaurantes por escrito",
    emoji: "📝",
    keys: SECCIONES_MAND.filter(function (section) {
      return MANDADITOS_FOOD_TITLES.has(section.titulo.trim());
    }).flatMap(function (section) { return section.keys; }),
  },
  ...SECCIONES_MAND,
];


// ─── Botones acceso rápido ─────────────────────────────────────────────────────
const botonesMandaditos = [
  {
    id: "supermercados",
    emoji: "🛒",
    label: "Supermercados",
    sectionId: "seccion-supermercados",
  },
  {
    id: "frutas y verduras",
    emoji: "🍎",
    label: "Frutas y Verduras",
    sectionId: "seccion-frutas-y-verduras",
  },
  {
    id: "carnicerías",
    emoji: "🥩",
    label: "Carnicerías",
    sectionId: "seccion-carniceriass",
  },
  {
    id: "pollerías",
    emoji: "🐓",
    label: "Pollerías",
    sectionId: "seccion-pollerias",
  },
  {
    id: "pescaderías",
    emoji: "🐟",
    label: "Pescaderías",
    sectionId: "seccion-pescaderia",
  },
  {
    id: "lacteos",
    emoji: "🧀",
    label: "Lácteos",
    sectionId: "seccion-lacteos",
  },
  {
    id: "papelerías",
    emoji: "📚",
    label: "Papelería",
    sectionId: "seccion-papelerias",
  },
  {
    id: "lavanderias",
    emoji: "🧺",
    label: "Lavanderías",
    sectionId: "seccion-lavanderia",
  },
  {
    id: "mascotas",
    emoji: "🐕",
    label: "Mascotas",
    sectionId: "seccion-mascotas",
  },
];

const botonesRestaurantes = [
  {
    id: "comida",
    emoji: "🍕",
    label: "Comida",
    sectionId: "seccion-restaurantes",
  },
  {
    id: "asiatica",
    emoji: "🍜",
    label: "Asiática",
    sectionId: "seccion-comida-asiatica",
  },
  {
    id: "elotes",
    emoji: "🌽",
    label: "Elotes y Antojitos",
    sectionId: "seccion-elotes-y-antojitos",
  },
  {
    id: "cheesesteak",
    emoji: "🥙",
    label: "Cheesesteak",
    sectionId: "seccion-cheesesteak",
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────
function getEmoji(cat: string): string {
  const m: Record<string, string> = {
    "desayunos y comidas": "🍳",
    cemitas: "🫓",
    tortas: "🥖",
    taqueria: "🌮",
    pizzeria: "🍕",
    hamburguesas: "🍔",
    "comida asiatica": "🍜",
    "pollos preparados": "🍗",
    "pescados y mariscos": "🦐",
    pozoleria: "🍲",
    "cochinita pibil": "🐽",
    carnitas: "🐖",
    barbacoa: "🫕",
    birria: "🌶️",
    "alitas y boneless": "🍗",
    "elotes y antojitos": "🌽",
    cafeteria: "☕",
    mandaditos: "🛒",
    tiendita: "🏪",
  };
  return m[normalizarCategoriaRestaurante(cat)] ?? "🍽️";
}

function buildGrad(cat: string): string {
  const m: Record<string, string> = {
    "desayunos y comidas": "linear-gradient(135deg,#1e3a5f,#1d4ed8)",
    cemitas: "linear-gradient(135deg,#713f12,#a16207)",
    tortas: "linear-gradient(135deg,#713f12,#b45309)",
    taqueria: "linear-gradient(135deg,#7c2d12,#c2410c)",
    pizzeria: "linear-gradient(135deg,#7f1d1d,#b91c1c)",
    hamburguesas: "linear-gradient(135deg,#1c1917,#78350f)",
    "comida asiatica": "linear-gradient(135deg,#134e4a,#0f766e)",
    "pollos preparados": "linear-gradient(135deg,#78350f,#b45309)",
    "pescados y mariscos": "linear-gradient(135deg,#0c4a6e,#0369a1)",
    pozoleria: "linear-gradient(135deg,#2e1065,#7c3aed)",
    "cochinita pibil": "linear-gradient(135deg,#713f12,#a16207)",
    carnitas: "linear-gradient(135deg,#7f1d1d,#b91c1c)",
    barbacoa: "linear-gradient(135deg,#431407,#92400e)",
    birria: "linear-gradient(135deg,#500724,#be123c)",
    "alitas y boneless": "linear-gradient(135deg,#7c2d12,#c2410c)",
    "elotes y antojitos": "linear-gradient(135deg,#713f12,#ca8a04)",
    cafeteria: "linear-gradient(135deg,#1c1917,#44403c)",
    mandaditos: "linear-gradient(135deg,#14532d,#15803d)",
    tiendita: "linear-gradient(135deg,#1e3a5f,#0369a1)",
  };
  return (
    m[normalizarCategoriaRestaurante(cat)] ??
      "linear-gradient(135deg,#1a1a2e,#2d2d44)"
  );
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────
function Skeleton() {
  return (
    <div
      style={{
        width: "176px",
        borderRadius: "24px",
        overflow: "hidden",
        background: "var(--bg-card)",
        border: "1px solid var(--border-subtle)",
        flexShrink: 0,
      }}
    >
      <div className="skeleton" style={{ height: "116px", borderRadius: 0 }} />
      <div
        style={{
          padding: "10px",
          display: "flex",
          flexDirection: "column",
          gap: "6px",
        }}
      >
        <div className="skeleton" style={{ height: "12px", width: "70%" }} />
        <div className="skeleton" style={{ height: "10px", width: "50%" }} />
      </div>
    </div>
  );
}

// ─── Tarjeta Negocio ──────────────────────────────────────────────────────────
function TarjetaNegocio(props: { merchant: Merchant; onClick: () => void }) {
  const m = props.merchant;
  const isClosed = !negocioAbierto(m);
  return (
    <div
      onClick={props.onClick}
      className="ce-card-press"
      style={{
        width: "min(176px, 100%)",
        borderRadius: "24px",
        boxShadow: "var(--shadow-soft)",
        overflow: "hidden",
        background: "var(--bg-card)",
        border: "1px solid var(--border-subtle)",
        cursor: "pointer",
        flexShrink: 0,
        filter: isClosed ? "grayscale(0.7) opacity(0.6)" : "none",
      }}
    >
      <div
        style={{
          height: "116px",
          background: buildGrad(m.category),
          position: "relative",
          overflow: "hidden",
        }}
      >
        {m.image_url ? (
          <SmartImg src={m.image_url} alt={m.name} fallback={<span style={{ color: "var(--color-green)", opacity: 0.55 }}><Icono e={getEmoji(m.category)} size={30} /></span>} />
        ) : (
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "32px",
              opacity: 0.4,
            }}
          >
            <Icono e={getEmoji(m.category)} size={30} style={{ color: "var(--color-green)" }} />
          </div>
        )}
        <div
          style={{
            position: "absolute",
            top: "8px",
            right: "8px",
            padding: "5px 10px",
            borderRadius: "999px",
            background: isClosed ? "rgba(0,0,0,0.72)" : "#15803D",
            fontSize: "11px",
            fontWeight: 800,
            color: "white",
          }}
        >
          {isClosed ? "Cerrado" : "● Abierto"}
        </div>
      </div>
      <div style={{ padding: "12px 14px 14px" }}>
        <p
          style={{
            fontSize: "15px",
            fontWeight: 800,
            color: "var(--text-primary)",
            margin: "0 0 3px 0",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {m.name}
        </p>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <span
            style={{
              fontSize: "13px",
              color: "var(--text-secondary)",
              fontWeight: 700,
            }}
          >
            <Icono e="★" size={11} style={{ verticalAlign: "-1px", marginRight: "3px", color: "var(--color-yellow)" }} />{(m.rating ?? 4.5).toFixed(1)}
          </span>
          <span style={{ fontSize: "13px", color: "var(--text-muted)" }}>
            · {m.delivery_time ?? "25-35 min"}
          </span>
        </div>
      </div>
    </div>
  );
}

// ─── Sección Horizontal ───────────────────────────────────────────────────────
function tituloAId(titulo: string): string {
  return (
    "seccion-" +
    titulo
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9-]/g, "")
  );
}

function SeccionH(props: {
  titulo: string;
  emoji: string;
  merchants: Merchant[];
  loading: boolean;
  onSelect: (m: Merchant) => void;
  customId?: string;
  forceVisible?: boolean;
}) {
  const [seccionRef, entrada] = useAparicion<HTMLDivElement>();
  if (!props.loading && props.merchants.length === 0 && !props.forceVisible) return null;
  return (
    <div
      ref={seccionRef}
      id={props.customId ?? tituloAId(props.titulo)}
      style={{ marginBottom: "22px" }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          padding: "0 16px",
          marginBottom: "10px",
        }}
      >
        <Icono e={props.emoji} size={24} style={{ color: "var(--color-green)" }} />
        <h2
          className="ce-display"
          style={{
            fontSize: "23px",
            color: "var(--text-primary)",
            margin: 0,
          }}
        >
          {props.titulo}
        </h2>
        {!props.loading && (
          <span style={{ fontSize: "14px", color: "var(--text-muted)" }}>
            ({props.merchants.length})
          </span>
        )}
      </div>
      {!props.loading && props.merchants.length === 0 && (
        <p style={{ padding: "12px 16px", fontSize: "13px", color: "var(--text-secondary)" }}>Todavía no hay negocios disponibles en esta categoría.</p>
      )}
      <div
        className={entrada}
        style={{
          overflowX: "auto",
          paddingLeft: "16px",
          paddingRight: "16px",
          paddingTop: "4px",
          paddingBottom: "14px",
          display: "flex",
          gap: "12px",
          scrollbarWidth: "none",
        }}
      >
        {props.loading
          ? [1, 2, 3].map(function (i) {
              return <Skeleton key={i} />;
            })
          : props.merchants.map(function (m) {
              return (
                <TarjetaNegocio
                  key={m.id}
                  merchant={m}
                  onClick={function () {
                    props.onSelect(m);
                  }}
                />
              );
            })}
      </div>
    </div>
  );
}

// ─── Banner rotativo ──────────────────────────────────────────────────────────
function Banner() {
  const [slide, setSlide] = useState(0);
  const slides = [
    {
      bg: "linear-gradient(135deg,#F9CF45,#F6B71E)",
      tinta: "#2B2106",
      ic: "⭐",
      t: "Changuito Expréss App",
      s: "Tu negocio aquí · 222-858-6650",
    },
    {
      bg: "linear-gradient(135deg,#E23B37,#B01F24)",
      tinta: "#ffffff",
      ic: "🚀",
      t: "¿Tienes un negocio?",
      s: "Únete a Changuito Express",
    },
    {
      bg: "linear-gradient(135deg,#17914B,#0F6B3A)",
      tinta: "#ffffff",
      ic: "📍",
      t: "LOMAS 1 ● 2 ● 3 ● LA VISTA",
      s: "Cobertura exclusiva limitada",
    },
    {
      bg: "linear-gradient(135deg,#2F6FE4,#1C46B8)",
      tinta: "#ffffff",
      ic: "💎",
      t: "Publica tus Productos",
      s: "En el Bazar Vecinal Exclusivo",
    },
  ];
  useEffect(function () {
    const t = setInterval(function () {
      setSlide(function (p) {
        return (p + 1) % slides.length;
      });
    }, 4500);
    return function () {
      clearInterval(t);
    };
  }, []);
  const s = slides[slide];
  return (
    <div style={{ padding: "4px 16px 0", marginBottom: "18px", background: "linear-gradient(var(--ce-hondo) 62%, transparent 62%)" }}>
      <div style={{ position: "relative", minHeight: "156px", borderRadius: "28px", overflow: "hidden", background: s.bg, boxShadow: "var(--shadow-lift)" }}>
        <div key={slide} className="ce-paso" style={{ position: "relative", zIndex: 1, width: "62%", padding: "20px 0 38px 20px", color: s.tinta }}>
          <p style={{ fontSize: "12px", fontWeight: 700, margin: "0 0 6px 0", opacity: 0.9 }}>Publicidad</p>
          <h3 className="ce-display" style={{ fontSize: "24px", margin: "0 0 6px 0" }}>{s.t}</h3>
          <p style={{ fontSize: "13.5px", lineHeight: 1.4, margin: 0 }}>{s.s.replace(/-/g, "\u2011")}</p>
        </div>
        <Changuito size={148} style={{ position: "absolute", right: "-6px", bottom: "4px" }} />
        <div aria-hidden="true" style={{ position: "absolute", bottom: "16px", left: "20px", display: "flex", gap: "5px" }}>
          {slides.map(function (_, i) {
            return <span key={i} style={{ width: i === slide ? "20px" : "7px", height: "7px", borderRadius: "7px", background: s.tinta, opacity: i === slide ? 1 : 0.35 }} />;
          })}
        </div>
      </div>
    </div>
  );
}

// ─── Modal Mandadito ──────────────────────────────────────────────────────────
function ModalMandadito(props: {
  merchant: Merchant;
  texto: string;
  onClose: () => void;
  onTextoChange: (texto: string) => void;
  onAgregar: (texto: string) => void;
}) {
  const cerrado = !negocioAbierto(props.merchant);
  return (
    <div
      className="ce-velo"
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.75)",
        zIndex: 400,
        display: "flex",
        alignItems: "flex-end",
      }}
      onClick={props.onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="written-order-title"
        className="ce-hoja"
        onKeyDown={function (event) { if (event.key === "Escape") props.onClose(); }}
        style={{
          width: "100%",
          maxWidth: "480px",
          margin: "0 auto",
          background: "var(--bg-card)",
          borderRadius: "28px 28px 0 0",
          padding: "24px 20px 40px",
        }}
        onClick={function (e) {
          e.stopPropagation();
        }}
      >
        <div
          style={{
            width: "40px",
            height: "4px",
            borderRadius: "2px",
            background: "var(--border-medium)",
            margin: "0 auto 20px",
          }}
        />
        <button type="button" aria-label="Cerrar pedido por escrito" onClick={props.onClose} style={{ display: "block", marginLeft: "auto", padding: "8px", color: "var(--text-primary)" }}><X size={20} /></button>
        <h2
          id="written-order-title"
          className="ce-display"
          style={{
            fontSize: "30px",
            color: "var(--text-primary)",
            margin: "0 0 4px 0",
          }}
        >
          {props.merchant.name}
        </h2>
        <p
          style={{
            fontSize: "15px",
            color: "var(--text-secondary)",
            margin: "0 0 16px 0",
          }}
        >
          Escribe lo que necesitas — se agregará a tu carrito
        </p>
        {cerrado && (
          <div
            style={{
              padding: "10px 14px",
              borderRadius: "12px",
              background: "rgba(239,68,68,0.10)",
              border: "1px solid rgba(239,68,68,0.22)",
              marginBottom: "12px",
              textAlign: "center",
            }}
          >
            <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--color-red)" }}>
              <Icono e="🔴" size={12} style={{ marginRight: "6px", verticalAlign: "0px" }} />Servicio cerrado — pedidos no disponibles en este momento
            </span>
          </div>
        )}
        <textarea
          aria-label="Tu pedido por escrito"
          autoFocus
          value={props.texto}
          onChange={function (e) {
            if (cerrado) return;
            props.onTextoChange(e.target.value);
          }}
          disabled={cerrado}
          placeholder={
            !cerrado
              ? "Ej: 1 pizza pepperoni mediana, 2 refrescos de cola..."
              : "Servicio cerrado"
          }
          rows={4}
          style={{
            width: "100%",
            boxSizing: "border-box",
            background: "var(--bg-base)",
            border: "1px solid var(--border-subtle)",
            borderRadius: "20px",
            padding: "16px",
            color: "var(--text-primary)",
            fontSize: "16px",
            outline: "none",
            resize: "none",
            fontFamily: "system-ui,sans-serif",
            marginBottom: "12px",
            opacity: cerrado ? 0.45 : 1,
            cursor: cerrado ? "not-allowed" : "text",
          }}
        />
        {!cerrado && (
          <button
            onClick={function () {
              if (props.texto.trim() === "") return;
              props.onAgregar(props.texto.trim());
            }}
            disabled={props.texto.trim() === ""}
            style={{
              width: "100%",
              background:
                props.texto.trim() === ""
                  ? "color-mix(in srgb, var(--ce-cta) 40%, transparent)"
                  : "var(--ce-cta)",
              color: "var(--ce-cta-tinta)",
              fontWeight: 900,
              fontSize: "17px",
              padding: "17px",
              borderRadius: "20px",
              border: "none",
              cursor: props.texto.trim() === "" ? "not-allowed" : "pointer",
            }}
          >
            Agregar al carrito
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Modal Checkout (Carrito + Dirección + Pago + Confirmar) ──────────────────
function ModalCheckout(props: {
  carrito: CartItem[];
  clienteId: string;
  clienteEmail: string;
  clienteNombre?: string;
  onClose: () => void;
  onPedidoOk: () => void;
  onRemoveItem: (id: string) => void;
  onUpdateCantidad: (id: string, delta: number) => void;
  onAgregarSalsa?: (id: string, salsa: string) => void;
}) {
  const [draft] = useState<CheckoutDraft | null>(function () {
    return getCheckoutDraft(props.clienteId, props.carrito);
  });
  const [paso, setPaso] = useState<
    "carrito" | "direccion" | "pago" | "resumen"
  >(draft?.paso ?? "carrito");
  const [direcciones, setDirecciones] = useState<Direccion[]>([]);
  const [dirSeleccionada, setDirSel] = useState<Direccion | null>(null);
  const [formaNueva, setFormaNueva] = useState(draft?.formaNueva ?? false);
  const [alias, setAlias] = useState(draft?.alias ?? "Casa");
  const [calle, setCalle] = useState(draft?.calle ?? "");
  const [numero, setNumero] = useState(draft?.numero ?? "");
  const [referencias, setReferencias] = useState(draft?.referencias ?? "");
  const [preferencias, setPreferencias] = useState(draft?.preferencias ?? "");
  const [formaPago, setFormaPago] = useState(draft?.formaPago ?? "efectivo");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [fraccionamientos, setFraccionamientos] = useState<Fraccionamiento[]>(
    [],
  );
  const [fraccionamientoSel, setFraccionamientoSel] =
    useState<Fraccionamiento | null>(null);
  const [fracSearch, setFracSearch] = useState(draft?.fracSearch ?? "");
  const [costoEnvio, setCostoEnvio] = useState(50);
  const [aplicarEnvioGratis, setAplicarEnvioGratis] = useState(false);
  const [envioGratis, setEnvioGratis] = useState<{
    status: "loading" | "available" | "unavailable" | "error";
    remainingOrders: number | null;
  }>({ status: "loading", remainingOrders: null });

  useEffect(function () {
    let activo = true;
    let solicitud = 0;
    const cargarDisponibilidad = async function () {
      const solicitudActual = ++solicitud;
      setEnvioGratis({ status: "loading", remainingOrders: null });
      try {
        const [walletResult, deliveredResult] = await Promise.all([
          supabase
            .from("monedero_cliente")
            .select("envios_gratis_usados")
            .eq("user_id", props.clienteId)
            .maybeSingle(),
          supabase
            .from("pedidos")
            .select("id", { count: "exact", head: true })
            .eq("cliente_id", props.clienteId)
            .eq("estatus", "entregado"),
        ]);
        if (walletResult.error) throw walletResult.error;
        if (deliveredResult.error) throw deliveredResult.error;
        if (deliveredResult.count === null) {
          throw new Error("No se pudo verificar el historial de pedidos.");
        }
        if (!activo || solicitudActual !== solicitud) return;
        const progress = getFreeShippingProgress(
          deliveredResult.count,
          walletResult.data?.envios_gratis_usados ?? 0,
        );
        setAplicarEnvioGratis(progress.available);
        setEnvioGratis({
          status: progress.available ? "available" : "unavailable",
          remainingOrders: progress.remainingOrders,
        });
      } catch (error) {
        console.error("[Changuito] No se pudo verificar el envío gratis:", error);
        if (activo && solicitudActual === solicitud) {
          setEnvioGratis({ status: "error", remainingOrders: null });
        }
      }
    };
    const refrescarDisponibilidad = function () {
      if (document.visibilityState === "visible") cargarDisponibilidad();
    };

    cargarDisponibilidad();
    window.addEventListener("focus", refrescarDisponibilidad);
    document.addEventListener("visibilitychange", refrescarDisponibilidad);
    return function () {
      activo = false;
      solicitud += 1;
      window.removeEventListener("focus", refrescarDisponibilidad);
      document.removeEventListener("visibilitychange", refrescarDisponibilidad);
    };
  }, [props.clienteId]);

  const bloqueados = itemsBloqueados(props.carrito);
  const sinSalsa = props.carrito.filter(function (i) { return salsasFaltantes(i) > 0; });
  const hayBloqueados = bloqueados.length > 0 || sinSalsa.length > 0;
  useEffect(
    function () {
      if (hayBloqueados && paso !== "carrito") setPaso("carrito");
    },
    [hayBloqueados, paso],
  );
  const subtotal = props.carrito.reduce(function (a, i) {
    return esItemBloqueado(i) ? a : a + i.precio * i.cantidad;
  }, 0);
  const negociosCount = new Set(
    props.carrito.map(function (i) {
      return i.negocio_id;
    }),
  ).size;
  const cargoEnvio = getShippingCharge(
    costoEnvio,
    Math.max(0, negociosCount - 1) * 15,
    envioGratis.status === "available" && aplicarEnvioGratis,
  );
  const totalEnvio = cargoEnvio.total;
  const total = subtotal + totalEnvio;

  // Cargar direcciones guardadas
  useEffect(function () {
    supabase
      .from("direcciones_cliente")
      .select("*")
      .eq("cliente_id", props.clienteId)
      .order("es_principal", { ascending: false })
      .then(function (r) {
        if (r.data && r.data.length > 0) {
          setDirecciones(r.data as Direccion[]);
          setDirSel(
            r.data.find(function (d: Direccion) {
              return d.id === draft?.dirSeleccionadaId;
            }) ??
              r.data.find(function (d: Direccion) {
              return d.es_principal;
            }) ?? r.data[0],
          );
        } else {
          setFormaNueva(true);
        }
      });
  }, []);

  // Cargar fraccionamientos
  useEffect(function () {
    supabase
      .from("fraccionamientos")
      .select("id,nombre,costo_envio")
      .order("nombre", { ascending: true })
      .then(function (r) {
        if (r.data) {
          setFraccionamientos(r.data as Fraccionamiento[]);
          const restored = (r.data as Fraccionamiento[]).find(function (item) {
            return item.id === draft?.fraccionamientoId;
          });
          if (restored) setFraccionamientoSel(restored);
        }
      });
  }, []);

  useEffect(
    function () {
      writeFormDraft<CheckoutDraft>(props.clienteId, CHECKOUT_DRAFT_ID, {
        cartSignature: checkoutCartSignature(props.carrito),
        paso,
        dirSeleccionadaId: dirSeleccionada?.id ?? draft?.dirSeleccionadaId ?? null,
        formaNueva,
        alias,
        calle,
        numero,
        referencias,
        preferencias,
        formaPago,
        fraccionamientoId:
          fraccionamientoSel?.id ?? draft?.fraccionamientoId ?? null,
        fracSearch,
      });
    },
    [
      props.clienteId,
      props.carrito,
      paso,
      dirSeleccionada,
      formaNueva,
      alias,
      calle,
      numero,
      referencias,
      preferencias,
      formaPago,
      fraccionamientoSel,
      fracSearch,
    ],
  );

  async function guardarDireccionNueva(): Promise<Direccion | null> {
    if (!calle || !numero) {
      setError("Ingresa calle y número.");
      return null;
    }
    const { data, error: err } = await supabase
      .from("direcciones_cliente")
      .insert({
        cliente_id: props.clienteId,
        alias,
        calle,
        numero_casa: numero,
        referencias,
        referencias_entrega: preferencias,
        es_principal: direcciones.length === 0,
      })
      .select()
      .single();
    if (err) {
      setError(err.message);
      return null;
    }
    return data as Direccion;
  }

  async function confirmarPedido() {
    if (props.carrito.some(function (i) { return salsasFaltantes(i) > 0; })) {
      setPaso("carrito");
      setError("Elige la salsa de tus alitas antes de confirmar.");
      return;
    }
    if (itemsBloqueados(props.carrito).length > 0) {
      setPaso("carrito");
      setError("Tu carrito tiene productos con precio por confirmar. Quítalos para continuar.");
      return;
    }
    const usarEnvioGratis =
      envioGratis.status === "available" && aplicarEnvioGratis;
    if (
      formaPago === "en_linea" &&
      props.carrito.some(function (item) { return item.tipo === "mandadito"; })
    ) {
      setError("Los mandaditos se cotizan por escrito. Elige efectivo o transferencia para este pedido.");
      return;
    }
    if (formaPago === "en_linea" && usarEnvioGratis) {
      setError("El envío gratis aún no se puede combinar con Mercado Pago. Desactiva la recompensa o elige otra forma de pago.");
      return;
    }
    setEnviando(true);
    setError("");
    try {
      let dir = dirSeleccionada;
      if (formaNueva) {
        dir = await guardarDireccionNueva();
        if (!dir) {
          setEnviando(false);
          return;
        }
      }

      if (formaPago === "en_linea") {
        const checkout = await iniciarPagoMercadoPago(
          props.carrito.map(function (item) {
            return { id: item.id, quantity: item.cantidad };
          }),
          dir
            ? dir.calle + " " + dir.numero_casa + (dir.referencias ? ", " + dir.referencias : "")
            : "",
          fraccionamientoSel?.id ?? null,
        );
        window.location.assign(checkout.init_point);
        return;
      }

      // Agrupar por negocio (para mensaje WhatsApp)
      const porNegocio: Record<string, CartItem[]> = {};
      props.carrito.forEach(function(item) {
        if (!porNegocio[item.negocio_id]) porNegocio[item.negocio_id] = [];
        porNegocio[item.negocio_id].push(item);
      });

      // Un solo pedido para todo el carrito
      const negocioNombres = Array.from(new Set(props.carrito.map(function(i) { return i.negocio; }))).join(', ');
      const primerNegocioId = props.carrito[0]?.negocio_id ?? '';
      const idsNegocios = Object.keys(porNegocio);
      if (idsNegocios.length > 1) {
        // Un pedido por negocio: cada comercio y repartidor ve solo lo suyo.
        // El envío completo se asigna al primer pedido; la suma iguala al total.
        const ordenes = idsNegocios.map(function (id, indice) {
          const items = porNegocio[id];
          const sub = items.reduce(function (a, i) {
            return a + i.precio * i.cantidad;
          }, 0);
          return {
            negocio_id: id,
            negocio_nombre: items[0].negocio,
            total_pagar: Math.round((sub + (indice === 0 ? totalEnvio : 0)) * 100) / 100,
          };
        });
        const direccionTexto = dir ? dir.calle + " " + dir.numero_casa : "";
        const { data: multi, error: errorMulti } = await supabase.rpc(
          "crear_pedidos_multinegocio",
          {
            p_pedidos: ordenes,
            p_cliente_email: props.clienteEmail,
            p_forma_pago: formaPago,
            p_direccion: direccionTexto,
            p_usar_envio_gratis: usarEnvioGratis,
          },
        );
        if (errorMulti) {
          const funcionAusente =
            errorMulti.code === "PGRST202" || errorMulti.code === "42883";
          if (funcionAusente && !usarEnvioGratis) {
            const { error: errFilas } = await supabase.from("pedidos").insert(
              ordenes.map(function (o) {
                return {
                  cliente_id: props.clienteId,
                  negocio_id: o.negocio_id,
                  negocio_nombre: o.negocio_nombre,
                  total_pagar: o.total_pagar,
                  estatus: "pendiente",
                  canal: "webapp",
                  cliente_email: props.clienteEmail,
                  forma_pago: formaPago,
                  direccion: direccionTexto,
                };
              }),
            );
            if (errFilas) throw new Error("Error al guardar pedido: " + errFilas.message);
          } else {
            console.error("[Changuito] Error creando pedidos por negocio:", errorMulti);
            throw new Error(
              "No pudimos crear tus pedidos y no se guardó ninguno. Intenta de nuevo.",
            );
          }
        } else if (!multi?.ok) {
          throw new Error(
            multi?.error ?? "No se pudieron crear los pedidos. No se guardó ninguno.",
          );
        }
      } else if (usarEnvioGratis) {
        const { data, error: errorPedido } = await supabase.rpc(
          "crear_pedido_con_envio_gratis",
          {
            p_negocio_id: primerNegocioId,
            p_negocio_nombre: negocioNombres,
            p_total_pagar: total,
            p_cliente_email: props.clienteEmail,
            p_forma_pago: formaPago,
            p_direccion: dir ? dir.calle + " " + dir.numero_casa : "",
          },
        );
        if (errorPedido) {
          console.error("[Changuito] Error aplicando el envío gratis:", errorPedido);
          throw new Error(
            "No pudimos aplicar tu envío gratis y no se creó el pedido. Intenta de nuevo o desactiva la recompensa para pagar el envío normal.",
          );
        }
        if (!data?.ok) {
          throw new Error(
            data?.error ??
              "Tu envío gratis ya no está disponible. No se creó el pedido; vuelve a revisar el total.",
          );
        }
      } else {
        const { error: errPedido } = await supabase.from("pedidos").insert({
          cliente_id: props.clienteId,
          negocio_id: primerNegocioId,
          negocio_nombre: negocioNombres,
          total_pagar: total,
          estatus: "pendiente",
          canal: "webapp",
          cliente_email: props.clienteEmail,
          forma_pago: formaPago,
          direccion: dir ? dir.calle + " " + dir.numero_casa : "",
        });
        if (errPedido) {
          console.error("[Changuito] Error guardando pedido en Supabase:", errPedido);
          throw new Error("Error al guardar pedido: " + errPedido.message);
        }
      }

      // Actualizar monedero: +1 pedido
      if (!usarEnvioGratis) {
        try {
          const { data: mon } = await supabase
            .from("monedero_cliente")
            .select("id, pedidos_realizados")
            .eq("user_id", props.clienteId)
            .single();
          if (mon) {
            await supabase
              .from("monedero_cliente")
              .update({
                pedidos_realizados: (mon.pedidos_realizados ?? 0) + 1,
                updated_at: new Date().toISOString(),
              })
              .eq("id", mon.id);
          } else {
            await supabase
              .from("monedero_cliente")
              .insert([{ user_id: props.clienteId, pedidos_realizados: 1 }]);
          }
        } catch (_) {
          /* silencioso */
        }
      }

      // Mensaje WhatsApp estructurado
      const linea = "━━━━━━━━━━━━━━━━━━━━━━";
      let msg = "*🛵 CHANGUITO EXPRESS APP*\n" + linea + "\n";
      msg +=
        "👤 *Cliente:* " + (props.clienteNombre || props.clienteEmail) + "\n";
      msg +=
        "📍 *Dirección:* " +
        (dir
          ? dir.calle +
            " " +
            dir.numero_casa +
            (dir.referencias ? ", " + dir.referencias : "")
          : "") +
        "\n";
      if (dir?.preferencias_entrega)
        msg += "🔔 *Instrucciones:* " + dir.preferencias_entrega + "\n";
      msg +=
        "💳 *Pago:* " +
        FORMAS_PAGO.find(function (f) {
          return f.id === formaPago;
        })?.label +
        "\n";
      msg += linea + "\n\n";

      Object.entries(porNegocio).forEach(function ([_, items]) {
        msg += "🍽️ *" + items[0].negocio.toUpperCase() + "*\n";
        items.forEach(function (item) {
          if (esItemBloqueado(item)) return;
          if (item.tipo === "mandadito") {
            msg += "   📝 " + item.nombre + "\n";
          } else {
            msg +=
              "   • " +
              item.nombre +
              " x" +
              item.cantidad +
              " = $" +
              (item.precio * item.cantidad).toFixed(2) +
              "\n";
            msg += lineaSalsasWhatsApp(item);
          }
        });
        msg += linea + "\n";
      });

      msg += "\n🚚 *Envío:* $" + totalEnvio.toFixed(2);
      if (cargoEnvio.discount > 0) {
        msg += "\n🎁 *Envío gratis aplicado:* -$" + cargoEnvio.discount.toFixed(2);
      }
      if (fraccionamientoSel) msg += " (" + fraccionamientoSel.nombre + ")";
      if (negociosCount > 1)
        msg +=
          " [+$" + ((negociosCount - 1) * 15).toFixed(0) + " multi-negocio]";
      msg += "\n";
      msg += "*💰 TOTAL A PAGAR: $" + total.toFixed(2) + "*\n" + linea;

      window.open(
        "https://wa.me/" + PHONE_OPERATIVO + "?text=" + encodeURIComponent(msg),
        "_blank",
      );
      clearFormDraft(props.clienteId, CHECKOUT_DRAFT_ID);
      props.onPedidoOk();
    } catch (err: any) {
      setError(err.message ?? "Error al procesar el pedido.");
    } finally {
      setEnviando(false);
    }
  }

  const bgCard = "var(--bg-card)";
  const bgBase = "var(--bg-base)";
  const textPrim = "var(--text-primary)";
  const textMuted = "var(--text-muted)";
  const border = "var(--border-subtle)";

  return (
    <div
      className="ce-velo"
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(8,24,16,0.62)",
        zIndex: 500,
        display: "flex",
        alignItems: "flex-end",
      }}
      onClick={props.onClose}
    >
      <div
        className="ce-hoja"
        style={{
          ...({ "--color-yellow": "var(--ce-cta)", "--color-yellow-dim": "color-mix(in srgb, var(--ce-verde) 12%, transparent)" } as React.CSSProperties),
          width: "100%",
          maxWidth: "480px",
          margin: "0 auto",
          background: bgCard,
          borderRadius: "28px 28px 0 0",
          padding: "24px 20px 40px",
          maxHeight: "90vh",
          overflowY: "auto",
          position: "relative",
        }}
        onClick={function (e) {
          e.stopPropagation();
        }}
      >
        {/* X cerrar */}
        <button
          onClick={props.onClose}
          style={{
            position: "absolute",
            top: "14px",
            right: "14px",
            width: "32px",
            height: "32px",
            borderRadius: "50%",
            background: "var(--bg-base)",
            border: "1px solid var(--border-subtle)",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 10,
          }}
        >
          <X
            style={{
              width: "16px",
              height: "16px",
              color: "var(--text-primary)",
            }}
          />
        </button>
        {/* Handle + título */}
        <div
          style={{
            width: "40px",
            height: "4px",
            borderRadius: "2px",
            background: "var(--border-medium)",
            margin: "0 auto 20px",
          }}
        />

        {/* Pasos */}
        <div style={{ display: "flex", gap: "6px", marginBottom: "20px" }}>
          {(["carrito", "direccion", "pago", "resumen"] as const).map(
            function (p, i) {
              const activo = paso === p;
              const pasoIdx = [
                "carrito",
                "direccion",
                "pago",
                "resumen",
              ].indexOf(paso);
              const done = i < pasoIdx;
              const labels = ["Carrito", "Dirección", "Pago", "Confirmar"];
              const iconos = ["🛒", "📍", "💳", "✅"];
              return (
                <div
                  key={p}
                  style={{
                    flex: 1,
                    textAlign: "center",
                    padding: "9px 2px",
                    borderRadius: "14px",
                    background: activo
                      ? "var(--color-yellow-dim)"
                      : done
                        ? "rgba(34,197,94,0.1)"
                        : "var(--bg-base)",
                    border: `1px solid ${activo ? "var(--color-yellow)" : done ? "var(--color-green)" : border}`,
                  }}
                >
                  <p
                    style={{
                      fontSize: "11px",
                      fontWeight: 800,
                      color: activo
                        ? "var(--color-yellow)"
                        : done
                          ? "var(--color-green)"
                          : textMuted,
                      margin: 0,
                    }}
                  >
                    <Icono e={iconos[i]} size={18} style={{ display: "block", margin: "0 auto 4px" }} />{labels[i]}
                  </p>
                </div>
              );
            },
          )}
        </div>

        {/* ── PASO 0: CARRITO ── */}
        {paso === "carrito" && (
          <div className="ce-paso">
            <h3
              className="ce-display"
              style={{
                fontSize: "29px",
                paddingRight: "36px",
                color: textPrim,
                margin: "0 0 14px 0",
              }}
            >
              Tu carrito
            </h3>

            {props.carrito.length === 0 ? (
              <div style={{ textAlign: "center", padding: "4px 0 22px" }}>
                <span style={{ display: "flex", justifyContent: "center", marginBottom: "10px" }}><Changuito size={190} /></span>
                <p style={{ fontSize: "17px", fontWeight: 800, color: textPrim, margin: "0 0 4px" }}>Tu carrito está vacío</p>
                <p style={{ fontSize: "14px", color: "var(--text-secondary)", margin: 0 }}>Agrega algo y lo llevamos a tu puerta.</p>
              </div>
            ) : (
              <div style={{ marginBottom: "14px" }}>
                {props.carrito.map(function (item) {
                  return (
                    <div
                      key={item.id}
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "center",
                        gap: "12px 10px",
                        padding: "15px 14px 14px 16px",
                        marginBottom: "12px",
                        borderRadius: "24px",
                        border: `1px solid ${border}`,
                        boxShadow: "var(--shadow-soft)",
                      }}
                    >
                      <div style={{ flex: "1 1 calc(100% - 46px)", minWidth: 0 }}>
                        <p
                          style={{
                            fontSize: "17px",
                            lineHeight: 1.25,
                            fontWeight: 800,
                            color: textPrim,
                            margin: "0 0 2px 0",
                          }}
                        >
                          <Icono e={item.emoji ?? "🛍️"} size={14} style={{ color: "var(--color-green)", marginRight: "5px", verticalAlign: "-2px" }} />{item.nombre}
                        </p>
                        {salsasPorUnidad(item.id) > 0 && (
                          <p style={{ fontSize: "13px", fontWeight: 700, color: "var(--text-secondary)", margin: "0 0 2px 0" }}>
                            <Icono e="🌶" size={12} style={{ color: "var(--color-red)", marginRight: "4px", verticalAlign: "-2px" }} />Salsa: {resumenSalsas(item.salsas) || "por elegir"}
                          </p>
                        )}
                        <p
                          style={{
                            fontSize: "13px",
                            color: textMuted,
                            margin: 0,
                          }}
                        >
                          {item.negocio}
                        </p>
                      </div>
                      {item.tipo === "producto" && !esItemBloqueado(item) && (
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            order: 2,
                            padding: "4px",
                            borderRadius: "999px",
                            background: "var(--color-green-dim)",
                          }}
                        >
                          <button
                            onClick={function () {
                              props.onUpdateCantidad(item.id, -1);
                            }}
                            style={{
                              width: "40px",
                              height: "40px",
                              borderRadius: "50%",
                              border: `1px solid ${border}`,
                              background: "var(--bg-card)",
                              color: textPrim,
                              fontSize: "20px",
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            −
                          </button>
                          <span
                            style={{
                              fontSize: "17px",
                              fontWeight: 850,
                              color: textPrim,
                              minWidth: "24px",
                              textAlign: "center",
                            }}
                          >
                            {item.cantidad}
                          </span>
                          <button
                            disabled={salsasPorUnidad(item.id) > 0}
                            title={salsasPorUnidad(item.id) > 0 ? "Para agregar otra, elige su salsa desde el menú del negocio" : undefined}
                            onClick={function () {
                              props.onUpdateCantidad(item.id, 1);
                            }}
                            style={{
                              width: "40px",
                              height: "40px",
                              borderRadius: "50%",
                              border: `1px solid ${border}`,
                              background: "var(--bg-card)",
                              color: textPrim,
                              fontSize: "20px",
                              cursor: salsasPorUnidad(item.id) > 0 ? "not-allowed" : "pointer",
                              opacity: salsasPorUnidad(item.id) > 0 ? 0.35 : 1,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            +
                          </button>
                        </div>
                      )}
                      <span
                        style={{
                          fontSize: "20px",
                          fontWeight: 900,
                          order: 3,
                          marginLeft: "auto",
                          fontVariantNumeric: "tabular-nums",
                          color: "var(--color-yellow)",
                          minWidth: "50px",
                          textAlign: "right",
                        }}
                      >
                        {esItemBloqueado(item)
                          ? PRECIO_POR_CONFIRMAR
                          : item.tipo === "producto"
                            ? "$" + (item.precio * item.cantidad).toFixed(2)
                            : "$—"}
                      </span>
                      <button
                        onClick={function () {
                          props.onRemoveItem(item.id);
                        }}
                        style={{
                          order: 1,
                          alignSelf: "flex-start",
                          width: "36px",
                          height: "36px",
                          borderRadius: "50%",
                          border: "none",
                          background: "rgba(239,68,68,0.1)",
                          color: "#ef4444",
                          fontSize: "14px",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        ×
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {props.carrito.length > 0 && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "6px 4px",
                  marginBottom: "14px",
                }}
              >
                <span
                  style={{ fontSize: "18px", fontWeight: 850, color: textPrim }}
                >
                  Subtotal
                </span>
                <span
                  style={{
                    fontSize: "30px",
                    lineHeight: 1,
                    fontWeight: 900,
                    color: "var(--color-yellow)",
                  }}
                >
                  ${subtotal.toFixed(2)}
                </span>
              </div>
            )}

            {props.carrito.some(function (i) {
              return i.tipo === "mandadito";
            }) && (
              <div
                style={{
                  padding: "10px 14px",
                  borderRadius: "12px",
                  background: "rgba(212,175,55,0.08)",
                  border: "1px solid rgba(212,175,55,0.25)",
                  marginBottom: "12px",
                }}
              >
                <p
                  style={{
                    margin: 0,
                    fontSize: "11px",
                    lineHeight: "1.5",
                    color: "var(--text-muted)",
                  }}
                >
                  <Icono e="⚠" size={14} style={{ color: "#D97706", marginRight: "6px", verticalAlign: "-2px" }} /><strong style={{ color: "#B45309" }}>Nota sobre Mandaditos:</strong> El total a pagar puede variar dependiendo del ticket final de compra en solicitudes de Mandaditos (pedidos escritos), ya que los precios exactos se verificarán al momento de la compra.
                </p>
              </div>
            )}
            {sinSalsa.length > 0 && (
              <div role="alert" style={{ padding: "12px 14px", borderRadius: "14px", background: "var(--color-yellow-dim)", border: "1px solid var(--border-subtle)", marginBottom: "12px" }}>
                <p style={{ margin: "0 0 8px 0", fontSize: "13px", fontWeight: 900, color: textPrim }}><Icono e="🌶" size={14} style={{ color: "var(--color-red)", marginRight: "6px", verticalAlign: "-2px" }} />Elige la salsa (sin costo)</p>
                {sinSalsa.map(function (item) {
                  return (
                    <div key={item.id} style={{ marginBottom: "8px" }}>
                      <p style={{ margin: "0 0 6px", fontSize: "12px", color: textMuted }}>{item.nombre} · faltan {salsasFaltantes(item)}</p>
                      <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                        {SALSAS_WINGS_ARMY.map(function (salsa) {
                          return (
                            <button key={salsa} type="button" onClick={function () { props.onAgregarSalsa?.(item.id, salsa); setError(""); }}
                              style={{ padding: "8px 12px", borderRadius: "12px", border: "none", background: "var(--color-yellow)", color: "var(--ce-cta-tinta)", fontSize: "12px", fontWeight: 800, cursor: "pointer" }}>
                              {salsa}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {bloqueados.length > 0 && (
              <div
                role="alert"
                style={{
                  padding: "12px 14px",
                  borderRadius: "14px",
                  background: "rgba(239,68,68,0.08)",
                  border: "1px solid rgba(239,68,68,0.35)",
                  marginBottom: "12px",
                }}
              >
                <p style={{ margin: "0 0 8px 0", fontSize: "12px", lineHeight: 1.5, color: textPrim }}>
                  <strong><Icono e="⚠" size={14} style={{ marginRight: "6px", verticalAlign: "-2px" }} />{bloqueados.length === 1 ? "Un producto tiene" : bloqueados.length + " productos tienen"} precio por confirmar.</strong>{" "}
                  No se pueden pedir todavía: {bloqueados.map(function (b) { return b.nombre; }).join(", ")}.
                </p>
                <button
                  onClick={function () {
                    bloqueados.forEach(function (b) {
                      props.onRemoveItem(b.id);
                    });
                    setError("");
                  }}
                  style={{
                    padding: "9px 14px",
                    borderRadius: "12px",
                    border: "none",
                    background: "#ef4444",
                    color: "#ffffff",
                    fontSize: "12px",
                    fontWeight: 900,
                    cursor: "pointer",
                  }}
                >
                  {bloqueados.length === 1 ? "Quitar producto" : "Quitar estos productos"}
                </button>
              </div>
            )}
            <button
              onClick={function () {
                if (hayBloqueados) return;
                setPaso("direccion");
              }}
              disabled={props.carrito.length === 0 || hayBloqueados}
              style={{
                width: "100%",
                background:
                  props.carrito.length === 0 || hayBloqueados
                    ? "color-mix(in srgb, var(--ce-cta) 35%, transparent)"
                    : "var(--color-yellow)",
                color: "var(--ce-cta-tinta)",
                fontWeight: 900,
                fontSize: "17px",
                padding: "17px",
                borderRadius: "20px",
                border: "none",
                cursor: props.carrito.length === 0 || hayBloqueados ? "not-allowed" : "pointer",
              }}
            >
              Continuar al pago →
            </button>
          </div>
        )}

        {/* ── PASO 1: DIRECCIÓN ── */}
        {paso === "direccion" && (
          <div className="ce-paso">
            <h3
              className="ce-display"
              style={{
                fontSize: "29px",
                paddingRight: "36px",
                color: textPrim,
                margin: "0 0 14px 0",
              }}
            >
              ¿Dónde entregamos?
            </h3>

            {/* Direcciones guardadas */}
            {!formaNueva &&
              direcciones.map(function (d) {
                const sel = dirSeleccionada?.id === d.id;
                return (
                  <div
                    key={d.id}
                    onClick={function () {
                      setDirSel(d);
                    }}
                    style={{
                      padding: "14px 16px",
                      borderRadius: "16px",
                      marginBottom: "10px",
                      cursor: "pointer",
                      border: `2px solid ${sel ? "var(--color-yellow)" : border}`,
                      background: sel ? "var(--color-yellow-dim)" : bgBase,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        marginBottom: "4px",
                      }}
                    >
                      <p
                        style={{
                          fontSize: "13px",
                          fontWeight: 800,
                          color: textPrim,
                          margin: 0,
                        }}
                      >
                        <MapPin
                          style={{
                            width: "13px",
                            height: "13px",
                            display: "inline",
                            marginRight: "5px",
                            verticalAlign: "middle",
                          }}
                        />
                        {d.alias}
                      </p>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        {sel && (
                          <Check
                            style={{
                              width: "16px",
                              height: "16px",
                              color: "var(--color-yellow)",
                            }}
                          />
                        )}
                        <button
                          onClick={async function (e) {
                            e.stopPropagation();
                            await supabase
                              .from("direcciones_cliente")
                              .delete()
                              .eq("id", d.id);
                            setDirecciones(function (prev) {
                              const upd = prev.filter(function (x) {
                                return x.id !== d.id;
                              });
                              if (upd.length === 0) setFormaNueva(true);
                              if (dirSeleccionada?.id === d.id)
                                setDirSel(upd[0] ?? null);
                              return upd;
                            });
                          }}
                          style={{
                            background: "none",
                            border: "none",
                            cursor: "pointer",
                            color: "var(--color-red)",
                            padding: "2px",
                            lineHeight: 0,
                            flexShrink: 0,
                          }}
                        >
                          <Trash2 style={{ width: "14px", height: "14px" }} />
                        </button>
                      </div>
                    </div>
                    <p
                      style={{ fontSize: "12px", color: textMuted, margin: 0 }}
                    >
                      {d.calle} {d.numero_casa}
                    </p>
                    {d.referencias && (
                      <p
                        style={{
                          fontSize: "11px",
                          color: textMuted,
                          margin: "2px 0 0 0",
                        }}
                      >
                        {d.referencias}
                      </p>
                    )}
                  </div>
                );
              })}

            {/* Botón agregar nueva */}
            {!formaNueva && (
              <button
                onClick={function () {
                  setFormaNueva(true);
                  setDirSel(null);
                }}
                style={{
                  width: "100%",
                  padding: "12px",
                  borderRadius: "14px",
                  border: `1px dashed ${border}`,
                  background: "transparent",
                  color: textMuted,
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  marginBottom: "16px",
                }}
              >
                <PlusIcon style={{ width: "14px", height: "14px" }} />
                Agregar nueva dirección
              </button>
            )}

            {/* Formulario nueva dirección */}
            {formaNueva && (
              <div
                style={{
                  background: bgBase,
                  borderRadius: "16px",
                  padding: "16px",
                  border: `1px solid ${border}`,
                  marginBottom: "16px",
                }}
              >
                <p
                  style={{
                    fontSize: "13px",
                    fontWeight: 700,
                    color: textPrim,
                    margin: "0 0 12px 0",
                  }}
                >
                  Nueva dirección
                </p>
                {/* Alias field */}
                <div style={{ marginBottom: "10px" }}>
                  <p
                    style={{
                      fontSize: "11px",
                      fontWeight: 600,
                      color: textMuted,
                      margin: "0 0 4px 0",
                    }}
                  >
                    Alias / Nombre (Casa, Trabajo...)
                  </p>
                  <input
                    value={alias}
                    onChange={function (e) {
                      setAlias(e.target.value);
                    }}
                    placeholder="Casa, Trabajo"
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      padding: "11px 14px",
                      borderRadius: "12px",
                      border: `1px solid ${border}`,
                      background: "var(--bg-card)",
                      color: textPrim,
                      fontSize: "13px",
                      outline: "none",
                    }}
                  />
                </div>
                {/* Fraccionamiento selector */}
                <div style={{ marginBottom: "10px" }}>
                  <p
                    style={{
                      fontSize: "11px",
                      fontWeight: 600,
                      color: textMuted,
                      margin: "0 0 4px 0",
                    }}
                  >
                    <Icono e="🏘" size={13} style={{ marginRight: "6px", verticalAlign: "-2px" }} />Fraccionamiento / Clúster / Plaza
                  </p>
                  {fraccionamientoSel ? (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "10px 14px",
                        borderRadius: "12px",
                        border: "2px solid var(--color-yellow)",
                        background: "var(--color-yellow-dim)",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "13px",
                          fontWeight: 800,
                          color: textPrim,
                        }}
                      >
                        {fraccionamientoSel.nombre}
                      </span>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "10px",
                        }}
                      >
                        <span
                          style={{
                            fontSize: "12px",
                            fontWeight: 800,
                            color: "var(--color-yellow)",
                          }}
                        >
                          ${fraccionamientoSel.costo_envio}
                        </span>
                        <button
                          onClick={function () {
                            setFraccionamientoSel(null);
                            setCostoEnvio(50);
                            setFracSearch("");
                          }}
                          style={{
                            background: "none",
                            border: "none",
                            cursor: "pointer",
                            color: "var(--text-muted)",
                            padding: 0,
                            lineHeight: 0,
                          }}
                        >
                          <X style={{ width: "14px", height: "14px" }} />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <input
                        value={fracSearch}
                        onChange={function (e) {
                          setFracSearch(e.target.value);
                        }}
                        placeholder="Buscar fraccionamiento..."
                        style={{
                          width: "100%",
                          boxSizing: "border-box",
                          padding: "11px 14px",
                          borderRadius: "12px",
                          border: `1px solid ${border}`,
                          background: "var(--bg-card)",
                          color: textPrim,
                          fontSize: "13px",
                          outline: "none",
                          marginBottom: "4px",
                        }}
                      />
                      {fracSearch.trim() !== "" && (
                        <div
                          style={{
                            maxHeight: "140px",
                            overflowY: "auto",
                            borderRadius: "12px",
                            border: `1px solid ${border}`,
                            background: "var(--bg-card)",
                          }}
                        >
                          {fraccionamientos
                            .filter(function (f) {
                              return f.nombre
                                .toLowerCase()
                                .includes(fracSearch.toLowerCase());
                            })
                            .map(function (f) {
                              return (
                                <div
                                  key={f.id}
                                  onClick={function () {
                                    setFraccionamientoSel(f);
                                    setCostoEnvio(f.costo_envio);
                                    setFracSearch("");
                                  }}
                                  style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    padding: "10px 14px",
                                    cursor: "pointer",
                                    borderBottom: `1px solid ${border}`,
                                  }}
                                >
                                  <span
                                    style={{
                                      fontSize: "13px",
                                      fontWeight: 700,
                                      color: textPrim,
                                    }}
                                  >
                                    {f.nombre}
                                  </span>
                                  <span
                                    style={{
                                      fontSize: "12px",
                                      fontWeight: 800,
                                      color: "var(--color-yellow)",
                                    }}
                                  >
                                    ${f.costo_envio}
                                  </span>
                                </div>
                              );
                            })}
                          {fraccionamientos.filter(function (f) {
                            return f.nombre
                              .toLowerCase()
                              .includes(fracSearch.toLowerCase());
                          }).length === 0 && (
                            <p
                              style={{
                                fontSize: "12px",
                                color: "var(--text-muted)",
                                padding: "10px 14px",
                                margin: 0,
                              }}
                            >
                              Sin resultados
                            </p>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
                {/* Remaining address fields */}
                {[
                  {
                    label: "Calle / Torre *",
                    val: calle,
                    set: setCalle,
                    ph: "Av. Principal",
                  },
                  {
                    label: "Número / Depto *",
                    val: numero,
                    set: setNumero,
                    ph: "#123, Depto #123",
                  },
                  {
                    label: "Referencias",
                    val: referencias,
                    set: setReferencias,
                    ph: "Opcional",
                  },
                  {
                    label: "Instrucciones de entrega",
                    val: preferencias,
                    set: setPreferencias,
                    ph: "Opcional",
                  },
                ].map(function (f) {
                  return (
                    <div key={f.label} style={{ marginBottom: "10px" }}>
                      <p
                        style={{
                          fontSize: "11px",
                          fontWeight: 600,
                          color: textMuted,
                          margin: "0 0 4px 0",
                        }}
                      >
                        {f.label}
                      </p>
                      <input
                        value={f.val}
                        onChange={function (e) {
                          f.set(e.target.value);
                        }}
                        placeholder={f.ph}
                        style={{
                          width: "100%",
                          boxSizing: "border-box",
                          padding: "11px 14px",
                          borderRadius: "12px",
                          border: `1px solid ${border}`,
                          background: "var(--bg-card)",
                          color: textPrim,
                          fontSize: "13px",
                          outline: "none",
                        }}
                      />
                    </div>
                  );
                })}
                {direcciones.length > 0 && (
                  <button
                    onClick={function () {
                      setFormaNueva(false);
                      setDirSel(direcciones[0]);
                    }}
                    style={{
                      fontSize: "12px",
                      color: textMuted,
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                      padding: 0,
                      marginTop: "4px",
                    }}
                  >
                    ← Usar dirección guardada
                  </button>
                )}
              </div>
            )}

            {error && (
              <p
                style={{
                  fontSize: "12px",
                  color: "var(--color-red)",
                  marginBottom: "10px",
                }}
              >
                {error}
              </p>
            )}

            <div style={{ display: "flex", gap: "10px" }}>
              <button
                onClick={function () {
                  setPaso("carrito");
                }}
                style={{
                  flex: "0 0 88px",
                  padding: "17px 4px",
                  borderRadius: "20px",
                  border: `1px solid ${border}`,
                  background: "transparent",
                  color: textMuted,
                  fontWeight: 700,
                  fontSize: "13px",
                  cursor: "pointer",
                }}
              >
                ← Carrito
              </button>
              <button
                onClick={function () {
                  setError("");
                  setPaso("pago");
                }}
                disabled={!formaNueva && !dirSeleccionada}
                style={{
                  flex: 2,
                  background: "var(--color-yellow)",
                  color: "var(--ce-cta-tinta)",
                  fontWeight: 900,
                  fontSize: "16px",
                  padding: "17px",
                  borderRadius: "20px",
                  border: "none",
                  cursor: "pointer",
                }}
              >
                Continuar →
              </button>
            </div>
          </div>
        )}

        {/* ── PASO 2: FORMA DE PAGO ── */}
        {paso === "pago" && (
          <div className="ce-paso">
            <h3
              className="ce-display"
              style={{
                fontSize: "29px",
                paddingRight: "36px",
                color: textPrim,
                margin: "0 0 14px 0",
              }}
            >
              ¿Cómo vas a pagar?
            </h3>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "10px",
                marginBottom: "20px",
              }}
            >
              {FORMAS_PAGO.map(function (f) {
                const sel = formaPago === f.id;
                const pagoOnlineBloqueado =
                  f.id === "en_linea" &&
                  (props.carrito.some(function (item) { return item.tipo === "mandadito"; }) ||
                    (envioGratis.status === "available" && aplicarEnvioGratis));
                return (
                  <button
                    key={f.id}
                    type="button"
                    disabled={pagoOnlineBloqueado}
                    onClick={function () {
                      if (pagoOnlineBloqueado) return;
                      setFormaPago(f.id);
                    }}
                    style={{
                      padding: "20px 12px",
                      borderRadius: "24px",
                      border: `2px solid ${sel ? "var(--color-yellow)" : border}`,
                      background: sel ? "var(--color-yellow-dim)" : bgBase,
                      cursor: pagoOnlineBloqueado ? "not-allowed" : "pointer",
                      opacity: pagoOnlineBloqueado ? 0.48 : 1,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <Icono e={f.emoji} size={30} style={{ color: "var(--color-green)" }} />
                    <span
                      style={{
                        fontSize: "15px",
                        fontWeight: 750,
                        color: sel ? "var(--color-yellow)" : textPrim,
                      }}
                    >
                      {f.id === "en_linea" ? "Mercado Pago" : f.label}
                    </span>
                  </button>
                );
              })}
            </div>
            <p style={{ fontSize: "11px", color: textMuted, margin: "-10px 0 16px", textAlign: "center" }}>
              Mercado Pago muestra los medios habilitados para tu cuenta, como tarjetas y, si está disponible, SPEI.
              {props.carrito.some(function (item) { return item.tipo === "mandadito"; })
                ? " Los mandaditos se pagan al cotizarse por escrito."
                : envioGratis.status === "available" && aplicarEnvioGratis
                  ? " Desactiva el envío gratis para pagar en línea."
                  : ""}
            </p>
            <div style={{ display: "flex", gap: "10px" }}>
              <button
                onClick={function () {
                  setPaso("direccion");
                }}
                style={{
                  flex: "0 0 88px",
                  padding: "17px 4px",
                  borderRadius: "20px",
                  border: `1px solid ${border}`,
                  background: "transparent",
                  color: textMuted,
                  fontWeight: 700,
                  fontSize: "13px",
                  cursor: "pointer",
                }}
              >
                ← Atrás
              </button>
              <button
                onClick={function () {
                  setPaso("resumen");
                }}
                style={{
                  flex: 2,
                  background: "var(--color-yellow)",
                  color: "var(--ce-cta-tinta)",
                  fontWeight: 900,
                  fontSize: "16px",
                  padding: "17px",
                  borderRadius: "20px",
                  border: "none",
                  cursor: "pointer",
                }}
              >
                Ver resumen →
              </button>
            </div>
          </div>
        )}

        {/* ── PASO 3: RESUMEN ── */}
        {paso === "resumen" && (
          <div className="ce-paso">
            <h3
              className="ce-display"
              style={{
                fontSize: "29px",
                paddingRight: "36px",
                color: textPrim,
                margin: "0 0 14px 0",
              }}
            >
              Resumen del pedido
            </h3>

            {/* Dirección */}
            <div
              style={{
                padding: "15px 18px",
                borderRadius: "20px",
                background: "var(--ce-photo-bg)",
                border: `1px solid ${border}`,
                marginBottom: "10px",
              }}
            >
              <p
                style={{
                  fontSize: "11px",
                  color: textMuted,
                  margin: "0 0 3px 0",
                  fontWeight: 700,
                  textTransform: "uppercase",
                }}
              >
                <Icono e="📍" size={12} style={{ marginRight: "6px", verticalAlign: "-2px" }} />Entrega
              </p>
              {dirSeleccionada ? (
                <p style={{ fontSize: "15px", color: textPrim, margin: 0 }}>
                  {dirSeleccionada.calle} {dirSeleccionada.numero_casa}
                </p>
              ) : (
                <p style={{ fontSize: "15px", color: textPrim, margin: 0 }}>
                  {calle} {numero}
                </p>
              )}
            </div>

            {/* Pago */}
            <div
              style={{
                padding: "15px 18px",
                borderRadius: "20px",
                background: "var(--ce-photo-bg)",
                border: `1px solid ${border}`,
                marginBottom: "14px",
              }}
            >
              <p
                style={{
                  fontSize: "11px",
                  color: textMuted,
                  margin: "0 0 3px 0",
                  fontWeight: 700,
                  textTransform: "uppercase",
                }}
              >
                <Icono e="💳" size={12} style={{ marginRight: "6px", verticalAlign: "-2px" }} />Pago
              </p>
              <p style={{ fontSize: "15px", color: textPrim, margin: 0 }}>
                <Icono e={FORMAS_PAGO.find(function (f) { return f.id === formaPago; })?.emoji} size={15} style={{ color: "var(--color-green)", marginRight: "6px", verticalAlign: "-3px" }} />
                {
                  FORMAS_PAGO.find(function (f) {
                    return f.id === formaPago;
                  })?.label
                }
              </p>
            </div>

            {/* Items */}
            <div style={{ marginBottom: "14px" }}>
              {props.carrito.map(function (item) {
                return (
                  <div
                    key={item.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "8px 0",
                      borderBottom: `1px solid ${border}`,
                    }}
                  >
                    <div>
                      <p
                        style={{
                          fontSize: "15px",
                          fontWeight: 700,
                          color: textPrim,
                          margin: 0,
                        }}
                      >
                        <Icono e={item.emoji ?? "🛍️"} size={14} style={{ color: "var(--color-green)", marginRight: "5px", verticalAlign: "-2px" }} />{item.nombre}
                      </p>
                      <p
                        style={{
                          fontSize: "13px",
                          color: textMuted,
                          margin: 0,
                        }}
                      >
                        {item.negocio}{" "}
                        {item.tipo === "producto" ? "· x" + item.cantidad : ""}
                      </p>
                    </div>
                    {item.tipo === "producto" && (
                      <span
                        style={{
                          fontSize: "13px",
                          fontWeight: 800,
                          color: "var(--color-yellow)",
                        }}
                      >
                        ${(item.precio * item.cantidad).toFixed(2)}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {envioGratis.status === "available" && (
              <div
                role="status"
                style={{
                  padding: "11px 13px",
                  borderRadius: "12px",
                  background: "rgba(34,197,94,0.1)",
                  border: "1px solid rgba(34,197,94,0.35)",
                  color: textPrim,
                  fontSize: "12px",
                  lineHeight: 1.45,
                  marginBottom: "10px",
                }}
              >
                <label
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: "9px",
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={aplicarEnvioGratis}
                    onChange={function (event) {
                      setAplicarEnvioGratis(event.target.checked);
                    }}
                    style={{ marginTop: "2px" }}
                  />
                  <span>
                    <strong style={{ color: "var(--color-green)" }}>
                      <Icono e="🎁" size={14} style={{ marginRight: "6px", verticalAlign: "-2px" }} />Tu envío gratis está disponible.
                    </strong>{" "}
                    {aplicarEnvioGratis
                      ? "Se descuentan $" +
                        cargoEnvio.discount.toFixed(2) +
                        " de la tarifa de entrega."
                      : "Activa esta opción para descontar $" +
                        costoEnvio.toFixed(2) +
                        " de la tarifa de entrega."}
                    {cargoEnvio.multiBusinessCharge > 0 && aplicarEnvioGratis
                      ? " El recargo por varios negocios se mantiene."
                      : ""}
                  </span>
                </label>
              </div>
            )}
            {envioGratis.status === "unavailable" && (
              <p
                role="status"
                style={{
                  fontSize: "11px",
                  color: textMuted,
                  margin: "0 0 10px 0",
                }}
              >
                Envío gratis no disponible.{" "}
                {envioGratis.remainingOrders === 1
                  ? "Te falta 1 pedido entregado para ganarlo."
                  : "Te faltan " +
                    envioGratis.remainingOrders +
                    " pedidos entregados para ganarlo."}
              </p>
            )}
            {envioGratis.status === "loading" && (
              <p
                role="status"
                style={{
                  fontSize: "11px",
                  color: textMuted,
                  margin: "0 0 10px 0",
                }}
              >
                Verificando si tienes envío gratis disponible…
              </p>
            )}
            {envioGratis.status === "error" && (
              <p
                role="status"
                style={{
                  fontSize: "11px",
                  color: textMuted,
                  margin: "0 0 10px 0",
                }}
              >
                No pudimos verificar tu recompensa; se muestra el envío normal.
              </p>
            )}

            {/* Total */}
            <div
              style={{
                padding: "15px 18px",
                borderRadius: "20px",
                background: "var(--ce-photo-bg)",
                border: `1px solid ${border}`,
                marginBottom: "14px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: "6px",
                }}
              >
                <span style={{ fontSize: "15px", color: "var(--text-secondary)" }}>
                  Subtotal
                </span>
                <span
                  style={{ fontSize: "15px", fontWeight: 700, color: textPrim, textAlign: "right" }}
                >
                  ${subtotal.toFixed(2)}
                </span>
              </div>
              {cargoEnvio.discount > 0 && (
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginBottom: "6px",
                  }}
                >
                  <span style={{ fontSize: "13px", color: "var(--color-green)" }}>
                    <Icono e="🎁" size={13} style={{ marginRight: "6px", verticalAlign: "-2px" }} />Envío gratis aplicado
                  </span>
                  <span
                    style={{
                      fontSize: "13px",
                      fontWeight: 700,
                      color: "var(--color-green)",
                    }}
                  >
                    −${cargoEnvio.discount.toFixed(2)}
                  </span>
                </div>
              )}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: "8px",
                }}
              >
                <span style={{ fontSize: "15px", color: "var(--text-secondary)" }}>
                  Costo de envío
                </span>
                <span
                  style={{ fontSize: "15px", fontWeight: 700, color: textPrim, textAlign: "right" }}
                >
                  ${totalEnvio.toFixed(2)}
                  {fraccionamientoSel && (
                    <span
                      style={{
                        fontSize: "12.5px",
                        color: "var(--text-muted)",
                        fontWeight: 600,
                      }}
                    >
                      {" "}
                      ({fraccionamientoSel.nombre})
                    </span>
                  )}
                  {negociosCount > 1 && (
                    <span
                      style={{
                        fontSize: "12.5px",
                        color: "var(--color-yellow)",
                        fontWeight: 700,
                      }}
                    >
                      {" "}
                      (incluye ${((negociosCount - 1) * 15).toFixed(2)} por {negociosCount - 1} {negociosCount - 1 === 1 ? "negocio extra" : "negocios extra"})
                    </span>
                  )}
                </span>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  paddingTop: "8px",
                  borderTop: `1px solid ${border}`,
                }}
              >
                <span
                  style={{ fontSize: "18px", fontWeight: 850, color: textPrim }}
                >
                  Total{" "}
                  <span style={{ fontSize: "11px", fontWeight: 600, color: textMuted }}>con envío</span>
                </span>
                <span
                  style={{
                    fontSize: "28px",
                    lineHeight: 1,
                    fontWeight: 900,
                    fontVariantNumeric: "tabular-nums",
                    color: "var(--color-yellow)",
                  }}
                >
                  ${total.toFixed(2)}
                </span>
              </div>
            </div>

            {error && (
              <p
                style={{
                  fontSize: "12px",
                  color: "var(--color-red)",
                  marginBottom: "10px",
                }}
              >
                {error}
              </p>
            )}

            <div style={{ display: "flex", gap: "10px" }}>
              <button
                onClick={function () {
                  setPaso("pago");
                }}
                style={{
                  flex: "0 0 88px",
                  padding: "17px 4px",
                  borderRadius: "20px",
                  border: `1px solid ${border}`,
                  background: "transparent",
                  color: textMuted,
                  fontWeight: 700,
                  fontSize: "13px",
                  cursor: "pointer",
                }}
              >
                ← Atrás
              </button>
              <button
                onClick={confirmarPedido}
                disabled={enviando}
                style={{
                  flex: 1,
                  whiteSpace: "nowrap",
                  background: enviando ? "rgba(37,211,102,0.5)" : "#25D366",
                  color: "white",
                  fontWeight: 900,
                  fontSize: "16px",
                  padding: "17px 10px",
                  borderRadius: "20px",
                  border: "none",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  cursor: enviando ? "not-allowed" : "pointer",
                }}
              >
                {enviando ? (
                  <span className="spinner" />
                ) : (
                  <MessageCircle style={{ width: "16px", height: "16px" }} />
                )}
                {enviando ? "Procesando..." : "Confirmar por WhatsApp"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Dashboard Principal ──────────────────────────────────────────────────────
type MainTab = "restaurantes" | "mandaditos" | "tiendita";

export default function Dashboard(props: DashboardProps) {
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  const [tabActiva, setTabActiva] = useState<MainTab>("tiendita");
  const [search, setSearch] = useState<string>("");
  const [productosBusqueda, setProductosBusqueda] = useState<any[]>([]);
  const [salsaBusqueda, setSalsaBusqueda] = useState<any | null>(null);
  const [pedidoListo, setPedidoListo] = useState(false);
  const [selectedMerchant, setSelectedMerchant] = useState<Merchant | null>(
    null,
  );
  const [seccionAbierta, setSeccionAbierta] = useState<string | null>(null);
  const [restSectionTarget, setRestSectionTarget] = useState("");
  const [modalMandadito, setModalMandadito] = useState<Merchant | null>(null);
  const [textoMandadito, setTextoMandadito] = useState("");
  const [modalCheckout, setModalCheckout] = useState<boolean>(function () {
    return Boolean(getCheckoutDraft(props.session.user.id, props.carritoGlobal));
  });
  const [menuAbierto, setMenuAbierto] = useState(false);
  const menuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const menuPanelRef = useRef<HTMLDivElement | null>(null);
  const dashboardHeaderRef = useRef<HTMLDivElement | null>(null);
  const [dashboardHeaderHeight, setDashboardHeaderHeight] = useState(0);
  const [esMerchantAdmin, setEsMerchantAdmin] = useState(false);
  const [modalLimite, setModalLimite] = useState(false);
  const [changuiAbierto, setChanguiAbierto] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const [signingOutEverywhere, setSigningOutEverywhere] = useState(false);
  const [deviceSessionsOpen, setDeviceSessionsOpen] = useState(false);
  const [deviceSessions, setDeviceSessions] = useState<DeviceAuthSession[]>([]);
  const [loadingDeviceSessions, setLoadingDeviceSessions] = useState(false);
  const [deviceSessionsError, setDeviceSessionsError] = useState("");
  const [revokingDeviceSession, setRevokingDeviceSession] = useState("");
  const [deviceSessionsNotice, setDeviceSessionsNotice] = useState("");
  const [deviceLabelDrafts, setDeviceLabelDrafts] = useState<Record<string, string>>({});
  const [savingDeviceLabel, setSavingDeviceLabel] = useState("");
  const esAdmin =
    props.session.user.email === "uliseseven.7@gmail.com" ||
    props.session.user.rol === "admin";
  const rol = props.session.user.rol ?? "cliente";
  const puedeNegocio = esAdmin || rol === "negocio" || esMerchantAdmin;
  const puedeRepartidor = esAdmin || rol === "repartidor";

  useLayoutEffect(function () {
    const header = dashboardHeaderRef.current;
    if (!header) return;

    const measure = function () {
      setDashboardHeaderHeight(Math.ceil(header.getBoundingClientRect().height));
    };
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(header);
    window.addEventListener("resize", measure);
    return function () {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  useEffect(function () {
    if (!menuAbierto) return;

    const menuPanel = menuPanelRef.current;
    const closeButton = menuPanel?.querySelector<HTMLButtonElement>("button");
    closeButton?.focus();

    function handleMenuKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setMenuAbierto(false);
        menuTriggerRef.current?.focus();
        return;
      }

      if (event.key !== "Tab" || !menuPanel) return;
      const focusableElements = Array.from(
        menuPanel.querySelectorAll<HTMLButtonElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusableElements.length === 0) return;

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    }

    document.addEventListener("keydown", handleMenuKeyDown);
    return function () {
      document.removeEventListener("keydown", handleMenuKeyDown);
    };
  }, [menuAbierto]);

  useEffect(function () {
    async function checkMerchantAdmin() {
      try {
        const { data } = await supabase
          .from("merchant_admins")
          .select("merchant_id")
          .eq("user_id", props.session.user.id)
          .maybeSingle();
        if (data) setEsMerchantAdmin(true);
      } catch {
        /* ignore */
      }
    }
    checkMerchantAdmin();
  }, []);

  async function cerrarSesion() {
    setSignOutError("");
    try {
      await signOut(supabase);
      clearUserFormDrafts(props.session.user.id);
    } catch {
      setSignOutError(
        "No pudimos cerrar sesión. Tu sesión sigue activa. Intentá de nuevo.",
      );
    }
  }

  async function cerrarSesionEnTodosLosDispositivos() {
    const confirmed = window.confirm(
      "Se cerrará tu sesión en este dispositivo y se revocarán las sesiones de los demás. En otros dispositivos, el cierre puede tardar hasta que expire el token de acceso actual. ¿Querés continuar?",
    );
    if (!confirmed) return;

    setSignOutError("");
    setSigningOutEverywhere(true);
    try {
      await signOutEverywhere(supabase);
      clearUserFormDrafts(props.session.user.id);
      window.alert(
        "Se cerró tu sesión en este dispositivo y se revocaron las sesiones de los demás.",
      );
    } catch {
      setSignOutError(
        "No pudimos cerrar las sesiones de todos los dispositivos. Tu sesión sigue activa. Intentá de nuevo.",
      );
    } finally {
      setSigningOutEverywhere(false);
    }
  }

  async function cargarDispositivos() {
    setLoadingDeviceSessions(true);
    setDeviceSessionsError("");
    setDeviceSessionsNotice("");
    try {
      setDeviceSessions(await listDeviceAuthSessions(supabase));
    } catch {
      setDeviceSessionsError(
        "No pudimos cargar tus dispositivos. Revisá tu conexión y que las funciones de sesiones estén instaladas en Supabase.",
      );
    } finally {
      setLoadingDeviceSessions(false);
    }
  }

  async function revocarDispositivo(session: DeviceAuthSession) {
    if (session.is_current || revokingDeviceSession) return;
    const dispositivo = deviceDescription(session.user_agent);
    if (
      !window.confirm(
        `¿Querés cerrar la sesión de ${dispositivo}? Ya no podrá renovarse, aunque el acceso actual podría seguir funcionando hasta que venza. Después deberá iniciar sesión de nuevo.`,
      )
    ) {
      return;
    }

    setRevokingDeviceSession(session.session_id);
    setDeviceSessionsError("");
    setDeviceSessionsNotice("");
    try {
      const revoked = await revokeDeviceAuthSession(
        supabase,
        session.session_id,
      );
      if (revoked) {
        setDeviceSessionsNotice(
          "La sesión se revocó. El acceso actual de ese dispositivo podría continuar hasta que venza.",
        );
      } else {
        setDeviceSessionsNotice(
          "Esa sesión ya no estaba activa. Actualizamos la lista.",
        );
      }
      setDeviceSessions(await listDeviceAuthSessions(supabase));
    } catch {
      setDeviceSessionsError(
        "No pudimos cerrar esa sesión. Puede que ya no esté activa; actualizá la lista e intentá de nuevo.",
      );
    } finally {
      setRevokingDeviceSession("");
    }
  }

  async function guardarNombreDispositivo(session: DeviceAuthSession) {
    const label = deviceLabelDrafts[session.session_id] ?? session.label ?? "";
    setSavingDeviceLabel(session.session_id);
    setDeviceSessionsError("");
    setDeviceSessionsNotice("");
    try {
      await saveDeviceAuthSessionLabel(supabase, session.session_id, label);
      setDeviceSessions(await listDeviceAuthSessions(supabase));
      setDeviceLabelDrafts(function (drafts) {
        const nextDrafts = { ...drafts };
        delete nextDrafts[session.session_id];
        return nextDrafts;
      });
      setDeviceSessionsNotice(
        label.trim()
          ? "Nombre del dispositivo guardado."
          : "Nombre del dispositivo eliminado.",
      );
    } catch {
      setDeviceSessionsError(
        "No pudimos guardar el nombre. Revisá tu conexión e intentá de nuevo.",
      );
    } finally {
      setSavingDeviceLabel("");
    }
  }

  function alternarDispositivos() {
    const abrir = !deviceSessionsOpen;
    setDeviceSessionsOpen(abrir);
    if (abrir) void cargarDispositivos();
  }

  // FIX PARPADEO: aplicar el tema ANTES del primer paint
  useLayoutEffect(
    function () {
      document.documentElement.setAttribute("data-theme", props.theme);
    },
    [props.theme],
  );

  const isDark = props.theme === "dark";
  const username =
    props.session.user.nombre ||
    props.session.user.email?.split("@")[0] ||
    "usuario";
  const totalItems = props.carritoGlobal.reduce(function (a, i) {
    return a + i.cantidad;
  }, 0);
  const totalPrecio =
    props.carritoGlobal.reduce(function (a, i) {
      return a + i.precio * i.cantidad;
    }, 0) + COSTO_ENVIO;

  const fetchMerchants = useCallback(async function () {
    setLoading(true);
    setError("");
    try {
      const { data, error: err } = await supabase
        .from("merchants")
        .select(
          "id,name,category,rating,delivery_time,image_url,is_open,phone_number,commission,horario_apertura,horario_cierre,horario_semanal",
        )
        .order("is_open", { ascending: false })
        .order("name", { ascending: true });
      if (err) throw err;
      setMerchants(data ?? []);
    } catch (e: any) {
      setError(e.message ?? "Error al cargar negocios.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(
    function () {
      fetchMerchants();
    },
    [fetchMerchants],
  );

  useEffect(
    function () {
      if (loading || modalMandadito) return;
      const draft = readFormDraft<ActiveWrittenOrderDraft>(
        props.session.user.id,
        WRITTEN_ORDER_ACTIVE_DRAFT_ID,
      );
      if (!draft) return;
      if (typeof draft.merchantId !== "string") {
        clearFormDraft(props.session.user.id, WRITTEN_ORDER_ACTIVE_DRAFT_ID);
        return;
      }
      const merchant = merchants.find(function (candidate) {
        return (
          candidate.id === draft.merchantId &&
          candidate.category?.toLowerCase() === "mandaditos"
        );
      });
      if (!merchant) return;
      const savedText = readFormDraft<unknown>(
        props.session.user.id,
        writtenOrderDraftId(merchant.id),
      );
      if (savedText !== null && typeof savedText !== "string") {
        clearFormDraft(props.session.user.id, writtenOrderDraftId(merchant.id));
      }
      setTextoMandadito(typeof savedText === "string" ? savedText : "");
      setModalMandadito(merchant);
    },
    [loading, merchants, modalMandadito, props.session.user.id],
  );

  useEffect(
    function () {
      const term = search.trim();
      if (!term) {
        setProductosBusqueda([]);
        return;
      }
      const timer = setTimeout(async function () {
        try {
          const { data } = await supabase
            .from("products")
            .select(
              "id, name, price, merchant_id, merchants:merchant_id(id, name, phone_number)",
            )
            .ilike("name", "%" + term + "%")
            .eq("is_available", true)
            .limit(30);
          setProductosBusqueda((data ?? []).filter(function (p: any) { return !esProductoOculto(p.id); }));
        } catch (_) {
          setProductosBusqueda([]);
        }
      }, 350);
      return function () {
        clearTimeout(timer);
      };
    },
    [search],
  );

  if (selectedMerchant !== null) {
    return (
      <VistaNegocio
        merchant={selectedMerchant}
        theme={props.theme}
        onThemeToggle={props.onThemeToggle}
        clienteEmail={props.session.user.email}
        carritoGlobal={props.carritoGlobal}
        onUpdateCarritoGlobal={props.onUpdateCarritoGlobal}
        onVolver={function () {
          setSelectedMerchant(null);
        }}
      />
    );
  }

  function porCats(cats: string[], names?: string[]): Merchant[] {
    return merchants.filter(function (m) {
      const byCategory = cats.some(function (c) {
        return (
          normalizarCategoriaRestaurante(m.category) ===
          normalizarCategoriaRestaurante(c)
        );
      });
      if (byCategory) return true;
      if (!names || names.length === 0) return false;
      const n = m.name?.toLowerCase().trim() ?? "";
      return names.some(function (nm) {
        return n.includes(nm.toLowerCase());
      });
    });
  }

  function porKeys(keys: string[]): Merchant[] {
    return merchants.filter(function (m) {
      if (m.category?.toLowerCase() !== "mandaditos") return false;
      const n = m.name.toLowerCase();
      return keys.some(function (k) {
        return n.includes(k.toLowerCase());
      });
    });
  }

  function abrirMandadito(merchant: Merchant) {
    const savedText = readFormDraft<unknown>(
      props.session.user.id,
      writtenOrderDraftId(merchant.id),
    );
    if (savedText !== null && typeof savedText !== "string") {
      clearFormDraft(props.session.user.id, writtenOrderDraftId(merchant.id));
    }
    writeFormDraft<ActiveWrittenOrderDraft>(
      props.session.user.id,
      WRITTEN_ORDER_ACTIVE_DRAFT_ID,
      { merchantId: merchant.id },
    );
    const text = typeof savedText === "string" ? savedText : "";
    writeFormDraft(props.session.user.id, writtenOrderDraftId(merchant.id), text);
    setTextoMandadito(
      text,
    );
    setModalMandadito(merchant);
  }

  function cambiarTextoMandadito(texto: string) {
    setTextoMandadito(texto);
    if (modalMandadito) {
      writeFormDraft<ActiveWrittenOrderDraft>(
        props.session.user.id,
        WRITTEN_ORDER_ACTIVE_DRAFT_ID,
        { merchantId: modalMandadito.id },
      );
      writeFormDraft(
        props.session.user.id,
        writtenOrderDraftId(modalMandadito.id),
        texto,
      );
    }
  }

  function agregarMandadito(merchant: Merchant, texto: string): boolean {
    const negociosActuales = new Set(
      props.carritoGlobal.map(function (i) {
        return i.negocio_id;
      }),
    );
    if (!negociosActuales.has(merchant.id) && negociosActuales.size >= 4) {
      setModalLimite(true);
      return false;
    }
    const item: CartItem = {
      id: merchant.id + "-" + Date.now(),
      nombre: texto,
      precio: 0,
      cantidad: 1,
      negocio: merchant.name,
      negocio_id: merchant.id,
      phone_number: merchant.phone_number ?? PHONE_OPERATIVO,
      tipo: "mandadito",
      emoji: "📝",
    };
    props.onUpdateCarritoGlobal([...props.carritoGlobal, item]);
    return true;
  }

  function agregarProductoBusqueda(producto: any, salsas?: string[]) {
    if (!tienePrecioConfirmado(producto?.price)) return;
    const porUnidad = salsasPorUnidad(producto.id);
    if (porUnidad > 0 && (!salsas || salsas.length < porUnidad)) {
      setSalsaBusqueda(producto);
      return;
    }
    const mer = producto.merchants as any;
    const existente = props.carritoGlobal.find(function (i) {
      return i.id === producto.id;
    });
    if (existente) {
      props.onUpdateCarritoGlobal(
        props.carritoGlobal.map(function (i) {
          if (i.id !== producto.id) return i;
          return salsas
            ? { ...i, cantidad: i.cantidad + 1, salsas: [...(i.salsas ?? []), ...salsas] }
            : { ...i, cantidad: i.cantidad + 1 };
        }),
      );
    } else {
      const item: CartItem = {
        id: producto.id,
        nombre: producto.name,
        precio: producto.price ?? 0,
        cantidad: 1,
        negocio: mer?.name ?? "",
        negocio_id: mer?.id ?? producto.merchant_id ?? "",
        phone_number: mer?.phone_number ?? PHONE_OPERATIVO,
        tipo: "producto",
        ...(salsas ? { salsas: salsas.slice() } : {}),
      };
      props.onUpdateCarritoGlobal([...props.carritoGlobal, item]);
    }
  }

  // Cambio explícito de pestaña: limpia la búsqueda y vuelve arriba.
  function cambiarPestana(tab: MainTab) {
    const cambia = tab !== tabActiva;
    setTabActiva(tab);
    setSearch("");
    if (cambia) window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function irASeccion(tab: MainTab, seccion?: string) {
    setTabActiva(tab);
    setSearch("");
    if (seccion) {
      setSeccionAbierta(seccion);
      setTimeout(function () {
        const el = document.getElementById(tituloAId(seccion));
        if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 250);
    }
  }

  function tabStyle(t: MainTab): React.CSSProperties {
    const active = tabActiva === t;
    const accent = "var(--ce-verde)"; /* navegación general: siempre verde Changuito */
    return {
      flex: 1,
      padding: "10px 2px",
      border: "none",
      borderRadius: "16px",
      cursor: "pointer",
      fontSize: "12px",
      fontWeight: active ? 850 : 650,
      background: active ? accent : "transparent",
      color: active ? "#ffffff" : "var(--text-secondary)",
      boxShadow: active ? "0 4px 12px rgba(15,50,40,0.18)" : "none",
      transition: "all 0.2s",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      gap: "6px",
      minHeight: "44px",
      whiteSpace: "nowrap",
    };
  }

  function renderContenido() {
    if (search.trim() !== "" && tabActiva !== "tiendita") {
      const q = search.toLowerCase();
      const resNegocios = merchants.filter(function (m) {
        return (
          m.name.toLowerCase().includes(q) ||
          (m.category ?? "").toLowerCase().includes(q)
        );
      });
      const totalRes = resNegocios.length + productosBusqueda.length;
      return (
        <div style={{ padding: "0 16px 40px" }}>
          <p
            style={{
              fontSize: "12px",
              color: "var(--text-muted)",
              margin: "0 0 14px 0",
            }}
          >
            {totalRes} resultados para "{search}"
          </p>

          {/* Productos encontrados */}
          {productosBusqueda.length > 0 && (
            <div style={{ marginBottom: "20px" }}>
              <p
                style={{
                  fontSize: "11px",
                  fontWeight: 800,
                  color: "var(--text-muted)",
                  textTransform: "uppercase",
                  letterSpacing: "0.08em",
                  margin: "0 0 10px 0",
                }}
              >
                <Icono e="🛍" size={13} style={{ color: "var(--color-green)", marginRight: "6px", verticalAlign: "-2px" }} />Productos
              </p>
              <div
                style={{ display: "flex", flexDirection: "column", gap: "8px" }}
              >
                {productosBusqueda.map(function (p) {
                  const yaEnCarrito = props.carritoGlobal.find(function (i) {
                    return i.id === p.id;
                  });
                  const mer = p.merchants as any;
                  return (
                    <div
                      key={p.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "12px",
                        padding: "12px 14px",
                        borderRadius: "14px",
                        background: "var(--bg-card)",
                        border: "1px solid var(--border-subtle)",
                        boxShadow: "var(--shadow-card)",
                      }}
                    >
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p
                          style={{
                            fontSize: "13px",
                            fontWeight: 800,
                            color: "var(--text-primary)",
                            margin: "0 0 2px 0",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {p.name}
                        </p>
                        <p
                          style={{
                            fontSize: "11px",
                            color: "var(--text-muted)",
                            margin: 0,
                          }}
                        >
                          {mer?.name ?? ""}
                        </p>
                      </div>
                      <p
                        style={{
                          fontSize: "15px",
                          fontWeight: 900,
                          color: "var(--ce-cta)",
                          margin: "0 8px 0 0",
                          flexShrink: 0,
                        }}
                      >
                        {tienePrecioConfirmado(p.price)
                          ? "$" + Number(p.price).toFixed(0)
                          : PRECIO_POR_CONFIRMAR}
                      </p>
                      {tienePrecioConfirmado(p.price) && <button
                        onClick={function () {
                          agregarProductoBusqueda(p);
                        }}
                        style={{
                          padding: "7px 14px",
                          borderRadius: "10px",
                          border: "none",
                          background: yaEnCarrito
                            ? "var(--color-green-dim)"
                            : "var(--ce-cta)",
                          color: yaEnCarrito ? "var(--ce-cta)" : "var(--ce-cta-tinta)",
                          fontSize: "12px",
                          fontWeight: 900,
                          cursor: "pointer",
                          whiteSpace: "nowrap",
                          flexShrink: 0,
                        }}
                      >
                        {yaEnCarrito
                          ? "En carrito: " + yaEnCarrito.cantidad
                          : "+ Agregar"}
                      </button>}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Negocios encontrados */}
          {resNegocios.length > 0 && (
            <div>
              <p
                style={{
                  fontSize: "11px",
                  fontWeight: 800,
                  color: "var(--text-muted)",
                  textTransform: "uppercase",
                  letterSpacing: "0.08em",
                  margin: "0 0 10px 0",
                }}
              >
                <Icono e="🏪" size={13} style={{ color: "var(--color-green)", marginRight: "6px", verticalAlign: "-2px" }} />Negocios
              </p>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "12px",
                }}
              >
                {resNegocios.map(function (m) {
                  return (
                    <TarjetaNegocio
                      key={m.id}
                      merchant={m}
                      onClick={function () {
                        m.category?.toLowerCase() === "mandaditos"
                          ? abrirMandadito(m)
                          : setSelectedMerchant(m);
                      }}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {totalRes === 0 && (
            <div style={{ textAlign: "center", padding: "40px 0" }}>
              <span style={{ display: "flex", justifyContent: "center", marginBottom: "10px" }}><Changuito size={160} /></span>
              <p style={{ fontSize: "13px", color: "var(--text-muted)" }}>
                Sin resultados para "{search}"
              </p>
            </div>
          )}
        </div>
      );
    }

    // Botones de categoría: fichas circulares con acento de la paleta de marca
    // (verde, amarillo, rojo y azul) para que se sientan familiares y distintos.
    const ACENTOS_MARCA = ["#159447", "#F6C945", "#E84844", "#2979DA"];
    const estiloBotonCat: React.CSSProperties = {
      width: "82px",
      padding: "2px 0 4px",
      background: "transparent",
      border: "none",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: "7px",
      cursor: "pointer",
      fontSize: "11px",
      lineHeight: 1.2,
      fontWeight: 700,
      textAlign: "center",
      color: isDark ? "#E8E2D0" : "var(--text-primary)",
      flexShrink: 0,
    };
    function estiloFichaCat(_i: number): React.CSSProperties {
      const c = "#16A34A";
      return {
        width: "62px",
        height: "62px",
        borderRadius: "50%",
        display: "grid",
        placeItems: "center",
        fontSize: "28px",
        background: isDark
          ? "radial-gradient(circle at 30% 25%, " + c + "40, " + c + "14)"
          : "radial-gradient(circle at 30% 25%, #ffffff, " + c + "26)",
        border: "1.5px solid " + c + (isDark ? "88" : "66"),
        boxShadow: "0 6px 14px " + c + (isDark ? "26" : "30"),
        color: isDark ? "#4dff88" : "#15803D",
      };
    }
    const estiloFichaBot: React.CSSProperties = {
      width: "62px",
      height: "62px",
      borderRadius: "50%",
      display: "grid",
      placeItems: "center",
      fontSize: "28px",
      color: "#3b2a06",
      background: "linear-gradient(135deg,#f6c445,#e0a526)",
      border: "2px solid " + (isDark ? "#f6d77a" : "#fff"),
      boxShadow: "0 0 0 2px #e0a526, 0 8px 18px rgba(224,165,38,.45)",
    };
    const estiloScrollRow: React.CSSProperties = {
      display: "flex",
      overflowX: "auto",
      gap: "6px",
      paddingBottom: "8px",
      scrollbarWidth: "none" as any,
      msOverflowStyle: "none" as any,
      WebkitOverflowScrolling: "touch" as any,
    };
    const estiloBotonChanguiBot: React.CSSProperties = {
      ...estiloBotonCat,
      color: isDark ? "#f6d77a" : "#92400e",
    };
    function irAMandadito(sec: string | null) {
      if (tabActiva !== "mandaditos") {
        setTabActiva("mandaditos");
        setSearch("");
      }
      if (sec) {
        setSeccionAbierta(sec);
      }
      setTimeout(function () {
        const id = sec ? tituloAId(sec) : "seccion-mandaditos-top";
        scrollToSectionHeading(id);
      }, 160);
    }
    function irARestaurante(secId: string) {
      setRestSectionTarget(secId);
      if (tabActiva !== "restaurantes") {
        setTabActiva("restaurantes");
        setSearch("");
        setTimeout(function () {
          scrollToSectionHeading(secId);
        }, 160);
      } else {
        setSearch("");
        setTimeout(function () { scrollToSectionHeading(secId); }, 160);
      }
    }
    const tituloBloqueStyle: React.CSSProperties = {
      fontSize: "24px",
      color: isDark ? "#E8E2D0" : "var(--text-primary)",
      margin: "8px 0 8px 0",
    };
    const estiloAccesosSticky: React.CSSProperties = {
      position: "sticky",
      top: dashboardHeaderHeight,
      zIndex: 45,
      background: "var(--bg-nav)",
      backdropFilter: "blur(18px)",
      borderBottom: "1px solid var(--border-subtle)",
    };
    const bloqueMandaditos = (
        <div data-section-access-nav style={{ ...estiloAccesosSticky, padding: "4px 16px 8px" }}>
          <h3 className="ce-display" style={tituloBloqueStyle}>Mandaditos</h3>
          <p style={{ fontSize: "13px", lineHeight: 1.4, color: "var(--text-secondary)", marginBottom: "12px" }}>Compras y restaurantes por escrito · sin menú, nos dices qué llevar</p>
          <div style={estiloScrollRow}>
            {SECCIONES_PEDIDOS_ESCRITOS.map(function (sec, i) {
              return (
                <button
                  key={sec.titulo}
                  aria-label={"Mandaditos: " + sec.titulo.trim()}
                  onClick={function () {
                    irAMandadito(sec.titulo);
                  }}
                  style={estiloBotonCat}
                >
                  <span style={estiloFichaCat(i)}><Icono e={sec.emoji} size={27} /></span>
                  {sec.titulo.trim()}
                </button>
              );
            })}
            <button
              onClick={function () {
                setChanguiAbierto(true);
              }}
              style={estiloBotonChanguiBot}
            >
              <span style={estiloFichaBot}><Icono e="🐒" size={58} /></span>
              ChanguiBot
            </button>
          </div>
        </div>
    );
    const bloqueRestaurantes = (
        <div data-section-access-nav style={{ ...estiloAccesosSticky, padding: "3px 16px 8px" }}>
          <h3 className="ce-display" style={tituloBloqueStyle}>Restaurantes</h3>
          <div style={estiloScrollRow}>
            {[
              {
                emoji: "🍳",
                label: "Desayunos/Comidas",
                secId: "seccion-desayunos-y-comidas",
              },
              { emoji: "🫓", label: "Cemitas", secId: "seccion-cemitas" },
              { emoji: "🫔", label: "Memelas", secId: "seccion-memelas" },
              { emoji: "🥖", label: "Tortas", secId: "seccion-tortas" },
              { emoji: "🌮", label: "Taquerías", secId: "seccion-taquerias" },
              { emoji: "🍕", label: "Pizzerías", secId: "seccion-pizzerias" },
              {
                emoji: "🍔",
                label: "Hamburguesas",
                secId: "seccion-hamburguesas",
              },
              {
                emoji: "🍜",
                label: "Comida Asiática",
                secId: "seccion-asiatica",
              },
              {
                emoji: "🍗",
                label: "Pollos Preparados",
                secId: "seccion-pollos-preparados",
              },
              {
                emoji: "🦐",
                label: "Pescados y Mariscos",
                secId: "seccion-pescados-y-mariscos",
              },
              { emoji: "🍲", label: "Pozolerías", secId: "seccion-pozoleria" },
              {
                emoji: "🫙",
                label: "Cochinita Pibil",
                secId: "seccion-cochinita-pibil",
              },
              { emoji: "🥩", label: "Carnitas", secId: "seccion-carnitas" },
              { emoji: "🫕", label: "Barbacoa", secId: "seccion-barbacoa" },
              { emoji: "🌶️", label: "Birria", secId: "seccion-birria" },
              {
                emoji: "🍗",
                label: "Alitas y Boneless",
                secId: "seccion-alitas-y-boneless",
              },
              {
                emoji: "🌽",
                label: "Elotes y Antojitos",
                secId: "seccion-elotes",
              },
              { emoji: "🥞", label: "Crepas", secId: "seccion-crepas" },
              { emoji: "🥙", label: "Cheesesteak", secId: "seccion-cheese" },
              { emoji: "☕", label: "Cafeterías", secId: "seccion-cafeterias" },
            ].map(function (btn, i) {
              return (
                <button
                  key={btn.label + i}
                  aria-label={"Restaurantes: " + btn.label}
                  onClick={function () {
                    irARestaurante(btn.secId);
                  }}
                  style={estiloBotonCat}
                >
                  <span style={estiloFichaCat(i)}><Icono e={btn.emoji} size={27} /></span>
                  {btn.label.replace("/", " / ")}
                </button>
              );
            })}
            <button
              onClick={function () {
                setChanguiAbierto(true);
              }}
              style={estiloBotonChanguiBot}
            >
              <span style={estiloFichaBot}><Icono e="🐒" size={58} /></span>
              ChanguiBot
            </button>
          </div>
        </div>
    );
    if (tabActiva === "restaurantes") {
      return (
        <div style={{ paddingBottom: "40px" }}>
          <Banner />
          <Monedero session={props.session} theme={props.theme} />
          {bloqueRestaurantes}

          {/* ── SECCIONES RESTAURANTES ── */}
          <div id="seccion-restaurantes" style={{ marginTop: "4px" }}>
            {SECCIONES_REST.map(function (sec) {
              const lista = porCats(sec.cats, (sec as any).names);
              const selected = restSectionTarget === ((sec as any).customId ?? tituloAId(sec.titulo));
              if (!loading && lista.length === 0 && !selected) return null;
              return (
                <SeccionH
                  key={sec.titulo}
                  titulo={sec.titulo}
                  emoji={sec.emoji}
                  merchants={lista}
                  loading={loading}
                  onSelect={setSelectedMerchant}
                  customId={(sec as any).customId}
                  forceVisible={selected}
                />
              );
            })}
          </div>
        </div>
      );
    }

    if (tabActiva === "mandaditos") {
      return (
        <div style={{ paddingBottom: "40px" }}>
          {/* Banner mandaditos */}
          <div style={{ marginBottom: "16px" }}>
            <Portada etiqueta="Servicio Express" titulo="Mandaditos" texto="Pedidos a domicilio de tus tiendas favoritas" />
          </div>

          {/* Cómo funciona */}
          <div
            style={{
              margin: "0 16px 16px",
              padding: "16px 18px",
              borderRadius: "24px",
              background: isDark
                ? "rgba(255,255,255,0.04)"
                : "#FFF6E1",
            }}
          >
            <p
              style={{
                fontSize: "14px",
                color: "var(--text-secondary)",
                lineHeight: 1.5,
                margin: 0,
              }}
            >
              <Icono e="✍" size={14} style={{ color: "var(--color-green)", marginRight: "6px", verticalAlign: "-2px" }} /><strong style={{ color: "var(--text-primary)" }}>
                Cómo funciona:
              </strong>{" "}
              Toca el negocio, escribe tu pedido y se guarda en el carrito.
              Puedes pedir de varios negocios a la vez. Por el momento estos negocios aún no tienen su menú en la app: escríbenos qué necesitas y nosotros hacemos tus compras por ti.
            </p>
          </div>

          {bloqueMandaditos}

          {/* Acordeón de secciones */}
          {SECCIONES_PEDIDOS_ESCRITOS.map(function (sec) {
            const lista = porKeys(sec.keys);
            if (!loading && lista.length === 0 && seccionAbierta !== sec.titulo) return null;
            const abierta = seccionAbierta === sec.titulo;
            return (
              <div
                key={sec.titulo}
                id={tituloAId(sec.titulo)}
                style={{ marginBottom: "10px", padding: "0 16px" }}
              >
                <button
                  className="ce-card-press"
                  onClick={function () {
                    setSeccionAbierta(abierta ? null : sec.titulo);
                  }}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "14px 16px 14px 14px",
                    borderRadius: "24px",
                    background: "var(--bg-card)",
                    border: "1px solid var(--border-subtle)",
                    boxShadow: "var(--shadow-soft)",
                    cursor: "pointer",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                    }}
                  >
                    <span aria-hidden="true" style={{ width: "44px", height: "44px", borderRadius: "50%", flexShrink: 0, display: "grid", placeItems: "center", background: "var(--color-green-dim)" }}><Icono e={sec.emoji} size={23} style={{ color: isDark ? "#4dff88" : "#15803D" }} /></span>
                    <span
                      style={{
                        fontSize: "16px",
                        fontWeight: 800,
                        textAlign: "left",
                        color: "var(--text-primary)",
                      }}
                    >
                      {sec.titulo}
                    </span>
                    <span
                      style={{ fontSize: "11px", color: "var(--text-muted)" }}
                    >
                      ({lista.length})
                    </span>
                  </div>
                  {abierta ? (
                    <ChevronUp
                      style={{
                        width: "16px",
                        height: "16px",
                        color: "var(--text-muted)",
                      }}
                    />
                  ) : (
                    <ChevronDown
                      style={{
                        width: "16px",
                        height: "16px",
                        color: "var(--text-muted)",
                      }}
                    />
                  )}
                </button>
                {abierta && (
                  <div
                    className="ce-cascada ce-de-lado"
                    style={{
                      paddingTop: "12px",
                      overflowX: "auto",
                      display: "flex",
                      gap: "12px",
                      scrollbarWidth: "none",
                      paddingBottom: "14px",
                    }}
                  >
                    {lista.length === 0 && !loading && <p style={{ padding: "12px", fontSize: "13px", color: "var(--text-secondary)" }}>Todavía no hay negocios disponibles en esta categoría.</p>}
                    {lista.map(function (m) {
                      return (
                        <TarjetaNegocio
                          key={m.id}
                          merchant={m}
                          onClick={function () {
                            abrirMandadito(m);
                          }}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {/* ChanguiBot */}
          <div style={{ padding: "16px 16px 8px" }}>
            <button
              onClick={function () {
                setChanguiAbierto(true);
              }}
              style={{
                width: "100%",
                padding: "14px 16px",
                borderRadius: "16px",
                background: isDark
                  ? "rgba(250,204,21,0.1)"
                  : "rgba(250,204,21,0.12)",
                border: "2px solid rgba(250,204,21,0.35)",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "12px",
              }}
            >
              <Icono e="🐒" size={48} />
              <div style={{ textAlign: "left", flex: 1 }}>
                <p
                  style={{
                    fontSize: "17px",
                    fontWeight: 850,
                    color: "var(--text-primary)",
                    margin: "0 0 1px 0",
                  }}
                >
                  ChanguiBot IA
                </p>
                <p
                  style={{
                    fontSize: "11px",
                    color: "var(--text-muted)",
                    margin: 0,
                  }}
                >
                  ¿Qué necesitas hoy?
                </p>
              </div>
              <ChevronRight
                style={{
                  width: "16px",
                  height: "16px",
                  color: "var(--text-muted)",
                }}
              />
            </button>
          </div>
        </div>
      );
    }

    if (tabActiva === "tiendita") {
      const lista = merchants.filter(function (m) {
        return ["tiendita", "changui super", "changui súper", "changuito super", "changuito súper"].includes(m.category?.toLowerCase().trim());
      });
      return (
        <SuperCatalog
          merchants={lista}
          cart={props.carritoGlobal}
          search={search}
          onUpdateCart={props.onUpdateCarritoGlobal}
          loadingMerchants={loading}
          stickyTop={dashboardHeaderHeight}
          wallet={<Monedero session={props.session} theme={props.theme} />}
        />
      );
    }
    return null;
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "var(--bg-base)",
        color: "var(--text-primary)",
        fontFamily: "system-ui,sans-serif",
        maxWidth: "480px",
        margin: "0 auto",
      }}
    >
      {/* Header */}
      <div
        data-dashboard-header
        ref={dashboardHeaderRef}
        style={{
          position: "sticky",
          top: 0,
          zIndex: 50,
          background: "var(--ce-hondo)",
          color: "var(--ce-crema)",
          padding: "calc(14px + env(safe-area-inset-top, 0px)) 16px 12px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "12px",
            gap: "10px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              flex: 1,
              minWidth: 0,
            }}
          >
            <button
              ref={menuTriggerRef}
              onClick={function () {
                setMenuAbierto(true);
              }}
              aria-label="Abrir menú"
              aria-haspopup="dialog"
              aria-expanded={menuAbierto}
              aria-controls="authenticated-navigation-menu"
              style={{
                flexShrink: 0,
                width: "44px",
                height: "44px",
                borderRadius: "50%",
                background: "rgba(255,255,255,0.14)",
                border: "none",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                color: "var(--ce-crema)",
              }}
            >
              <Menu style={{ width: "22px", height: "22px" }} />
            </button>
            <div style={{ minWidth: 0, overflow: "hidden" }}>
              <p
                style={{
                  fontSize: "13px",
                  color: "var(--ce-crema)",
                  fontWeight: 650,
                  margin: "0 0 1px 0",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                ¡Hola, {username}! 👋
              </p>
              <h1
                className="ce-display"
                style={{
                  fontSize: "25px",
                  color: "var(--ce-crema)",
                  margin: 0,
                }}
              >
                ¿Qué se te antoja?
              </h1>
            </div>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              flexShrink: 0,
            }}
          >
            {totalItems > 0 && (
              <button
                onClick={function () {
                  setModalCheckout(true);
                }}
                style={{
                  position: "relative",
                  background: "var(--color-yellow)",
                  border: "none",
                  borderRadius: "12px",
                  width: "40px",
                  height: "40px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  boxShadow: "0 4px 12px rgba(250,204,21,0.35)",
                }}
              >
                <ShoppingBag
                  style={{ width: "18px", height: "18px", color: "#020617" }}
                />
                <span
                  style={{
                    position: "absolute",
                    top: "-4px",
                    right: "-4px",
                    background: "#ef4444",
                    color: "white",
                    fontSize: "10px",
                    fontWeight: 900,
                    borderRadius: "50%",
                    width: "18px",
                    height: "18px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {totalItems}
                </span>
              </button>
            )}
            <ThemeToggle theme={props.theme} onToggle={props.onThemeToggle} />
          </div>
        </div>
        <div style={{ position: "relative", marginBottom: "12px" }}>
          <Search
            style={{
              position: "absolute",
              left: "15px",
              top: "50%",
              transform: "translateY(-50%)",
              width: "18px",
              height: "18px",
              color: "var(--text-muted)",
              pointerEvents: "none",
            }}
          />
          <input
            type="text"
            className="ce-buscador"
            placeholder={tabActiva === "tiendita" ? "Buscar productos de Changui Súper..." : "Buscar negocios o categorías..."}
            value={search}
            onChange={function (e) {
              setSearch(e.target.value);
            }}
            style={{
              width: "100%",
              boxSizing: "border-box",
              background: "var(--bg-card)",
              border: "none",
              borderRadius: "18px",
              padding: search !== "" ? "14px 82px 14px 42px" : "14px 52px 14px 42px",
              color: "var(--text-primary)",
              fontSize: "16px",
              outline: "none",
            }}
          />
          {search !== "" && (
            <button
              onClick={function () {
                setSearch("");
              }}
              style={{
                position: "absolute",
                right: "54px",
                top: "50%",
                transform: "translateY(-50%)",
                background: "none",
                border: "none",
                cursor: "pointer",
                color: "var(--text-muted)",
                lineHeight: 0,
              }}
            >
              <X style={{ width: "14px", height: "14px" }} />
            </button>
          )}
          {/* ChanguiBot trigger — embedded in search bar right edge */}
          {props.onAddToCart && (
            <button
              onClick={function () {
                setChanguiAbierto(true);
              }}
              title="ChanguiBot IA"
              aria-label="ChanguiBot IA"
              className="ce-boton-bot"
              style={{
                position: "absolute",
                right: "8px",
                top: "50%",
                transform: "translateY(-50%)",
                width: "38px",
                height: "38px",
                borderRadius: "50%",
                border: "none",
                cursor: "pointer",
                background: "linear-gradient(135deg,#facc15,#f59e0b)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "16px",
                color: "#3b2a06",
                boxShadow: "0 3px 10px rgba(250,204,21,0.45)",
                lineHeight: 1,
              }}
            >
              <Icono e="🐒" size={36} />
            </button>
          )}
        </div>
        <div
          style={{
            display: "flex",
            background: isDark ? "rgba(0,0,0,0.45)" : "#FFF6E1",
            borderRadius: "20px",
            padding: "4px",
            gap: "2px",
          }}
        >
          <button
            style={tabStyle("tiendita")}
            onClick={function () {
              cambiarPestana("tiendita");
            }}
          >
            <Icono e="🛒" size={16} />
            <span>Changui Súper</span>
          </button>
          <button
            style={tabStyle("restaurantes")}
            onClick={function () {
              cambiarPestana("restaurantes");
            }}
          >
            <Icono e="🍽️" size={16} />
            <span>Restaurantes</span>
          </button>
          <button
            style={tabStyle("mandaditos")}
            onClick={function () {
              cambiarPestana("mandaditos");
            }}
          >
            <Icono e="🛵" size={16} />
            <span>Mandaditos</span>
          </button>
        </div>
      </div>

      {/* Hamburger Drawer */}
      {menuAbierto && (
        <div
          style={{ position: "fixed", inset: 0, zIndex: 200, display: "flex" }}
          onClick={function () {
            setMenuAbierto(false);
          }}
        >
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: "rgba(0,0,0,0.6)",
              backdropFilter: "blur(2px)",
            }}
          />
          <div
            id="authenticated-navigation-menu"
            ref={menuPanelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Menú de navegación"
            className="fade-in"
            style={{
              position: "relative",
              width: "280px",
              maxWidth: "82%",
              height: "100%",
              background: "var(--bg-card)",
              borderRight: "1px solid var(--border-subtle)",
              zIndex: 201,
              display: "flex",
              flexDirection: "column",
              boxShadow: "8px 0 32px rgba(0,0,0,0.35)",
            }}
            onClick={function (e) {
              e.stopPropagation();
            }}
          >
            <div
              style={{
                padding: "20px 18px 16px",
                borderBottom: "1px solid var(--border-subtle)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div style={{ minWidth: 0 }}>
                <p
                  style={{
                    fontSize: "10px",
                    color: "var(--text-muted)",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.1em",
                    margin: "0 0 2px 0",
                  }}
                >
                  Sesión
                </p>
                <p
                  style={{
                    fontSize: "13px",
                    fontWeight: 800,
                    color: "var(--text-primary)",
                    margin: 0,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {props.session.user.email}
                </p>
              </div>
              <button
                onClick={function () {
                  setMenuAbierto(false);
                  menuTriggerRef.current?.focus();
                }}
                aria-label="Cerrar menú"
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: "var(--text-muted)",
                  padding: "4px",
                  lineHeight: 0,
                }}
              >
                <X style={{ width: "18px", height: "18px" }} />
              </button>
            </div>

            <div style={{ flex: 1, overflowY: "auto", padding: "10px 10px" }}>

              {/* - 1 - ChangoMonedero (SIEMPRE PRIMERO) - */}
              <button
                onClick={function () { setMenuAbierto(false); props.onIrMonedero?.(); }}
                style={{ width: "100%", display: "flex", alignItems: "center", gap: "12px", padding: "14px 12px", borderRadius: "14px", backgroundColor: "rgba(250,204,21,0.1)", border: "1.5px solid rgba(250,204,21,0.45)", cursor: "pointer", color: "var(--text-primary)", fontSize: "14px", fontWeight: "900", textAlign: "left", marginBottom: "4px" }}
              >
                <Wallet style={{ width: "20px", height: "20px", color: "#facc15", flexShrink: 0 }} />
                <div>
                  <span style={{ display: "block", fontSize: "14px", fontWeight: "900" }}> ChanguiMonedero</span>
                  <span style={{ display: "block", fontSize: "10px", color: "#f59e0b", fontWeight: "700" }}>Saldo · ChanguiMonedas · Beneficios</span>
                </div>
              </button>

               {/* ─ 2 · Changui Súper / Restaurantes / Mandaditos ─ */}
              <button
                onClick={function () { setTabActiva("tiendita"); setSearch(""); setMenuAbierto(false); }}
                style={{ width:"100%", display:"flex", alignItems:"center", gap:"12px", padding:"12px", borderRadius:"12px", background:"transparent", border:"none", cursor:"pointer", color:"var(--text-primary)", fontSize:"14px", fontWeight:700, textAlign:"left" }}
              >
                <ShoppingCart style={{ width:"18px", height:"18px", color:"var(--color-yellow)", flexShrink:0 }} />
                <span>Changui Súper</span>
              </button>
              <button
                onClick={function () { setTabActiva("restaurantes"); setSearch(""); setMenuAbierto(false); }}
                style={{ width:"100%", display:"flex", alignItems:"center", gap:"12px", padding:"12px", borderRadius:"12px", background:"transparent", border:"none", cursor:"pointer", color:"var(--text-primary)", fontSize:"14px", fontWeight:700, textAlign:"left" }}
              >
                <Store style={{ width:"18px", height:"18px", color:"var(--color-yellow)", flexShrink:0 }} />
                <span>Restaurantes</span>
              </button>
              <button
                onClick={function () { setTabActiva("mandaditos"); setSearch(""); setMenuAbierto(false); }}
                style={{ width:"100%", display:"flex", alignItems:"center", gap:"12px", padding:"12px", borderRadius:"12px", background:"transparent", border:"none", cursor:"pointer", color:"var(--text-primary)", fontSize:"14px", fontWeight:700, textAlign:"left" }}
              >
                <Bike style={{ width:"18px", height:"18px", color:"var(--color-yellow)", flexShrink:0 }} />
                <span>Mandaditos</span>
              </button>

              <div style={{ height:"1px", background:"var(--border-subtle)", margin:"10px 8px" }} />

              {/* ─ 3 · Bazar / Directorio / Shopping ─ */}
              <button onClick={function(){ setMenuAbierto(false); props.onIrBazar && props.onIrBazar(); }}
                style={{ width:"100%", display:"flex", alignItems:"center", gap:"12px", padding:"12px", borderRadius:"12px", background:"transparent", border:"none", cursor:"pointer", color:"var(--text-primary)", fontSize:"14px", fontWeight:700, textAlign:"left" }}>
                <Sparkles style={{ width:"18px", height:"18px", color:"var(--color-yellow)", flexShrink:0 }} />
                <span>Bazar Vecinal</span>
              </button>
              <button onClick={function(){ setMenuAbierto(false); props.onIrServicios && props.onIrServicios(); }}
                style={{ width:"100%", display:"flex", alignItems:"center", gap:"12px", padding:"12px", borderRadius:"12px", background:"transparent", border:"none", cursor:"pointer", color:"var(--text-primary)", fontSize:"14px", fontWeight:700, textAlign:"left" }}>
                <Smartphone style={{ width:"18px", height:"18px", color:"var(--color-yellow)", flexShrink:0 }} />
                <span>Directorio Telefónico</span>
              </button>
              <button onClick={function(){ setMenuAbierto(false); props.onIrShopping && props.onIrShopping(); }}
                style={{ width:"100%", display:"flex", alignItems:"center", gap:"12px", padding:"12px", borderRadius:"12px", background:"transparent", border:"none", cursor:"pointer", color:"var(--text-primary)", fontSize:"14px", fontWeight:700, textAlign:"left" }}>
                <ShoppingBasket style={{ width:"18px", height:"18px", color:"var(--color-yellow)", flexShrink:0 }} />
                <span>ChanguiShopping</span>
              </button>

              <div style={{ height:"1px", background:"var(--border-subtle)", margin:"10px 8px" }} />

              {/* ─ 4 · Bienes Raíces / Venta de Autos ─ */}
              <button onClick={function(){ setMenuAbierto(false); props.onIrBienes && props.onIrBienes(); }}
                style={{ width:"100%", display:"flex", alignItems:"center", gap:"12px", padding:"12px", borderRadius:"12px", background:"transparent", border:"none", cursor:"pointer", color:"var(--text-primary)", fontSize:"14px", fontWeight:700, textAlign:"left" }}>
                <Building2 style={{ width:"18px", height:"18px", color:"var(--color-yellow)", flexShrink:0 }} />
                <span>Bienes Raíces</span>
              </button>
              <button onClick={function(){ setMenuAbierto(false); props.onIrAutos && props.onIrAutos(); }}
                style={{ width:"100%", display:"flex", alignItems:"center", gap:"12px", padding:"12px", borderRadius:"12px", background:"transparent", border:"none", cursor:"pointer", color:"var(--text-primary)", fontSize:"14px", fontWeight:700, textAlign:"left" }}>
                <Car style={{ width:"18px", height:"18px", color:"var(--color-yellow)", flexShrink:0 }} />
                <span>Venta de Autos</span>
              </button>

              <div style={{ height:"1px", background:"var(--border-subtle)", margin:"10px 8px" }} />

              {/* ─ 5 · Paneles condicionales (rol) ─ */}
              {puedeNegocio && (
                <button onClick={function(){ setMenuAbierto(false); props.onIrNegocio && props.onIrNegocio(); }}
                  style={{ width:"100%", display:"flex", alignItems:"center", gap:"12px", padding:"12px", borderRadius:"12px", background:"transparent", border:"none", cursor:"pointer", color:"var(--text-primary)", fontSize:"14px", fontWeight:700, textAlign:"left" }}>
                  <Store style={{ width:"18px", height:"18px", color:"var(--color-yellow)", flexShrink:0 }} />
                  <span>Panel de Negocios</span>
                </button>
              )}

              {puedeRepartidor && (
                <button onClick={function(){ setMenuAbierto(false); props.onIrRepas && props.onIrRepas(); }}
                  style={{ width:"100%", display:"flex", alignItems:"center", gap:"12px", padding:"12px", borderRadius:"12px", background:"rgba(34,197,94,0.12)", border:"1px solid rgba(34,197,94,0.3)", cursor:"pointer", color:"var(--color-green)", fontSize:"14px", fontWeight:900, textAlign:"left" }}>
                  <Icono e="🛵" size={20} />
                  <span>Panel Repartidor</span>
                </button>
              )}

              {esAdmin && (
                <button onClick={function(){ setMenuAbierto(false); props.onIrAdmin && props.onIrAdmin(); }}
                  style={{ width:"100%", display:"flex", alignItems:"center", gap:"12px", padding:"12px", borderRadius:"12px", background:"rgba(250,204,21,0.12)", border:"1px solid rgba(250,204,21,0.3)", cursor:"pointer", color:"var(--color-yellow)", fontSize:"14px", fontWeight:900, textAlign:"left" }}>
                  <Shield style={{ width:"18px", height:"18px", flexShrink:0 }} />
                  <span>God Mode</span>
                </button>
              )}

              <div style={{ height:"1px", background:"var(--border-subtle)", margin:"10px 8px" }} />
              <button
                type="button"
                onClick={alternarDispositivos}
                aria-expanded={deviceSessionsOpen}
                aria-controls="device-sessions-panel"
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  padding: "12px",
                  borderRadius: "12px",
                  background: deviceSessionsOpen ? "rgba(250,204,21,0.1)" : "transparent",
                  border: "1px solid var(--border-subtle)",
                  cursor: "pointer",
                  color: "var(--text-primary)",
                  fontSize: "13px",
                  fontWeight: 800,
                  textAlign: "left",
                }}
              >
                <Smartphone style={{ width:"18px", height:"18px", color:"var(--color-yellow)", flexShrink:0 }} />
                <span style={{ flex: 1 }}>Dispositivos conectados</span>
                {deviceSessionsOpen ? (
                  <ChevronUp style={{ width: "16px", height: "16px" }} />
                ) : (
                  <ChevronDown style={{ width: "16px", height: "16px" }} />
                )}
              </button>

              {deviceSessionsOpen && (
                <section
                  id="device-sessions-panel"
                  aria-label="Dispositivos con sesión iniciada"
                  style={{ padding: "10px 2px 2px" }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginBottom: "8px" }}>
                    <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: "11px", lineHeight: 1.4 }}>
                      Revisá la actividad y cerrá sesiones que no reconozcas.
                    </p>
                    <button
                      type="button"
                      onClick={function () { void cargarDispositivos(); }}
                      disabled={loadingDeviceSessions}
                      aria-label={
                        deviceSessionsError
                          ? "Reintentar carga de dispositivos"
                          : "Actualizar dispositivos"
                      }
                      style={{ background: "transparent", border: "none", color: "var(--color-yellow)", cursor: loadingDeviceSessions ? "wait" : "pointer", padding: "5px", lineHeight: 0, flexShrink: 0 }}
                    >
                      <RefreshCw style={{ width: "15px", height: "15px", animation: loadingDeviceSessions ? "spin 1s linear infinite" : undefined }} />
                    </button>
                  </div>
                  {deviceSessionsError && (
                    <p role="alert" style={{ color: "#ef4444", fontSize: "11px", lineHeight: 1.4, margin: "0 0 8px" }}>
                      {deviceSessionsError}
                    </p>
                  )}
                  {deviceSessionsNotice && (
                    <p role="status" aria-live="polite" style={{ color: "var(--color-green)", fontSize: "11px", lineHeight: 1.4, margin: "0 0 8px" }}>
                      {deviceSessionsNotice}
                    </p>
                  )}
                  {loadingDeviceSessions && deviceSessions.length === 0 ? (
                    <p role="status" aria-live="polite" style={{ color: "var(--text-muted)", fontSize: "12px", padding: "8px 4px" }}>
                      Cargando dispositivos...
                    </p>
                  ) : deviceSessions.length === 0 ? (
                    deviceSessionsError ? null : (
                      <p style={{ color: "var(--text-muted)", fontSize: "12px", lineHeight: 1.4, padding: "4px" }}>
                        No encontramos otras sesiones activas.
                      </p>
                    )
                  ) : (
                    <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "8px" }}>
                      {deviceSessions.map(function (device) {
                        const revoking = revokingDeviceSession === device.session_id;
                        return (
                          <li
                            key={device.session_id}
                            style={{ padding: "10px", borderRadius: "10px", border: "1px solid var(--border-subtle)", background: "var(--bg-card)" }}
                          >
                            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "6px" }}>
                              <div style={{ minWidth: 0 }}>
                                <p style={{ margin: "0 0 4px", color: "var(--text-primary)", fontSize: "12px", fontWeight: 800, overflowWrap: "anywhere" }}>
                                  {device.label || deviceDescription(device.user_agent)}
                                </p>
                                {device.label && (
                                  <p style={{ margin: "0 0 4px", color: "var(--text-secondary)", fontSize: "10px", overflowWrap: "anywhere" }}>
                                    {deviceDescription(device.user_agent)}
                                  </p>
                                )}
                                <p style={{ margin: 0, color: "var(--text-muted)", fontSize: "10px", lineHeight: 1.4 }}>
                                  {deviceActivityDate(device.updated_at ?? device.created_at)}
                                </p>
                              </div>
                              {device.is_current ? (
                                <span style={{ flexShrink: 0, borderRadius: "20px", padding: "3px 7px", background: "rgba(34,197,94,0.12)", color: "var(--color-green)", fontSize: "9px", fontWeight: 800 }}>
                                  Este dispositivo
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={function () { void revocarDispositivo(device); }}
                                  disabled={Boolean(revokingDeviceSession)}
                                  style={{ flexShrink: 0, borderRadius: "7px", padding: "5px 7px", border: "1px solid rgba(239,68,68,0.4)", background: "rgba(239,68,68,0.1)", color: "#ef4444", fontSize: "10px", fontWeight: 800, cursor: revokingDeviceSession ? "wait" : "pointer", opacity: revokingDeviceSession && !revoking ? 0.55 : 1 }}
                                >
                                  {revoking ? "Cerrando..." : "Cerrar sesión"}
                                </button>
                              )}
                            </div>
                            <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "9px" }}>
                              <input
                                type="text"
                                aria-label={`Nombre privado para ${deviceDescription(device.user_agent)}`}
                                placeholder="Agregar un nombre (opcional)"
                                maxLength={40}
                                value={deviceLabelDrafts[device.session_id] ?? device.label ?? ""}
                                onChange={function (event) {
                                  const value = event.currentTarget.value;
                                  setDeviceLabelDrafts(function (drafts) {
                                    return { ...drafts, [device.session_id]: value };
                                  });
                                }}
                                style={{ minWidth: 0, flex: 1, padding: "7px 8px", borderRadius: "7px", border: "1px solid var(--border-subtle)", background: "var(--bg-primary)", color: "var(--text-primary)", fontSize: "11px" }}
                              />
                              <button
                                type="button"
                                onClick={function () { void guardarNombreDispositivo(device); }}
                                disabled={Boolean(savingDeviceLabel) || Boolean(revokingDeviceSession)}
                                style={{ flexShrink: 0, borderRadius: "7px", padding: "7px 8px", border: "1px solid var(--border-subtle)", background: "var(--bg-card)", color: "var(--color-yellow)", fontSize: "10px", fontWeight: 800, cursor: savingDeviceLabel ? "wait" : "pointer", opacity: savingDeviceLabel && savingDeviceLabel !== device.session_id ? 0.55 : 1 }}
                              >
                                {savingDeviceLabel === device.session_id ? "Guardando..." : device.label ? "Guardar" : "Nombrar"}
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              )}
            </div>

            <div
              style={{
                padding: "12px 14px 18px",
                borderTop: "1px solid var(--border-subtle)",
              }}
            >
              {signOutError && (
                <div
                  role="alert"
                  style={{
                    marginBottom: "10px",
                    padding: "10px 12px",
                    borderRadius: "10px",
                    background: "rgba(239,68,68,0.12)",
                    border: "1px solid rgba(239,68,68,0.4)",
                    color: "#ef4444",
                    fontSize: "12px",
                    lineHeight: 1.4,
                  }}
                >
                  {signOutError}
                </div>
              )}
              <button
                onClick={cerrarSesion}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  padding: "13px 12px",
                  borderRadius: "12px",
                  background: "rgba(239,68,68,0.12)",
                  border: "1px solid rgba(239,68,68,0.4)",
                  cursor: "pointer",
                  color: "#ef4444",
                  fontSize: "13px",
                  fontWeight: 900,
                  textTransform: "uppercase",
                  letterSpacing: "0.08em",
                }}
              >
                <LogOut style={{ width: "15px", height: "15px" }} />
                Cerrar sesión
              </button>
              <button
                onClick={cerrarSesionEnTodosLosDispositivos}
                disabled={signingOutEverywhere}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  marginTop: "8px",
                  padding: "11px 12px",
                  borderRadius: "12px",
                  background: "transparent",
                  border: "1px solid var(--border-subtle)",
                  cursor: signingOutEverywhere ? "wait" : "pointer",
                  color: "var(--text-secondary)",
                  fontSize: "12px",
                  fontWeight: 800,
                  opacity: signingOutEverywhere ? 0.65 : 1,
                }}
              >
                <Shield style={{ width: "15px", height: "15px" }} />
                {signingOutEverywhere
                  ? "Cerrando todas las sesiones..."
                  : "Cerrar sesión en todos los dispositivos"}
              </button>
            </div>
          </div>
        </div>
      )}

      <div style={{ marginTop: "-1px", paddingBottom: "90px" }}>
        <div key={tabActiva} className="ce-pantalla">{renderContenido()}</div>
      </div>

      {salsaBusqueda && (
        <SalsaPicker
          productName={salsaBusqueda.name}
          cantidad={salsasPorUnidad(salsaBusqueda.id)}
          onClose={function () { setSalsaBusqueda(null); }}
          onConfirm={function (salsas) {
            const producto = salsaBusqueda;
            setSalsaBusqueda(null);
            agregarProductoBusqueda(producto, salsas);
          }}
        />
      )}

      {/* FAB carrito flotante */}
      {totalItems > 0 && !modalCheckout && (
        <button
          data-carrito
          aria-label={"Ver carrito, " + totalItems + (totalItems === 1 ? " producto" : " productos")}
          className="ce-brota"
          onClick={function () {
            setModalCheckout(true);
          }}
          style={{
            position: "fixed",
            bottom: "90px",
            right: "20px",
            width: "60px",
            height: "60px",
            borderRadius: "50%",
            background: "var(--color-yellow)",
            border: "none",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 8px 32px rgba(250,204,21,0.5)",
            zIndex: 999,
          }}
        >
          <ShoppingBag
            style={{ width: "24px", height: "24px", color: "#020617" }}
          />
          <span
            key={totalItems}
            className="ce-brota"
            style={{
              position: "absolute",
              top: "-4px",
              right: "-4px",
              minWidth: "22px",
              height: "22px",
              padding: "0 6px",
              borderRadius: "11px",
              background: "#ef4444",
              color: "white",
              fontSize: "11px",
              fontWeight: 900,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              border: "2px solid var(--bg-base)",
            }}
          >
            {totalItems}
          </span>
        </button>
      )}

      {modalMandadito && (
        <ModalMandadito
          merchant={modalMandadito}
          texto={textoMandadito}
          onClose={function () {
            const activeDraft = readFormDraft<ActiveWrittenOrderDraft>(
              props.session.user.id,
              WRITTEN_ORDER_ACTIVE_DRAFT_ID,
            );
            if (activeDraft?.merchantId === modalMandadito.id) {
              clearFormDraft(
                props.session.user.id,
                WRITTEN_ORDER_ACTIVE_DRAFT_ID,
              );
            }
            setModalMandadito(null);
          }}
          onTextoChange={cambiarTextoMandadito}
          onAgregar={function (texto) {
            if (agregarMandadito(modalMandadito, texto)) {
              clearFormDraft(
                props.session.user.id,
                writtenOrderDraftId(modalMandadito.id),
              );
              const activeDraft = readFormDraft<ActiveWrittenOrderDraft>(
                props.session.user.id,
                WRITTEN_ORDER_ACTIVE_DRAFT_ID,
              );
              if (activeDraft?.merchantId === modalMandadito.id) {
                clearFormDraft(
                  props.session.user.id,
                  WRITTEN_ORDER_ACTIVE_DRAFT_ID,
                );
              }
              setTextoMandadito("");
              setModalMandadito(null);
            }
          }}
        />
      )}

      {modalCheckout && (
        <ModalCheckout
          carrito={props.carritoGlobal}
          clienteId={props.session.user.id}
          clienteEmail={props.session.user.email ?? ""}
          clienteNombre={props.session.user.nombre}
          onClose={function () {
            setModalCheckout(false);
          }}
          onPedidoOk={function () {
            props.onUpdateCarritoGlobal([]);
            setModalCheckout(false);
            setPedidoListo(true);
          }}
          onRemoveItem={function (id) {
            props.onUpdateCarritoGlobal(
              props.carritoGlobal.filter(function (i) {
                return i.id !== id;
              }),
            );
          }}
          onUpdateCantidad={function (id, delta) {
            props.onUpdateCarritoGlobal(
              props.carritoGlobal.map(function (i) {
                if (i.id !== id) return i;
                const cantidad = Math.max(1, i.cantidad + delta);
                // Las salsas se eligen por unidad: subir solo se hace desde el selector.
                if (salsasPorUnidad(i.id) > 0) {
                  return delta < 0 ? { ...i, cantidad, salsas: recortarSalsas(i, cantidad) } : i;
                }
                return { ...i, cantidad };
              }),
            );
          }}
          onAgregarSalsa={function (id, salsa) {
            props.onUpdateCarritoGlobal(
              props.carritoGlobal.map(function (i) {
                return i.id === id && salsasFaltantes(i) > 0 ? { ...i, salsas: [...(i.salsas ?? []), salsa] } : i;
              }),
            );
          }}
        />
      )}

      {pedidoListo && <PedidoConfirmado onCerrar={function () { setPedidoListo(false); }} />}

      {/* Bottom Navigation Bar */}
      <div
        style={{
          position: "fixed",
          bottom: 0,
          left: "50%",
          transform: "translateX(-50%)",
          width: "100%",
          maxWidth: "480px",
          zIndex: 90,
          background: "var(--bg-nav)",
          backdropFilter: "blur(20px)",
          borderTop: "1px solid var(--border-subtle)",
          padding: "8px 8px calc(8px + env(safe-area-inset-bottom, 0px))",
          display: "flex",
          justifyContent: "space-around",
        }}
      >
        {(
          [
            {
              key: "tiendita",
              label: "Súper",
              emoji: "🛒",
              onClick: function () {
                cambiarPestana("tiendita");
              },
            },
            {
              key: "restaurantes",
              label: "Restaurantes",
              emoji: "🍽️",
              onClick: function () {
                cambiarPestana("restaurantes");
              },
            },
            {
              key: "mandaditos",
              label: "Mandaditos",
              emoji: "🛵",
              onClick: function () {
                cambiarPestana("mandaditos");
              },
            },
            {
              key: "shopping",
              label: "Shopping",
              emoji: "🛍️",
              onClick: function () {
                props.onIrShopping && props.onIrShopping();
              },
            },
            {
              key: "bazar",
              label: "Bazar",
              emoji: "🏘",
              onClick: function () {
                props.onIrBazar && props.onIrBazar();
              },
            },
            {
              key: "servicios",
              label: "Directorio",
              emoji: "📞",
              onClick: function () {
                props.onIrServicios && props.onIrServicios();
              },
            },
          ] as const
        ).map(function (it) {
          const activo =
            (it.key === "restaurantes" && tabActiva === "restaurantes") ||
            (it.key === "mandaditos" && tabActiva === "mandaditos") ||
            (it.key === "tiendita" && tabActiva === "tiendita");
          return (
            <button
              key={it.key}
              onClick={it.onClick}
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "2px",
                padding: "6px 2px",
                background: "transparent",
                border: "none",
                cursor: "pointer",
                color: activo ? "var(--color-green)" : "var(--text-muted)",
              }}
            >
              <Icono e={it.key === "servicios" ? "📇" : it.emoji} size={22} />
              <span
                style={{
                  fontSize: "10.5px",
                  fontWeight: 750,
                  letterSpacing: "-0.01em",
                }}
              >
                {it.label}
              </span>
            </button>
          );
        })}
      </div>

      <style>{`::-webkit-scrollbar{display:none;}*{-webkit-tap-highlight-color:transparent;box-sizing:border-box;}button{font-family:inherit;}`}</style>

      {/* ChanguiBot IA */}
      {props.onAddToCart && (
        <ChanguitoAI
          session={props.session}
          theme={props.theme}
          carritoGlobal={props.carritoGlobal}
          onAddToCart={props.onAddToCart}
          onRemoveFromCart={function (id) {
            props.onUpdateCarritoGlobal(
              props.carritoGlobal.filter(function (i) {
                return i.id !== id;
              }),
            );
          }}
          abierto={changuiAbierto}
          onCerrar={function () {
            setChanguiAbierto(false);
          }}
        />
      )}

      {/* Modal límite 4 negocios */}
      {modalLimite && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.72)",
            zIndex: 600,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px",
          }}
          onClick={function () {
            setModalLimite(false);
          }}
        >
          <div
            style={{
              background: "var(--bg-card)",
              borderRadius: "24px",
              padding: "28px 24px",
              maxWidth: "340px",
              width: "100%",
              textAlign: "center",
              boxShadow: "0 24px 64px rgba(0,0,0,0.5)",
            }}
            onClick={function (e) {
              e.stopPropagation();
            }}
          >
            <div style={{ marginBottom: "12px", color: "var(--color-green)", display: "flex", justifyContent: "center" }}><Icono e="🛒" size={48} strokeWidth={1.8} /></div>
            <h2
              style={{
                fontSize: "17px",
                fontWeight: 900,
                color: "var(--text-primary)",
                margin: "0 0 10px 0",
                lineHeight: 1.25,
              }}
            >
              Límite alcanzado
            </h2>
            <p
              style={{
                fontSize: "13px",
                color: "var(--text-muted)",
                margin: "0 0 20px 0",
                lineHeight: 1.55,
              }}
            >
              Máximo{" "}
              <strong style={{ color: "var(--text-primary)" }}>
                4 negocios
              </strong>{" "}
              por pedido para garantizar la frescura y velocidad de tus
              repartidores.
            </p>
            <button
              onClick={function () {
                setModalLimite(false);
              }}
              style={{
                width: "100%",
                background: "var(--color-yellow)",
                color: "#020617",
                fontWeight: 900,
                fontSize: "14px",
                padding: "14px",
                borderRadius: "14px",
                border: "none",
                cursor: "pointer",
              }}
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

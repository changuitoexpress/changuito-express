/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import PortadaNegocio from "./components/PortadaNegocio";
import React, { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  Star,
  Clock,
  Plus,
  Minus,
  ShoppingBag,
  MessageCircle,
  Phone,
  RefreshCw,
  WifiOff,
  MapPin,
  Check,
  X,
  Trash2,
} from "lucide-react";
import { supabase, ThemeToggle } from "./App";
import { iniciarPagoMercadoPago } from "./mercadoPagoCheckout";
import { parseImageUrls, ProductImageCarousel } from "./ChanguiShopping";
import type { Theme } from "./App";
import type { Merchant, CartItem } from "./Dashboard";
import { tienePrecioConfirmado, esItemBloqueado, itemsBloqueados, PRECIO_POR_CONFIRMAR } from "./priceGuard";
import SalsaPicker from "./components/SalsaPicker";
import PedidoConfirmado from "./components/PedidoConfirmado";
import { Changuito } from "./components/Changuito";
import SmartImg from "./components/SmartImg";
import { Icono } from "./components/Icono";
import { estadoHorario, type TurnoSemanal } from "./horarioNegocio";
import { esProductoOculto, salsasPorUnidad, salsasFaltantes, resumenSalsas, lineaSalsasWhatsApp, recortarSalsas, SALSAS_WINGS_ARMY } from "./productOptions";
import { getMerchantBrand, cargarFuenteMarca, tintaDeMarca, contraste } from "./merchantBrand";

// ─── Tipos ────────────────────────────────────────────────────────────────────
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

const FORMAS_PAGO_VN = [
  { id: 'efectivo',       label: 'Efectivo',         emoji: '💵' },
  { id: 'tarjeta',        label: 'Tarjeta',          emoji: '💳' },
  { id: 'transferencia',  label: 'Transferencia',    emoji: '📲' },
  { id: 'en_linea',       label: 'Pago en línea',    emoji: '🌐' },
];

interface Product {
  id: string;
  merchant_id: string;
  name: string;
  description: string | null;
  price: number;
  image_url: string | null;
  category: string | null;
  is_available: boolean;
  is_featured: boolean;
}

interface VistaNegocioProps {
  merchant: Merchant;
  theme: Theme;
  onThemeToggle: () => void;
  clienteEmail?: string;
  clienteId?: string;
  onVolver: () => void;
  carritoGlobal?: CartItem[];
  onUpdateCarritoGlobal?: (items: CartItem[]) => void;
}

// ─── Constantes ───────────────────────────────────────────────────────────────
const COSTO_ENVIO = 50;
const PHONE_SOPORTE = "522223339999";

// ─── Helpers ──────────────────────────────────────────────────────────────────
function getEmoji(category: string | null): string {
  const map: Record<string, string> = {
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
    "cochinita pibil": "🫙",
    carnitas: "🥩",
    barbacoa: "🫕",
    birria: "🌶️",
    "alitas y boneless": "🍗",
    "elotes y antojitos": "🌽",
    cafeteria: "☕",
    mandaditos: "🛒",
    tiendita: "🏪",
    postres: "🍰",
    entradas: "🥗",
    combos: "🎉",
    extras: "🫙",
    bebidas: "🧃",
    tacos: "🌮",
    quesadillas: "🫓",
    especiales: "⭐",
    órdenes: "📦",
  };
  return map[(category ?? "").toLowerCase().trim()] ?? "🍽️";
}

function formatWhatsApp(params: {
  negocio: string;
  email: string;
  items: CartItem[];
  subtotal: number;
  envio: number;
  total: number;
}): string {
  const detalle = params.items
    .map(function (i) {
      return (
        i.nombre +
        (i.tipo === "producto"
          ? " x" + i.cantidad + " $" + (i.precio * i.cantidad).toFixed(2)
          : "")
      );
    })
    .join(", ");
  return (
    "*Pedido Changuito Express App* 🛒\nCliente: " +
    params.email +
    "\nNegocio: " +
    params.negocio +
    "\nDetalle: " +
    detalle +
    "\nEnvío: $" +
    params.envio.toFixed(2) +
    "\nTotal: $" +
    params.total.toFixed(2)
  );
}

// ─── Horario: letrero de abierto/cerrado ───────────────────────────────────────
// Mismo cálculo que la lista de negocios (src/horarioNegocio.ts).
export function calcularEstadoHorario(
  m: Merchant,
  semanal: TurnoSemanal[] | null,
  ahora: Date,
): { abierto: boolean; detalle: string } {
  return estadoHorario({ ...m, horario_semanal: semanal && semanal.length > 0 ? semanal : (m as any).horario_semanal ?? null }, ahora);
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────
function SkeletonProducto() {
  return (
    <div
      style={{
        display: "flex",
        gap: "14px",
        padding: "12px",
        borderRadius: "26px",
        background: "var(--bg-card)",
        border: "1px solid var(--border-subtle)",
      }}
    >
      <div
        className="skeleton"
        style={{
          width: "104px",
          height: "104px",
          borderRadius: "20px",
          flexShrink: 0,
        }}
      />
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          gap: "8px",
          justifyContent: "center",
        }}
      >
        <div className="skeleton" style={{ height: "13px", width: "55%" }} />
        <div className="skeleton" style={{ height: "10px", width: "80%" }} />
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <div className="skeleton" style={{ height: "13px", width: "25%" }} />
          <div
            className="skeleton"
            style={{ height: "28px", width: "28px", borderRadius: "8px" }}
          />
        </div>
      </div>
    </div>
  );
}

// ─── VistaNegocio Principal ───────────────────────────────────────────────────
export default function VistaNegocio(props: VistaNegocioProps) {
  const { merchant: m, theme } = props;
  const brand = getMerchantBrand(m);
  const isDark = theme === "dark" || brand.noche;
  const [semanal, setSemanal] = useState<TurnoSemanal[] | null>(null);
  const [descripcion, setDescripcion] = useState<string>("");
  const [reloj, setReloj] = useState<number>(function () { return Date.now(); });
  const estadoHorario = calcularEstadoHorario(m, semanal, new Date(reloj));
  const isClosed = !estadoHorario.abierto;

  useEffect(function () {
    cargarFuenteMarca(brand);
    try { window.scrollTo(0, 0); } catch (_) { /* sin efecto */ }
  }, [m.id]);
  useEffect(function () {
    const t = window.setInterval(function () { setReloj(Date.now()); }, 60000);
    return function () { window.clearInterval(t); };
  }, []);
  // Datos de presentación que la lista de negocios no trae (solo lectura).
  useEffect(function () {
    let activo = true;
    supabase
      .from("merchants")
      .select("description,horario_semanal")
      .eq("id", m.id)
      .maybeSingle()
      .then(function (r: any) {
        if (!activo || r.error || !r.data) return;
        if (Array.isArray(r.data.horario_semanal)) setSemanal(r.data.horario_semanal as TurnoSemanal[]);
        if (typeof r.data.description === "string") setDescripcion(r.data.description.trim());
      }, function () { /* se usa el horario básico */ });
    return function () { activo = false; };
  }, [m.id]);

  const clienteEmail = props.clienteEmail ?? "cliente@app.com";
  const phoneNegocio = m.phone_number?.replace(/\D/g, "") || "522223339999";

  // Carrito LOCAL de este negocio (sincronizado con el global)
  const [carritoLocal, setCarritoLocal] = useState<CartItem[]>(function () {
    if (!props.carritoGlobal) return [];
    return props.carritoGlobal.filter(function (i) {
      return i.negocio_id === m.id;
    });
  });

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  const [filtroCategoria, setFiltro] = useState<string>("Todos");
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [productoDetalle, setProductoDetalle] = useState<Product | null>(null);
  const [enviando, setEnviando] = useState<boolean>(false);
  const [errorPedido, setErrorPedido] = useState<string>("");

  // 3-step checkout state
  const [paso, setPaso] = useState<'direccion'|'pago'|'resumen'>('direccion');
  const [direcciones, setDirecciones] = useState<Direccion[]>([]);
  const [dirSeleccionada, setDirSel] = useState<Direccion | null>(null);
  const [formaNueva, setFormaNueva] = useState(false);
  const [aliasDir, setAliasDir] = useState('Casa');
  const [calleDir, setCalleDir] = useState('');
  const [numeroDir, setNumeroDir] = useState('');
  const [referenciasDir, setReferenciasDir] = useState('');
  const [preferenciasDir, setPreferenciasDir] = useState('');
  const [formaPago, setFormaPago] = useState('efectivo');
  const [fraccionamientos, setFraccionamientos] = useState<Fraccionamiento[]>([]);
  const [fraccionamientoSel, setFraccionamientoSel] = useState<Fraccionamiento | null>(null);
  const [fracSearch, setFracSearch] = useState('');
  const [costoEnvioModal, setCostoEnvioModal] = useState(COSTO_ENVIO);
  const [modalLimite, setModalLimite] = useState(false);
  const [salsaPara, setSalsaPara] = useState<Product | null>(null);

  // Sincronizar carritoLocal con carritoGlobal al montar
  useEffect(function () {
    if (props.carritoGlobal) {
      setCarritoLocal(
        props.carritoGlobal.filter(function (i) {
          return i.negocio_id === m.id;
        }),
      );
    }
  }, []);

  // Fetch direcciones y fraccionamientos cuando abre el modal
  useEffect(function () {
    if (!modalOpen) return;
    setPaso('direccion');
    setFraccionamientoSel(null);
    setCostoEnvioModal(COSTO_ENVIO);
    setFracSearch('');
    setFormaPago('efectivo');
    setErrorPedido('');
    async function loadDirecciones() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const uid = session?.user?.id;
        if (!uid) { setFormaNueva(true); return; }
        const { data } = await supabase
          .from('direcciones_cliente')
          .select('*')
          .eq('cliente_id', uid)
          .order('es_principal', { ascending: false });
        if (data && data.length > 0) {
          setDirecciones(data as Direccion[]);
          setDirSel((data.find(function(d: any){ return d.es_principal; }) ?? data[0]) as Direccion);
          setFormaNueva(false);
        } else {
          setDirecciones([]);
          setDirSel(null);
          setFormaNueva(true);
        }
      } catch { setFormaNueva(true); }
    }
    async function loadFraccionamientos() {
      try {
        const { data } = await supabase
          .from('fraccionamientos')
          .select('id,nombre,costo_envio')
          .order('nombre', { ascending: true });
        if (data) setFraccionamientos(data as Fraccionamiento[]);
      } catch { /* ignore */ }
    }
    loadDirecciones();
    loadFraccionamientos();
  }, [modalOpen]);

  // Fetch productos
  async function fetchProducts() {
    setLoading(true);
    setError("");
    try {
      const { data, error: err } = await supabase
        .from("products")
        .select(
          "id,merchant_id,name,description,price,image_url,category,is_available,is_featured",
        )
        .eq("merchant_id", m.id)
        .order("category", { ascending: true })
        .order("is_available", { ascending: false })
        .order("name", { ascending: true });
      if (err) throw err;
      setProducts((data ?? []).filter(function (p: Product) { return !esProductoOculto(p.id); }));
    } catch (e: any) {
      setError(e.message ?? "No se pudo cargar el menú.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(
    function () {
      fetchProducts();
    },
    [m.id],
  );

  const categorias = [
    "Todos",
    ...Array.from(
      new Set(
        products.map(function (p) {
          return p.category ?? "Otros";
        }),
      ),
    ),
  ];
  const productosFiltrados =
    filtroCategoria === "Todos"
      ? products
      : products.filter(function (p) {
          return (p.category ?? "Otros") === filtroCategoria;
        });

  const [pedidoListo, setPedidoListo] = useState(false);

  // ── Carrito helpers ──────────────────────────────────────────────────────────
  function getCantidad(productId: string): number {
    return (
      carritoLocal.find(function (i) {
        return i.id === productId;
      })?.cantidad ?? 0
    );
  }

  function actualizarCarritoGlobal(nuevoLocal: CartItem[]) {
    if (!props.onUpdateCarritoGlobal || !props.carritoGlobal) return;
    const otrosNegocios = props.carritoGlobal.filter(function (i) {
      return i.negocio_id !== m.id;
    });
    props.onUpdateCarritoGlobal([...otrosNegocios, ...nuevoLocal]);
  }

  function agregar(product: Product, salsas?: string[]) {
    if (!tienePrecioConfirmado(product.price) || !product.is_available || isClosed) return;
    if (props.carritoGlobal) {
      const negociosActuales = new Set(props.carritoGlobal.map(function(i) { return i.negocio_id; }));
      if (!negociosActuales.has(m.id) && negociosActuales.size >= 4) {
        setModalLimite(true);
        return;
      }
    }
    // Productos con salsa incluida: primero se elige la salsa (sin costo).
    if (salsasPorUnidad(product.id) > 0 && (!salsas || salsas.length < salsasPorUnidad(product.id))) {
      setSalsaPara(product);
      return;
    }
    setCarritoLocal(function(prev) {
      const existe = prev.find(function(i) { return i.id === product.id; });
      let nuevo: CartItem[];
      if (existe) {
        nuevo = prev.map(function(i) {
          if (i.id !== product.id) return i;
          return salsas ? { ...i, cantidad: i.cantidad + 1, salsas: [...(i.salsas ?? []), ...salsas] } : { ...i, cantidad: i.cantidad + 1 };
        });
      } else {
        const item: CartItem = {
          id: product.id,
          nombre: product.name,
          precio: product.price,
          cantidad: 1,
          negocio: m.name,
          negocio_id: m.id,
          phone_number: phoneNegocio,
          tipo: 'producto',
          emoji: getEmoji(product.category),
          ...(salsas ? { salsas: salsas.slice() } : {}),
        };
        nuevo = [...prev, item];
      }
      if (props.onUpdateCarritoGlobal && props.carritoGlobal) {
        const otros = props.carritoGlobal.filter(function(i) { return i.negocio_id !== m.id; });
        props.onUpdateCarritoGlobal([...otros, ...nuevo]);
      }
      return nuevo;
    });
  }

  function quitar(productId: string) {
    setCarritoLocal(function(prev) {
      const nuevo = prev
        .map(function(i) {
          if (i.id !== productId) return i;
          return salsasPorUnidad(i.id) > 0
            ? { ...i, cantidad: i.cantidad - 1, salsas: recortarSalsas(i, i.cantidad - 1) }
            : { ...i, cantidad: i.cantidad - 1 };
        })
        .filter(function(i) { return i.cantidad > 0; });
      if (props.onUpdateCarritoGlobal && props.carritoGlobal) {
        const otros = props.carritoGlobal.filter(function(i) { return i.negocio_id !== m.id; });
        props.onUpdateCarritoGlobal([...otros, ...nuevo]);
      }
      return nuevo;
    });
  }

  const carritoParaMostrar = props.carritoGlobal && props.carritoGlobal.length > 0
    ? props.carritoGlobal
    : carritoLocal;
  const totalItems = carritoParaMostrar.reduce(function(a, i) { return a + i.cantidad; }, 0);
  const subtotalGlobal = carritoParaMostrar.reduce(function(a, i) { return a + i.precio * i.cantidad; }, 0);
  const subtotal = carritoLocal.reduce(function(a, i) { return a + i.precio * i.cantidad; }, 0);
  const negociosCount = new Set(carritoParaMostrar.map(function(i){ return i.negocio_id; })).size;
  const costoEnvioActual = COSTO_ENVIO + Math.max(0, negociosCount - 1) * 15;
  const totalConEnvio = subtotalGlobal + costoEnvioActual;

  const bloqueadosCaja = itemsBloqueados(carritoParaMostrar);
  const sinSalsa = carritoParaMostrar.filter(function (i) { return salsasFaltantes(i) > 0; });
  function elegirSalsaFaltante(itemId: string, salsa: string) {
    function conSalsa(i: CartItem): CartItem {
      return i.id === itemId && salsasFaltantes(i) > 0 ? { ...i, salsas: [...(i.salsas ?? []), salsa] } : i;
    }
    setCarritoLocal(function (prev) { return prev.map(conSalsa); });
    if (props.onUpdateCarritoGlobal && props.carritoGlobal) props.onUpdateCarritoGlobal(props.carritoGlobal.map(conSalsa));
    setErrorPedido('');
  }
  function quitarBloqueados() {
    const ids = new Set(bloqueadosCaja.map(function (b) { return b.id; }));
    const nuevoLocal = carritoLocal.filter(function (i) { return !ids.has(i.id); });
    setCarritoLocal(nuevoLocal);
    if (props.onUpdateCarritoGlobal && props.carritoGlobal) {
      props.onUpdateCarritoGlobal(props.carritoGlobal.filter(function (i) { return !ids.has(i.id); }));
    }
    setErrorPedido('');
  }

  // ── Confirmar pedido (3-step) ─────────────────────────────────────────────────
  async function confirmarPedido() {
    const carritoActual = props.carritoGlobal && props.carritoGlobal.length > 0
      ? props.carritoGlobal
      : carritoLocal;
    if (carritoActual.some(function (i) { return salsasFaltantes(i) > 0; })) {
      setErrorPedido('Elige la salsa de tus alitas antes de confirmar.');
      return;
    }
    if (itemsBloqueados(carritoActual).length > 0) {
      setErrorPedido('Tu carrito tiene productos con precio por confirmar. Quítalos para continuar.');
      return;
    }
    if (
      formaPago === 'en_linea' &&
      carritoActual.some(function (item) { return item.tipo === 'mandadito'; })
    ) {
      setErrorPedido('Los mandaditos se cotizan por escrito. Elige efectivo o transferencia para este pedido.');
      return;
    }
    setEnviando(true);
    setErrorPedido('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const uid = session?.user?.id ?? null;

      // Resolve address string
      let dirString = '';
      let zonaStr = '';
      if (formaNueva) {
        if (!calleDir.trim() || !numeroDir.trim()) {
          setErrorPedido('Ingresa calle y número de tu dirección.');
          setEnviando(false);
          return;
        }
        dirString = calleDir.trim() + ' ' + numeroDir.trim() + (referenciasDir.trim() ? ', ' + referenciasDir.trim() : '');
        // Save new address
        await supabase.from('direcciones_cliente').insert({
          cliente_id: uid,
          alias: aliasDir || 'Casa',
          calle: calleDir.trim(),
          numero_casa: numeroDir.trim(),
          referencias: referenciasDir.trim() || null,
          preferencias_entrega: preferenciasDir.trim() || null,
          es_principal: direcciones.length === 0,
        });
      } else if (dirSeleccionada) {
        dirString = dirSeleccionada.calle + ' ' + dirSeleccionada.numero_casa + (dirSeleccionada.referencias ? ', ' + dirSeleccionada.referencias : '');
      } else {
        setErrorPedido('Selecciona una dirección de entrega.');
        setEnviando(false);
        return;
      }

      if (fraccionamientoSel) zonaStr = fraccionamientoSel.nombre;

      const todosLosItems = props.carritoGlobal && props.carritoGlobal.length > 0
        ? props.carritoGlobal
        : carritoLocal;

      const subtotalItems = todosLosItems.reduce(function(a, i) { return a + i.precio * i.cantidad; }, 0);
      const negCount = new Set(todosLosItems.map(function(i) { return i.negocio_id; })).size;
      const baseEnvio = fraccionamientoSel ? fraccionamientoSel.costo_envio : costoEnvioModal;
      const totalEnvio = baseEnvio + Math.max(0, negCount - 1) * 15;
      const totalFinal = subtotalItems + totalEnvio;

      if (formaPago === 'en_linea') {
        const checkout = await iniciarPagoMercadoPago(
          todosLosItems.map(function (item) {
            return { id: item.id, quantity: item.cantidad };
          }),
          dirString,
          fraccionamientoSel?.id ?? null,
        );
        window.location.assign(checkout.init_point);
        return;
      }

      // Group by negocio
      const porNegocio: Record<string, typeof todosLosItems> = {};
      todosLosItems.forEach(function(item) {
        if (!porNegocio[item.negocio_id]) porNegocio[item.negocio_id] = [];
        porNegocio[item.negocio_id].push(item);
      });

      // Un solo pedido para todo el carrito
      const negocioNombres = Array.from(new Set(todosLosItems.map(function(i) { return i.negocio; }))).join(', ');
      const primerNegocioId = todosLosItems[0]?.negocio_id ?? '';
      const { error: errPedido } = await supabase.from('pedidos').insert({
        cliente_id: uid,
        negocio_id: primerNegocioId,
        negocio_nombre: negocioNombres,
        total_pagar: totalFinal,
        estatus: 'pendiente',
        canal: 'webapp',
        cliente_email: clienteEmail,
        forma_pago: formaPago,
        direccion: dirString,
      });
      if (errPedido) {
        console.error('[Changuito] Error guardando pedido:', errPedido);
        throw new Error(errPedido.message);
      }

      // Build WhatsApp message
      const PAGO_LABELS: Record<string, string> = {
        efectivo: '💵 Efectivo', tarjeta: '💳 Tarjeta',
        transferencia: '📲 Transferencia', en_linea: '🌐 Pago en línea',
      };
      const linea = '━━━━━━━━━━━━━━━━━━━━━━';
      let msg = '*🛵 CHANGUITO EXPRESS*\n' + linea + '\n';
      msg += '👤 *Cliente:* ' + clienteEmail + '\n';
      msg += '📍 *Dirección:* ' + dirString + '\n';
      if (zonaStr) msg += '🏘️ *Zona:* ' + zonaStr + '\n';
      msg += '💳 *Pago:* ' + (PAGO_LABELS[formaPago] ?? formaPago) + '\n';
      msg += linea + '\n\n';

      Object.entries(porNegocio).forEach(function([_, items]) {
        const negName = (items[0] as CartItem).negocio;
        msg += '🍽️ *' + negName.toUpperCase() + '*\n';
        (items as CartItem[]).forEach(function(item) {
          if (esItemBloqueado(item)) return;
          if (item.tipo === 'mandadito') {
            msg += '   📝 ' + item.nombre + '\n';
          } else {
            msg += '   • ' + item.nombre + ' x' + item.cantidad + ' = $' + (item.precio * item.cantidad).toFixed(2) + '\n';
            msg += lineaSalsasWhatsApp(item);
          }
        });
        msg += linea + '\n';
      });

      msg += '\n🚚 *Envío:* $' + totalEnvio.toFixed(2);
      if (zonaStr) msg += ' (' + zonaStr + ')';
      if (negCount > 1) msg += ' [+$' + ((negCount - 1) * 15).toFixed(0) + ' multi]';
      msg += '\n*💰 TOTAL: $' + totalFinal.toFixed(2) + '*';

      window.open('https://wa.me/' + PHONE_SOPORTE + '?text=' + encodeURIComponent(msg), '_blank');

      if (props.onUpdateCarritoGlobal) props.onUpdateCarritoGlobal([]);
      setCarritoLocal([]);
      setModalOpen(false);
    } catch (err: any) {
      setErrorPedido('Error inesperado: ' + (err.message ?? 'intenta de nuevo.'));
    } finally {
      setEnviando(false);
    }
  }

  // Cierre del pedido: solo observa. Cuando la caja termina de enviar y el carrito
  // quedó vacío, el pedido se registró; un error o Mercado Pago no lo vacían.
  const envioPrevio = useRef(false);
  useEffect(function () {
    const termino = envioPrevio.current && !enviando;
    envioPrevio.current = enviando;
    if (termino && !modalOpen && errorPedido === '' && totalItems === 0) setPedidoListo(true);
  }, [enviando, modalOpen, errorPedido, totalItems]);

  // ── Render ────────────────────────────────────────────────────────────────────
  // Identidad del negocio: solo vive dentro de esta página. Las variables CSS se
  // declaran en el contenedor, así que la caja y los modales (que son hijos) la
  // heredan, y el resto de la app conserva los colores de Changuito.
  const fondoPagina = isDark ? "#111B2F" : (brand.card ?? "#ffffff");
  const varsMarca: Record<string, string> = {
    "--nb-tint": tintaDeMarca(brand, fondoPagina, isDark ? "#3CC587" : "#14784A"),
    "--nb-pi": brand.primaryInk,
    "--nb-p": brand.primary,
    "--nb-dim": "color-mix(in srgb, " + brand.primary + " 14%, transparent)",
  };
  if (!isDark && brand.paper && brand.card && brand.ink && brand.ink2 && brand.line) {
    varsMarca["--bg-base"] = brand.paper;
    varsMarca["--bg-card"] = brand.card;
    varsMarca["--bg-nav"] = "color-mix(in srgb, " + brand.paper + " 95%, transparent)";
    varsMarca["--text-primary"] = brand.ink;
    varsMarca["--text-secondary"] = brand.ink2;
    varsMarca["--text-muted"] = brand.ink2;
    varsMarca["--border-subtle"] = brand.line;
    varsMarca["--border-medium"] = brand.line;
  }
  const tituloMarca: React.CSSProperties = {
    fontFamily: brand.display ?? "inherit",
    fontWeight: brand.display ? brand.displayWeight : 900,
    textTransform: brand.displayCase,
    letterSpacing: 0,
  };
  const gruposVista: { titulo: string; items: Product[] }[] = (function () {
    if (filtroCategoria !== "Todos") return [{ titulo: filtroCategoria, items: productosFiltrados }];
    const mapa: Record<string, Product[]> = {};
    const orden: string[] = [];
    productosFiltrados.forEach(function (p) {
      const c = p.category ?? "Otros";
      if (!mapa[c]) { mapa[c] = []; orden.push(c); }
      mapa[c].push(p);
    });
    return orden.map(function (c) { return { titulo: c, items: mapa[c] }; });
  })();

  // Pie de la caja: el total y el botón principal, siempre a la vista.
  function pieCaja(boton: React.ReactNode) {
    const total = subtotalGlobal + (fraccionamientoSel ? fraccionamientoSel.costo_envio : costoEnvioModal) + Math.max(0, negociosCount - 1) * 15;
    return (
      <div className="ce-pie">
        <p style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", margin: "0 0 10px", fontSize: "15px", fontWeight: 700, color: "var(--text-secondary)" }}>
          Total con envío <span className="ce-price" style={{ fontSize: "24px", lineHeight: 1, fontWeight: 900, color: "var(--text-primary)" }}>${total.toFixed(2)}</span>
        </p>
        {boton}
      </div>
    );
  }

  function tarjetaProducto(product: Product) {
    const cantidad = getCantidad(product.id);
    const unavailable = !product.is_available;
    const conPrecio = tienePrecioConfirmado(product.price);
    const fotos = parseImageUrls(product.image_url);
    return (
      <div
        key={product.id}
        data-producto
        className="theme-transition"
        style={{
          display: "flex",
          gap: "14px",
          padding: "12px",
          borderRadius: "26px",
          background: "var(--bg-card)",
          border: "1px solid var(--border-subtle)",
          boxShadow: isDark ? "0 2px 12px rgba(0,0,0,0.3)" : "var(--shadow-soft)",
          opacity: unavailable ? 0.55 : 1,
        }}
      >
        <button
          type="button"
          aria-label={"Ver " + product.name}
          onClick={function () { setProductoDetalle(product); }}
          style={{
            cursor: "pointer",
            width: "104px",
            height: "104px",
            borderRadius: "20px",
            flexShrink: 0,
            background: fotos.length > 0 ? "#F5F5F5" : brand.hero,
            border: "none",
            boxShadow: "inset 0 0 0 1px rgba(0,0,0,.06)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
            fontSize: "34px",
            padding: 0,
          }}
        >
          {fotos.length > 0 ? (
            <SmartImg src={fotos[0]} alt={product.name} fallback={<span aria-hidden="true" style={{ color: "var(--nb-tint)", opacity: .7 }}><Icono e={getEmoji(product.category)} size={30} /></span>} />
          ) : (
            <span aria-hidden="true" style={{ width: "68px", height: "68px", borderRadius: "50%", display: "grid", placeItems: "center", color: brand.heroInk, background: "color-mix(in srgb, " + brand.heroInk + " 16%, transparent)" }}><Icono e={getEmoji(product.category)} size={36} /></span>
          )}
        </button>
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
          <button
            type="button"
            onClick={function () { setProductoDetalle(product); }}
            style={{ minHeight: "44px", display: "flex", flexDirection: "column", alignItems: "flex-start", background: "none", border: "none", padding: 0, textAlign: "left", cursor: "pointer", color: "var(--text-primary)" }}
          >
            <h3 style={{ fontSize: "16px", fontWeight: 800, margin: "2px 0 3px 0", lineHeight: 1.25, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
              {product.name}
            </h3>
            {product.is_featured && (
              <span style={{ display: "inline-block", margin: "0 0 4px 0", padding: "3px 8px", borderRadius: "999px", background: "var(--nb-dim)", color: "var(--nb-tint)", fontSize: "14px", fontWeight: 900, letterSpacing: "0.04em", textTransform: "uppercase" }}>
                Destacado
              </span>
            )}
            {product.description && (
              <p style={{ fontSize: "14px", color: "var(--text-muted)", margin: 0, lineHeight: 1.4, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                {product.description}
              </p>
            )}
            {salsasPorUnidad(product.id) > 0 && (
              <p style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-secondary)", margin: "4px 0 0" }}>
                <Icono e="🌶" size={12} style={{ color: "var(--tinta-roja)", marginRight: "4px", verticalAlign: "-2px" }} />{cantidad > 0 ? "Salsa: " + (resumenSalsas(carritoLocal.find(function (i) { return i.id === product.id; })?.salsas) || "por elegir") : "Incluye salsa a elegir"}
              </p>
            )}
          </button>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginTop: "auto", paddingTop: "8px" }}>
            {conPrecio ? (
              <span className="ce-price" style={{ fontSize: "19px", fontWeight: 900, color: "var(--nb-tint)" }}>${Number(product.price).toFixed(2)}</span>
            ) : (
              <span style={{ fontSize: "14px", fontWeight: 800, color: "var(--text-secondary)" }}>{PRECIO_POR_CONFIRMAR}</span>
            )}
            {!conPrecio || isClosed ? null : unavailable ? (
              <span style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-muted)", padding: "4px 10px", borderRadius: "8px", background: "var(--border-subtle)" }}>
                No disponible
              </span>
            ) : cantidad === 0 ? (
              <button
                type="button"
                aria-label={"Agregar " + product.name + " al carrito"}
                onClick={function () { agregar(product); }}
                className="ce-press" style={{ width: "46px", height: "46px", borderRadius: "50%", background: "var(--nb-p)", border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", boxShadow: "0 4px 12px color-mix(in srgb, " + brand.primary + " 35%, transparent)", flexShrink: 0 }}
              >
                <Plus style={{ width: "18px", height: "18px", color: "var(--nb-pi)" }} strokeWidth={3} />
              </button>
            ) : (
              <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "4px", borderRadius: "999px", background: "var(--nb-dim)" }}>
                <button type="button" aria-label={"Quitar uno de " + product.name} onClick={function () { quitar(product.id); }}
                  className="ce-press" style={{ width: "44px", height: "44px", borderRadius: "50%", background: "var(--bg-card)", border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                  <Minus style={{ width: "14px", height: "14px", color: "var(--text-primary)" }} strokeWidth={3} />
                </button>
                <span key={cantidad} className="ce-brota" style={{ fontSize: "16px", fontWeight: 900, color: "var(--text-primary)", minWidth: "18px", textAlign: "center" }}>{cantidad}</span>
                <button type="button" aria-label={"Agregar otro " + product.name} onClick={function () { agregar(product); }}
                  className="ce-press" style={{ width: "44px", height: "44px", borderRadius: "50%", background: "var(--nb-p)", border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                  <Plus style={{ width: "14px", height: "14px", color: "var(--nb-pi)" }} strokeWidth={3} />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="theme-transition ce-pantalla ce-columna"
      data-theme={isDark ? "dark" : undefined}
      style={{
        minHeight: "100vh",
        background: "var(--bg-base)",
        color: "var(--text-primary)",
        fontFamily: "var(--ce-texto)",
        maxWidth: "480px",
        margin: "0 auto",
        position: "relative",
        ...(varsMarca as React.CSSProperties),
      }}
    >
      <PortadaNegocio
        brand={brand}
        nombre={m.name}
        lema={descripcion}
        datos={"Te lo lleva Changuito" + (m.delivery_time ? " · " + m.delivery_time : "") + (m.rating != null ? " · ★ " + Number(m.rating).toFixed(1) : "")}
        foto={m.image_url}
        abierto={estadoHorario.abierto}
        detalle={estadoHorario.detalle}
        tema={<ThemeToggle theme={theme} onToggle={props.onThemeToggle} />}
        onVolver={props.onVolver}
        onVerMenu={function () {
          const suave = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          document.getElementById("menu-negocio")?.scrollIntoView({ behavior: suave ? "smooth" : "auto", block: "start" });
        }}
      />

      {isClosed && !loading && (
        <p style={{ margin: "16px 16px 6px", fontSize: "15px", lineHeight: 1.5, color: "var(--text-secondary)", textAlign: "center" }}>
          Puedes ver el menú; podrás pedir en cuanto abra.
        </p>
      )}

      <div id="menu-negocio" />
      {/* Categorías */}
      {!loading && !error && categorias.length > 1 && (
        <nav
          aria-label={"Categorías de " + m.name}
          className="scroll-x"
          style={{ position: "sticky", top: 0, zIndex: 20, padding: "10px 16px", background: "var(--bg-nav)", backdropFilter: "blur(18px)", WebkitBackdropFilter: "blur(18px)", borderBottom: "1px solid var(--border-subtle)" }}
        >
          <div style={{ display: "flex", gap: "8px", width: "max-content" }}>
            {categorias.map(function (cat) {
              const activa = filtroCategoria === cat;
              return (
                <button
                  type="button"
                  key={cat}
                  aria-pressed={activa}
                  onClick={function () { setFiltro(cat); }}
                  style={{
                    minHeight: "44px",
                    padding: "8px 18px",
                    borderRadius: "999px",
                    fontSize: "15px",
                    fontWeight: activa ? 800 : 650,
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                    transition: "all 0.2s",
                    background: activa ? "var(--nb-p)" : "var(--bg-card)",
                    color: activa ? "var(--nb-pi)" : "var(--text-secondary)",
                    border: activa ? "1px solid transparent" : "1px solid var(--border-subtle)",
                    boxShadow: activa ? "0 4px 12px color-mix(in srgb, " + brand.primary + " 30%, transparent)" : "none",
                  }}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Productos */}
      <div
        style={{
          padding: "16px 16px 0",
          paddingBottom: totalItems > 0 ? "110px" : "40px",
          display: "flex",
          flexDirection: "column",
          gap: "10px",
        }}
      >
        {loading &&
          [1, 2, 3, 4, 5].map(function (i) {
            return <SkeletonProducto key={i} />;
          })}
        {!loading && error && (
          <div style={{ textAlign: "center", padding: "48px 24px" }}>
            <WifiOff style={{ width: "36px", height: "36px", color: "var(--text-muted)", margin: "0 auto 12px" }} />
            <p style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-secondary)", margin: "0 0 12px 0" }}>{error}</p>
            <button
              type="button"
              onClick={fetchProducts}
              style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: "48px", padding: "10px 22px", borderRadius: "14px", background: "var(--nb-p)", border: "none", color: "var(--nb-pi)", fontSize: "14px", fontWeight: 800, cursor: "pointer" }}
            >
              <RefreshCw style={{ width: "13px", height: "13px" }} /> Reintentar
            </button>
          </div>
        )}
        {!loading && !error && productosFiltrados.length === 0 && (
          <div style={{ textAlign: "center", padding: "48px 24px" }}>
            <span style={{ display: "flex", justifyContent: "center", marginBottom: "12px" }}><Changuito size={150} /></span>
            <p style={{ fontSize: "18px", fontWeight: 800, color: "var(--text-primary)" }}>Sin productos por ahora</p>
            <p style={{ fontSize: "16px", marginTop: "5px", color: "var(--text-secondary)" }}>Este negocio aún no publica nada aquí.</p>
          </div>
        )}
        {!loading &&
          !error &&
          gruposVista.map(function (grupo) {
            return (
              <section key={grupo.titulo} aria-label={grupo.titulo} className="ce-cascada" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <h2 style={{ ...tituloMarca, fontSize: "24px", margin: "14px 0 4px", color: "var(--text-primary)", display: "flex", alignItems: "center", gap: "8px" }}>
                  <span aria-hidden="true" style={{ width: "7px", height: "24px", borderRadius: "4px", background: "var(--nb-p)" }} />
                  {grupo.titulo}
                </h2>
                {grupo.items.map(tarjetaProducto)}
              </section>
            );
          })}
        {!loading && (
          <p style={{ fontSize: "14px", color: "var(--text-muted)", textAlign: "center", margin: "18px 0 0" }}>
            ¿Problemas? Soporte Changuito:{" "}
            <a href={"tel:+" + PHONE_SOPORTE} style={{ color: "var(--nb-tint)", fontWeight: 700, textDecoration: "none" }}>222-333-9999</a>
          </p>
        )}
      </div>

      {/* Barra carrito */}
      {totalItems > 0 && (
        <div
          style={{
            position: "fixed",
            bottom: "calc(16px + env(safe-area-inset-bottom, 0px))",
            left: "50%",
            transform: "translateX(-50%)",
            width: "calc(100% - 32px)",
            maxWidth: "448px",
            zIndex: 100,
          }}
        >
          <button
            type="button"
            onClick={function () {
              setModalOpen(true);
            }}
            data-carrito
            className="ce-brota"
            style={{
              width: "100%",
              background: "var(--nb-p)",
              borderRadius: "24px",
              padding: "13px 16px 13px 12px",
              gap: "8px",
              border: "none",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              boxShadow: "0 10px 30px color-mix(in srgb, " + brand.primary + " 45%, transparent)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div style={{ width: "38px", height: "38px", borderRadius: "50%", background: "rgba(0,0,0,0.16)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <ShoppingBag style={{ width: "19px", height: "19px", color: "var(--nb-pi)" }} />
              </div>
              <span style={{ fontSize: "16px", fontWeight: 850, whiteSpace: "nowrap", color: "var(--nb-pi)" }}>
                Ver carrito · {totalItems}
              </span>
            </div>
            <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", lineHeight: 1.1 }}>
              <span className="ce-price" style={{ fontSize: "19px", fontWeight: 900, color: "var(--nb-pi)" }}>
                ${totalConEnvio.toFixed(2)}
              </span>
              <span style={{ fontSize: "14px", fontWeight: 700, color: "var(--nb-pi)", whiteSpace: "nowrap", letterSpacing: "-.01em", marginTop: "3px" }}>
                incluye envío ${costoEnvioActual.toFixed(2)}
              </span>
            </span>
          </button>
        </div>
      )}

      {/* Modal checkout 3 pasos */}
      {modalOpen && (
        <div className="ce-velo" style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.6)", zIndex:200, display:"flex", alignItems:"flex-end" }}
          onClick={function(){ setModalOpen(false); }}>
          <div className="theme-transition ce-hoja"
            style={{ width:"100%", maxWidth:"480px", margin:"0 auto", background:"var(--bg-card)", borderRadius:"28px 28px 0 0", padding:"24px 20px 0", maxHeight:"90vh", overflowY:"auto", position:"relative" }}
            onClick={function(e){ e.stopPropagation(); }}>
            {/* X cerrar */}
            <button
              onClick={function(){ setModalOpen(false); }}
              style={{ position:"absolute", top:"12px", right:"12px", width:"44px", height:"44px", borderRadius:"50%", background:"var(--bg-base)", border:"1px solid var(--border-subtle)", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", zIndex:10 }}
            >
              <X style={{ width:"14px", height:"14px", color:"var(--text-primary)" }} />
            </button>
            {/* Handle */}
            <div style={{ width:"40px", height:"4px", borderRadius:"2px", background:"var(--border-medium)", margin:"0 auto 20px" }} />

            {bloqueadosCaja.length > 0 && (
              <div role="alert" style={{ padding:"14px", borderRadius:"16px", background:"rgba(217,0,13,0.08)", border:"1px solid rgba(217,0,13,0.35)" }}>
                <p style={{ margin:"0 0 6px 0", fontSize:"14px", fontWeight:900, color:"var(--text-primary)" }}><Icono e="⚠" size={14} style={{ marginRight: "6px", verticalAlign: "-2px" }} />{bloqueadosCaja.length === 1 ? "Un producto tiene" : bloqueadosCaja.length + " productos tienen"} precio por confirmar</p>
                <p style={{ margin:"0 0 12px 0", fontSize:"14px", lineHeight:1.5, color:"var(--text-secondary)" }}>No se pueden pedir todavía: {bloqueadosCaja.map(function (b) { return b.nombre; }).join(", ")}. Quítalos para continuar con tu pedido.</p>
                <button type="button" onClick={quitarBloqueados}
                  style={{ width:"100%", padding:"12px", borderRadius:"14px", border:"none", background:"#CF2128", color:"#ffffff", fontSize:"14px", fontWeight:900, cursor:"pointer" }}>
                  {bloqueadosCaja.length === 1 ? "Quitar producto" : "Quitar estos productos"}
                </button>
              </div>
            )}
            {bloqueadosCaja.length === 0 && sinSalsa.length > 0 && (
              <div role="alert" style={{ padding:"14px", borderRadius:"16px", background:"var(--nb-dim)", border:"1px solid var(--border-subtle)" }}>
                <p style={{ margin:"0 0 10px 0", fontSize:"14px", fontWeight:900, color:"var(--text-primary)" }}><Icono e="🌶" size={14} style={{ color: "var(--tinta-roja)", marginRight: "6px", verticalAlign: "-2px" }} />Elige la salsa (sin costo)</p>
                {sinSalsa.map(function (item) {
                  return (
                    <div key={item.id} style={{ marginBottom:"10px" }}>
                      <p style={{ margin:"0 0 6px", fontSize:"14px", color:"var(--text-secondary)" }}>{item.nombre} · faltan {salsasFaltantes(item)}</p>
                      <div style={{ display:"flex", gap:"6px", flexWrap:"wrap" }}>
                        {SALSAS_WINGS_ARMY.map(function (salsa) {
                          return <button type="button" key={salsa} onClick={function () { elegirSalsaFaltante(item.id, salsa); }}
                            style={{ padding:"8px 12px", borderRadius:"12px", border:"none", background:"var(--nb-p)", color:"var(--nb-pi)", fontSize:"14px", fontWeight:800, cursor:"pointer" }}>{salsa}</button>;
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {bloqueadosCaja.length === 0 && sinSalsa.length === 0 && <>
            {/* Step indicators */}
            <div style={{ display:"flex", alignItems:"center", justifyContent:"center", gap:"6px", marginBottom:"20px" }}>
              {(['direccion','pago','resumen'] as const).map(function(s, i) {
                const done = paso === 'resumen' || (paso === 'pago' && i === 0) || (paso === 'direccion' && false);
                const active = paso === s;
                const labels = ['Dirección','Pago','Confirmar'];
                return (
                  <React.Fragment key={s}>
                    {i > 0 && <div style={{ height:"3px", borderRadius:"3px", marginBottom:"14px", width:"30px", background:i <= (['direccion','pago','resumen'].indexOf(paso)) ? "var(--nb-p)" : "var(--border-subtle)" }} />}
                    <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:"2px" }}>
                      <div style={{ width:"34px", height:"34px", borderRadius:"50%", display:"flex", alignItems:"center", justifyContent:"center", background: active ? "var(--nb-p)" : (i < ['direccion','pago','resumen'].indexOf(paso) ? "color-mix(in srgb, var(--nb-p) 30%, transparent)" : "var(--bg-card)"), border: active ? "none" : "1px solid var(--border-subtle)" }}>
                        {i < ['direccion','pago','resumen'].indexOf(paso)
                          ? <Check style={{ width:"12px", height:"12px", color:"var(--nb-tint)" }} />
                          : <span style={{ fontSize:"14px", fontWeight:900, color: active ? "var(--nb-pi)" : "var(--text-muted)" }}>{i+1}</span>
                        }
                      </div>
                      <span style={{ fontSize:"14px", fontWeight:800, color: active ? "var(--nb-tint)" : "var(--text-muted)" }}>{labels[i]}</span>
                    </div>
                  </React.Fragment>
                );
              })}
            </div>

            {/* ── PASO 1: Dirección ─────────────────────────────────────────── */}
            {paso === 'direccion' && (
              <div className="ce-paso">
                <h2 style={{ ...tituloMarca, fontSize:"27px", lineHeight:1.1, color:"var(--text-primary)", margin:"0 0 4px 0" }}>¿A dónde entregamos?</h2>
                <p style={{ fontSize:"14px", color:"var(--text-secondary)", margin:"0 0 16px 0" }}>Elige o agrega una dirección</p>

                {/* Saved addresses */}
                {direcciones.length > 0 && !formaNueva && (
                  <div style={{ display:"flex", flexDirection:"column", gap:"8px", marginBottom:"12px" }}>
                    {direcciones.map(function(d) {
                      const sel = dirSeleccionada?.id === d.id;
                      return (
                        <div key={d.id} onClick={function(){ setDirSel(d); }}
                          style={{ display:"flex", alignItems:"flex-start", gap:"10px", padding:"12px 14px", borderRadius:"14px", border: sel ? "2px solid var(--nb-p)" : "1px solid var(--border-subtle)", background: sel ? "var(--nb-dim)" : "var(--bg-card)", cursor:"pointer" }}>
                          <MapPin style={{ width:"16px", height:"16px", color: sel ? "var(--nb-tint)" : "var(--text-muted)", marginTop:"1px", flexShrink:0 }} />
                          <div style={{ flex:1 }}>
                            <p style={{ fontSize:"14px", fontWeight:800, color:"var(--text-primary)", margin:"0 0 2px 0" }}>{d.alias}</p>
                            <p style={{ fontSize:"14px", color:"var(--text-muted)", margin:0 }}>{d.calle} {d.numero_casa}{d.referencias ? ' · ' + d.referencias : ''}</p>
                          </div>
                          {sel && <Check style={{ width:"16px", height:"16px", color:"var(--nb-tint)", flexShrink:0, marginTop:"1px" }} />}
                          <button
                            onClick={async function(e) {
                              e.stopPropagation();
                              await supabase.from('direcciones_cliente').delete().eq('id', d.id);
                              setDirecciones(function(prev) {
                                const upd = prev.filter(function(x) { return x.id !== d.id; });
                                if (upd.length === 0) setFormaNueva(true);
                                if (dirSeleccionada?.id === d.id) setDirSel(upd[0] ?? null);
                                return upd;
                              });
                            }}
                            aria-label="Eliminar dirección" style={{ width:"44px", height:"44px", margin:"-6px -8px -6px 0", display:"grid", placeItems:"center", background:"none", border:"none", cursor:"pointer", color:"var(--tinta-roja)", padding:0, lineHeight:0, flexShrink:0, marginTop:"1px" }}
                          >
                            <Trash2 style={{ width:"18px", height:"18px" }} />
                          </button>
                        </div>
                      );
                    })}
                    <button onClick={function(){ setFormaNueva(true); setDirSel(null); }}
                      style={{ display:"flex", alignItems:"center", gap:"8px", minHeight:"48px", padding:"10px 14px", borderRadius:"14px", background:"transparent", border:"1px dashed var(--border-medium)", cursor:"pointer", color:"var(--text-secondary)", fontSize:"15px", fontWeight:600, width:"100%", justifyContent:"center" }}>
                      + Nueva dirección
                    </button>
                  </div>
                )}

                {/* New address form */}
                {(formaNueva || direcciones.length === 0) && (
                  <div style={{ marginBottom:"16px", padding:"18px 16px", borderRadius:"24px", border:"1px solid var(--border-subtle)", background: isDark ? "rgba(255,255,255,0.03)" : "color-mix(in srgb, var(--nb-p) 6%, #ffffff)" }}>
                    {direcciones.length > 0 && (
                      <button onClick={function(){ setFormaNueva(false); setDirSel(direcciones[0]); }}
                        style={{ display:"flex", alignItems:"center", gap:"6px", marginBottom:"12px", background:"none", border:"none", cursor:"pointer", color:"var(--nb-tint)", fontSize:"14px", fontWeight:700, padding:0 }}>
                        ← Mis direcciones guardadas
                      </button>
                    )}
                    <p style={{ fontSize:"14px", fontWeight:700, color:"var(--text-muted)", margin:"0 0 8px 0" }}>Nueva dirección</p>
                    {[
                      { label:"Alias", val:aliasDir, set:setAliasDir, ph:"Casa, Trabajo…" },
                      { label:"Calle / Torre *", val:calleDir, set:setCalleDir, ph:"Av. Principal" },
                      { label:"Número / Depto *", val:numeroDir, set:setNumeroDir, ph:"#123" },
                      { label:"Referencias", val:referenciasDir, set:setReferenciasDir, ph:"Opcional" },
                      { label:"Instrucciones de entrega", val:preferenciasDir, set:setPreferenciasDir, ph:"Opcional" },
                    ].map(function(f) {
                      return (
                        <div key={f.label} style={{ marginBottom:"8px" }}>
                          <p style={{ fontSize:"14px", fontWeight:700, color:"var(--text-secondary)", margin:"0 0 4px 0" }}>{f.label}</p>
                          <input value={f.val} onChange={function(e){ f.set(e.target.value); }} placeholder={f.ph}
                            style={{ width:"100%", boxSizing:"border-box", padding:"13px 15px", borderRadius:"15px", border:"1px solid var(--border-subtle)", background:"var(--bg-card)", color:"var(--text-primary)", fontSize:"16px", outline:"none" }} />
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Fraccionamiento */}
                <div style={{ marginBottom:"16px" }}>
                  <p style={{ fontSize:"14px", fontWeight:700, color:"var(--text-muted)", margin:"0 0 6px 0" }}><Icono e="🏘" size={13} style={{ marginRight: "6px", verticalAlign: "-2px" }} />Zona de entrega</p>
                  {fraccionamientoSel ? (
                    <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"10px 14px", borderRadius:"12px", border:"2px solid var(--nb-p)", background:"var(--nb-dim)" }}>
                      <span style={{ fontSize:"14px", fontWeight:800, color:"var(--text-primary)" }}>{fraccionamientoSel.nombre}</span>
                      <div style={{ display:"flex", alignItems:"center", gap:"10px" }}>
                        <span style={{ fontSize:"14px", fontWeight:800, color:"var(--nb-tint)" }}>${fraccionamientoSel.costo_envio}</span>
                        <button onClick={function(){ setFraccionamientoSel(null); setCostoEnvioModal(COSTO_ENVIO); setFracSearch(""); }}
                          style={{ background:"none", border:"none", cursor:"pointer", color:"var(--text-muted)", padding:0, lineHeight:0 }}>
                          <X style={{ width:"14px", height:"14px" }} />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <input value={fracSearch} onChange={function(e){ setFracSearch(e.target.value); }} placeholder="Buscar fraccionamiento..."
                        style={{ width:"100%", boxSizing:"border-box", padding:"13px 15px", borderRadius:"15px", border:"1px solid var(--border-subtle)", background:"var(--bg-card)", color:"var(--text-primary)", fontSize:"16px", outline:"none", marginBottom:"4px" }} />
                      {fracSearch.trim() !== '' && (
                        <div style={{ maxHeight:"130px", overflowY:"auto", borderRadius:"11px", border:"1px solid var(--border-subtle)", background:"var(--bg-card)" }}>
                          {fraccionamientos.filter(function(f){ return f.nombre.toLowerCase().includes(fracSearch.toLowerCase()); }).map(function(f){
                            return (
                              <div key={f.id} onClick={function(){ setFraccionamientoSel(f); setCostoEnvioModal(f.costo_envio); setFracSearch(''); }}
                                style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"9px 13px", cursor:"pointer", borderBottom:"1px solid var(--border-subtle)" }}>
                                <span style={{ fontSize:"14px", fontWeight:700, color:"var(--text-primary)" }}>{f.nombre}</span>
                                <span style={{ fontSize:"14px", fontWeight:800, color:"var(--nb-tint)" }}>${f.costo_envio}</span>
                              </div>
                            );
                          })}
                          {fraccionamientos.filter(function(f){ return f.nombre.toLowerCase().includes(fracSearch.toLowerCase()); }).length === 0 && (
                            <p style={{ fontSize:"14px", color:"var(--text-muted)", padding:"10px 13px", margin:0 }}>Sin resultados</p>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {errorPedido !== '' && <p role="alert" style={{ fontSize:"15px", fontWeight:700, color:"var(--tinta-roja)", marginBottom:"10px" }}><Icono e="⚠" size={16} style={{ marginRight: "6px", verticalAlign: "-3px" }} />{errorPedido}</p>}
                {pieCaja(
                <button onClick={function(){ setPaso('pago'); setErrorPedido(''); }}
                  disabled={!dirSeleccionada && !formaNueva}
                  style={{ width:"100%", background:"var(--nb-p)", color:"var(--nb-pi)", fontWeight:900, fontSize:"16px", padding:"17px", borderRadius:"20px", border:"none", cursor: (!dirSeleccionada && !formaNueva) ? "not-allowed" : "pointer", opacity: (!dirSeleccionada && !formaNueva) ? 0.5 : 1 }}>
                  Continuar →
                </button>
                )}
              </div>
            )}

            {/* ── PASO 2: Forma de pago ────────────────────────────────────── */}
            {paso === 'pago' && (
              <div className="ce-paso">
                <button onClick={function(){ setPaso('direccion'); }} style={{ background:"none", border:"none", cursor:"pointer", color:"var(--text-muted)", fontSize:"14px", fontWeight:700, minHeight:"44px", padding:"0 12px 8px 0", display:"flex", alignItems:"center", gap:"4px" }}>
                  ← Volver
                </button>
                <h2 style={{ ...tituloMarca, fontSize:"27px", lineHeight:1.1, color:"var(--text-primary)", margin:"0 0 4px 0" }}>¿Cómo pagas?</h2>
                <p style={{ fontSize:"14px", color:"var(--text-secondary)", margin:"0 0 16px 0" }}>Elige tu forma de pago preferida</p>
                <div style={{ display:"flex", flexDirection:"column", gap:"8px", marginBottom:"20px" }}>
                  {FORMAS_PAGO_VN.map(function(fp) {
                    const sel = formaPago === fp.id;
                    const pagoOnlineBloqueado =
                      fp.id === 'en_linea' &&
                      carritoParaMostrar.some(function (item) { return item.tipo === 'mandadito'; });
                    return (
                      <div key={fp.id} role="button" aria-disabled={pagoOnlineBloqueado} tabIndex={pagoOnlineBloqueado ? -1 : 0} onClick={function(){ if (!pagoOnlineBloqueado) setFormaPago(fp.id); }}
                        style={{ display:"flex", alignItems:"center", gap:"12px", padding:"16px 18px", borderRadius:"20px", border: sel ? "2px solid var(--nb-p)" : "1px solid var(--border-subtle)", background: sel ? "var(--nb-dim)" : "var(--bg-card)", cursor:pagoOnlineBloqueado?"not-allowed":"pointer", opacity:pagoOnlineBloqueado?0.48:1 }}>
                        <Icono e={fp.emoji} size={24} style={{ color: "var(--nb-tint)" }} />
                        <span style={{ fontSize:"16px", fontWeight:800, color:"var(--text-primary)", flex:1 }}>{fp.id === 'en_linea' ? 'Mercado Pago' : fp.label}</span>
                        {sel && <Check style={{ width:"16px", height:"16px", color:"var(--nb-tint)" }} />}
                      </div>
                    );
                  })}
                </div>
                <p style={{ fontSize:"14px", color:"var(--text-muted)", margin:"-10px 0 16px", textAlign:"center" }}>
                  Los medios disponibles, incluido SPEI si tu cuenta lo habilita, aparecerán en Mercado Pago.
                  {carritoParaMostrar.some(function (item) { return item.tipo === 'mandadito'; }) ? ' Los mandaditos se pagan al cotizarse por escrito.' : ''}
                </p>
                {pieCaja(<button onClick={function(){ setPaso('resumen'); }}
                  style={{ width:"100%", background:"var(--nb-p)", color:"var(--nb-pi)", fontWeight:900, fontSize:"16px", padding:"17px", borderRadius:"20px", border:"none", cursor:"pointer" }}>
                  Continuar →
                </button>)}
              </div>
            )}

            {/* ── PASO 3: Resumen ───────────────────────────────────────────── */}
            {paso === 'resumen' && (
              <div className="ce-paso">
                <button onClick={function(){ setPaso('pago'); }} style={{ background:"none", border:"none", cursor:"pointer", color:"var(--text-muted)", fontSize:"14px", fontWeight:700, minHeight:"44px", padding:"0 12px 8px 0", display:"flex", alignItems:"center", gap:"4px" }}>
                  ← Volver
                </button>
                <h2 style={{ ...tituloMarca, fontSize:"27px", lineHeight:1.1, color:"var(--text-primary)", margin:"0 0 4px 0" }}>Confirma tu pedido</h2>
                <p style={{ fontSize:"14px", color:"var(--text-secondary)", margin:"0 0 14px 0" }}>{negociosCount > 1 ? negociosCount + ' negocios' : m.name}</p>

                {/* Items */}
                <div style={{ display:"flex", flexDirection:"column", gap:"8px", marginBottom:"14px" }}>
                  {(function(){
                    const grupos: Record<string, typeof carritoParaMostrar> = {};
                    carritoParaMostrar.forEach(function(i){ if (!grupos[i.negocio]) grupos[i.negocio]=[]; grupos[i.negocio].push(i); });
                    return Object.entries(grupos).map(function([neg, items]) {
                      return (
                        <div key={neg}>
                          {negociosCount > 1 && <p style={{ fontSize:"14px", fontWeight:900, textTransform:"uppercase", letterSpacing:"0.08em", color:"var(--nb-tint)", margin:"0 0 5px 0" }}><Icono e="🍽" size={12} style={{ marginRight: "6px", verticalAlign: "-2px" }} />{neg}</p>}
                          {items.map(function(item) {
                            return (
                              <div key={item.id} style={{ display:"flex", alignItems:"center", gap:"10px", marginBottom:"6px" }}>
                                <Icono e={item.emoji ?? '🛍️'} size={18} style={{ color: "var(--nb-tint)" }} />
                                <div style={{ flex:1 }}>
                                  <p style={{ fontSize:"15px", fontWeight:750, color:"var(--text-primary)", margin:"0 0 1px 0" }}>{item.nombre}</p>
                                  <p style={{ fontSize:"14px", color:"var(--text-muted)", margin:0 }}>x{item.cantidad} · {item.tipo === 'mandadito' ? 'Se cotiza' : '$' + Number(item.precio).toFixed(2)}</p>
                                  {salsasPorUnidad(item.id) > 0 && <p style={{ fontSize:"14px", fontWeight:700, color:"var(--text-secondary)", margin:"2px 0 0" }}><Icono e="🌶" size={12} style={{ color: "var(--tinta-roja)", marginRight: "4px", verticalAlign: "-2px" }} />Salsa: {resumenSalsas(item.salsas) || 'por elegir'}</p>}
                                </div>
                                <span className="ce-price" style={{ fontSize:"15px", fontWeight:800, color:"var(--nb-tint)" }}>${(item.precio*item.cantidad).toFixed(2)}</span>
                              </div>
                            );
                          })}
                        </div>
                      );
                    });
                  })()}
                </div>

                {/* Delivery + payment info */}
                <div style={{ background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)", borderRadius:"18px", padding:"14px 18px", marginBottom:"12px", border:"1px solid var(--border-subtle)", display:"flex", flexDirection:"column", gap:"6px" }}>
                  {(dirSeleccionada || (formaNueva && calleDir)) && (
                    <div style={{ display:"flex", gap:"8px", alignItems:"flex-start" }}>
                      <MapPin style={{ width:"13px", height:"13px", color:"var(--text-muted)", marginTop:"1px", flexShrink:0 }} />
                      <span style={{ fontSize:"14px", color:"var(--text-primary)" }}>
                        {dirSeleccionada ? dirSeleccionada.calle + ' ' + dirSeleccionada.numero_casa : calleDir + ' ' + numeroDir}
                        {fraccionamientoSel ? ' · ' + fraccionamientoSel.nombre : ''}
                      </span>
                    </div>
                  )}
                  <div style={{ display:"flex", gap:"8px", alignItems:"center" }}>
                    <Icono e={FORMAS_PAGO_VN.find(function(f){ return f.id === formaPago; })?.emoji ?? '💵'} size={14} style={{ color: "var(--nb-tint)" }} />
                    <span style={{ fontSize:"14px", color:"var(--text-primary)" }}>{FORMAS_PAGO_VN.find(function(f){ return f.id === formaPago; })?.label ?? formaPago}</span>
                  </div>
                </div>

                {/* Totals */}
                <div style={{ background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)", borderRadius:"22px", padding:"18px", marginBottom:"16px", border:"1px solid var(--border-subtle)" }}>
                  <div style={{ display:"flex", justifyContent:"space-between", marginBottom:"8px" }}>
                    <span style={{ fontSize:"15px", color:"var(--text-secondary)" }}>Subtotal</span>
                    <span style={{ fontSize:"15px", fontWeight:700, color:"var(--text-primary)" }}>${subtotalGlobal.toFixed(2)}</span>
                  </div>
                  <div style={{ display:"flex", justifyContent:"space-between", marginBottom:"10px" }}>
                    <span style={{ fontSize:"15px", color:"var(--text-secondary)" }}>Costo de envío{fraccionamientoSel ? ' · ' + fraccionamientoSel.nombre : ''}</span>
                    <span className="ce-price" style={{ fontSize:"15px", fontWeight:700, color:"var(--text-primary)" }}>
                      ${(fraccionamientoSel ? fraccionamientoSel.costo_envio : costoEnvioModal).toFixed(2)}
                    </span>
                  </div>
                  {negociosCount > 1 && (
                    <div style={{ display:"flex", justifyContent:"space-between", marginTop:"-4px", marginBottom:"10px" }}>
                      <span style={{ fontSize:"14px", color:"var(--text-secondary)" }}>Envío por {negociosCount-1} {negociosCount-1 === 1 ? 'negocio extra' : 'negocios extra'}</span>
                      <span className="ce-price" style={{ fontSize:"14px", fontWeight:700, color:"var(--text-primary)" }}>+${((negociosCount-1)*15).toFixed(2)}</span>
                    </div>
                  )}
                  <div style={{ borderTop:"1px solid var(--border-subtle)", paddingTop:"10px", display:"flex", justifyContent:"space-between" }}>
                    <span style={{ fontSize:"18px", fontWeight:850, color:"var(--text-primary)" }}>Total <span style={{ fontSize:"14px", fontWeight:600, color:"var(--text-muted)" }}>con envío</span></span>
                    <span className="ce-price" style={{ fontSize:"27px", lineHeight:1, fontWeight:900, color:"var(--nb-tint)" }}>
                      ${(subtotalGlobal + (fraccionamientoSel ? fraccionamientoSel.costo_envio : costoEnvioModal) + Math.max(0, negociosCount-1)*15).toFixed(2)}
                    </span>
                  </div>
                </div>

                {errorPedido !== '' && (
                  <div style={{ marginBottom:"12px", padding:"10px 14px", borderRadius:"12px", background:"var(--nb-dim)", border:"1px solid color-mix(in srgb, var(--nb-p) 30%, transparent)" }}>
                    <p role="alert" style={{ fontSize:"15px", fontWeight:700, color:"var(--text-primary)", margin:0 }}><Icono e="⚠" size={16} style={{ color:"var(--tinta-roja)", marginRight: "6px", verticalAlign: "-3px" }} />{errorPedido}</p>
                  </div>
                )}
                <p style={{ textAlign:"center", fontSize:"14px", color:"var(--text-muted)", margin:"0 0 14px" }}>
                  ¿Problemas? <a href={"tel:+" + PHONE_SOPORTE} style={{ display:"inline-flex", alignItems:"center", minHeight:"44px", color:"var(--tinta-verde)", fontWeight:700, textDecoration:"none" }}>222-333-9999</a>
                </p>
                {pieCaja(
                <button onClick={confirmarPedido} disabled={enviando}
                  style={{ width:"100%", background: enviando ? "color-mix(in srgb, var(--boton-verde) 60%, #888)" : "var(--boton-verde)", color:"white", fontWeight:900, fontSize:"17px", padding:"18px", borderRadius:"20px", border:"none", display:"flex", alignItems:"center", justifyContent:"center", gap:"10px", cursor: enviando ? "not-allowed" : "pointer" }}>
                  {enviando ? <span className="spinner" /> : <MessageCircle style={{ width:"18px", height:"18px" }} />}
                  {enviando ? 'Registrando...' : 'Confirmar por WhatsApp'}
                </button>
                )}
              </div>
            )}
            </>}
          </div>
        </div>
      )}

      {/* Modal detalle de producto */}
      {productoDetalle && (
        <div
          className="ce-velo"
          style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.75)", zIndex:400, display:"flex", alignItems:"flex-end" }}
          onClick={function () { setProductoDetalle(null); }}
        >
          <div
            data-producto
            className="ce-hoja"
            style={{ width:"100%", maxWidth:"480px", margin:"0 auto", background:"var(--bg-card)", borderRadius:"28px 28px 0 0", padding:"20px 20px 0", maxHeight:"88vh", overflowY:"auto" }}
            onClick={function (e) { e.stopPropagation(); }}
          >
            <button type="button" aria-label="Cerrar" onClick={function () { setProductoDetalle(null); }}
              style={{ position:"sticky", top:0, zIndex:5, float:"right", margin:"-8px -8px -40px 0", width:"48px", height:"48px", borderRadius:"50%", border:"2px solid var(--bg-card)", background:"var(--text-primary)", color:"var(--bg-card)", display:"grid", placeItems:"center", cursor:"pointer" }}><X size={20} /></button>
            <ProductImageCarousel key={productoDetalle.id} urls={parseImageUrls(productoDetalle.image_url)} alt={productoDetalle.name} fondoVacio={brand.hero}
              vacio={<span aria-hidden="true" style={{ width: "116px", height: "116px", borderRadius: "50%", display: "grid", placeItems: "center", color: brand.heroInk, background: "color-mix(in srgb, " + brand.heroInk + " 16%, transparent)" }}><Icono e={getEmoji(productoDetalle.category)} size={60} /></span>} />
            <h2 style={{ ...tituloMarca, fontSize:"28px", color:"var(--text-primary)", margin:"0 0 8px 0" }}>{productoDetalle.name}</h2>
            {productoDetalle.is_featured && (
              <span style={{ display:"inline-block", margin:"0 0 10px 0", padding:"4px 9px", borderRadius:"999px", background:"var(--nb-p)", color:"var(--nb-pi)", fontSize:"14px", fontWeight:900, letterSpacing:"0.04em", textTransform:"uppercase" }}>
                Destacado
              </span>
            )}
            {productoDetalle.description && (
              <p style={{ fontSize:"15px", color:"var(--text-secondary)", lineHeight:1.5, margin:"0 0 12px 0" }}>{productoDetalle.description}</p>
            )}
            {!tienePrecioConfirmado(productoDetalle.price) && <p style={{ fontSize:"15px", color:"var(--text-secondary)", margin:"0 0 16px", lineHeight:1.5 }}>Este producto aún no tiene precio, por eso todavía no se puede agregar al carrito.</p>}
            <div className="ce-pie" style={{ display:"flex", alignItems:"center", gap:"14px" }}>
              <span className="ce-price" style={{ flexShrink:0, maxWidth:"46%", fontSize: tienePrecioConfirmado(productoDetalle.price) ? "26px" : "17px", lineHeight:1.15, fontWeight:900, color:"var(--nb-tint)" }}>{tienePrecioConfirmado(productoDetalle.price) ? "$" + Number(productoDetalle.price).toFixed(2) : PRECIO_POR_CONFIRMAR}</span>
              {tienePrecioConfirmado(productoDetalle.price) && !isClosed && productoDetalle.is_available ? (
                <button type="button" className="ce-press" onClick={function () { agregar(productoDetalle); setProductoDetalle(null); }}
                  style={{ flex:1, minHeight:"56px", padding:"0 14px", borderRadius:"18px", border:"none", background:"var(--nb-p)", color:"var(--nb-pi)", fontWeight:800, fontSize:"17px", cursor:"pointer" }}>
                  Agregar al carrito
                </button>
              ) : (
                <p style={{ flex:1, fontSize:"15px", fontWeight:700, color:"var(--text-secondary)", textAlign:"right", margin:0 }}>
                  {isClosed ? "El negocio está cerrado." : productoDetalle.is_available ? "" : "Producto no disponible."}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {salsaPara && (
        <SalsaPicker
          productName={salsaPara.name}
          cantidad={salsasPorUnidad(salsaPara.id)}
          accent="var(--nb-p)"
          accentInk="var(--nb-pi)"
          onClose={function () { setSalsaPara(null); }}
          onConfirm={function (salsas) {
            const producto = salsaPara;
            setSalsaPara(null);
            agregar(producto, salsas);
          }}
        />
      )}

      {pedidoListo && <PedidoConfirmado onCerrar={function () { setPedidoListo(false); }} />}

      {/* Modal límite 4 negocios */}
      {modalLimite && (
        <div
          style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.72)", zIndex:400, display:"flex", alignItems:"center", justifyContent:"center", padding:"24px" }}
          onClick={function(){ setModalLimite(false); }}
        >
          <div
            style={{ background:"var(--bg-card)", borderRadius:"24px", padding:"28px 24px", maxWidth:"340px", width:"100%", textAlign:"center", boxShadow:"0 24px 64px rgba(0,0,0,0.5)" }}
            onClick={function(e){ e.stopPropagation(); }}
          >
            <div style={{ marginBottom:"12px", color:"var(--nb-tint)", display:"flex", justifyContent:"center" }}><Icono e="🛒" size={48} strokeWidth={1.8} /></div>
            <h2 style={{ fontSize:"17px", fontWeight:900, color:"var(--text-primary)", margin:"0 0 10px 0", lineHeight:1.25 }}>Límite alcanzado</h2>
            <p style={{ fontSize:"14px", color:"var(--text-muted)", margin:"0 0 20px 0", lineHeight:1.55 }}>
              Máximo <strong style={{ color:"var(--text-primary)" }}>4 negocios</strong> por pedido para garantizar la frescura y velocidad de tus repartidores.
            </p>
            <button
              onClick={function(){ setModalLimite(false); }}
              style={{ width:"100%", background:"var(--nb-p)", color:"var(--nb-pi)", fontWeight:900, fontSize:"14px", padding:"14px", borderRadius:"14px", border:"none", cursor:"pointer" }}
            >
              Entendido
            </button>
          </div>
        </div>
      )}

      <style>{`
        @keyframes changuito-spin { to { transform: rotate(360deg); } }
        ::-webkit-scrollbar { display:none; }
        * { -webkit-tap-highlight-color:transparent; box-sizing:border-box; }
        button { font-family:inherit; }
      `}</style>
    </div>
  );
}

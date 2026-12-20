/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React, { useEffect, useRef, useState } from "react";
import { Icono } from "./Icono";
import { Plus, X, RefreshCw, ChevronLeft, ChevronRight } from "lucide-react";
import { supabase } from "../supabase";
import { parseImageUrls, ProductImageCarousel } from "../ChanguiShopping";
import { scrollToSectionHeading } from "../sectionScroll";
import type { Merchant, CartItem } from "../Dashboard";
import { tienePrecioConfirmado, PRECIO_POR_CONFIRMAR } from "../priceGuard";
import SmartImg from "./SmartImg";
import { negocioAbierto } from "../horarioNegocio";

interface Product {
  id: string;
  merchant_id: string;
  name: string;
  description: string | null;
  price: number;
  image_url: string | null;
  category: string | null;
  is_available: boolean;
  is_featured?: boolean | null;
}

interface Props {
  merchants: Merchant[];
  cart: CartItem[];
  search: string;
  onUpdateCart: (cart: CartItem[]) => void;
  loadingMerchants: boolean;
  stickyTop: number;
  wallet?: React.ReactNode;
}

function money(value: number) {
  return value.toLocaleString("es-MX", { style: "currency", currency: "MXN" });
}

function isClosed(merchant: Merchant | undefined) {
  return !negocioAbierto(merchant);
}

// Sección del Súper: título, conteo, «Ver todo» y carrusel horizontal con flechas.
function SeccionCarrusel(props: { titulo: string; cantidad: number; onVerTodo: () => void; children: React.ReactNode }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [inicio, setInicio] = useState(true);
  const [fin, setFin] = useState(false);
  function medir() {
    const track = trackRef.current;
    if (!track) return;
    setInicio(track.scrollLeft <= 4);
    setFin(track.scrollLeft + track.clientWidth >= track.scrollWidth - 4);
  }
  useEffect(function () { medir(); }, [props.cantidad]);
  function mover(direccion: number) {
    const track = trackRef.current;
    if (track) track.scrollBy({ left: direccion * Math.max(160, track.clientWidth * 0.8), behavior: "smooth" });
  }
  const flecha: React.CSSProperties = { width: "36px", height: "36px", borderRadius: "999px", display: "grid", placeItems: "center", background: "var(--bg-card)", color: "var(--text-primary)", border: "1px solid var(--border-subtle)", boxShadow: "var(--shadow-soft)" };
  return (
    <section aria-label={props.titulo} aria-roledescription="carrusel" style={{ marginBottom: "22px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", marginBottom: "10px" }}>
        <div style={{ minWidth: 0 }}>
          <h3 style={{ fontSize: "18px", letterSpacing: "-.02em", lineHeight: 1.2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{props.titulo}</h3>
          <p style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "2px" }}>{props.cantidad} {props.cantidad === 1 ? "producto" : "productos"}</p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
          <button className="ce-press" onClick={props.onVerTodo} aria-label={"Ver todo " + props.titulo} style={{ minHeight: "36px", padding: "0 12px", borderRadius: "999px", fontSize: "12.5px", fontWeight: 800, color: "var(--color-green)", background: "var(--color-green-dim)" }}>Ver todo</button>
          {props.cantidad > 2 && <>
            <button className="ce-press" aria-label={"Anteriores de " + props.titulo} disabled={inicio} onClick={function () { mover(-1); }} style={{ ...flecha, opacity: inicio ? .4 : 1 }}><ChevronLeft size={17} /></button>
            <button className="ce-press" aria-label={"Siguientes de " + props.titulo} disabled={fin} onClick={function () { mover(1); }} style={{ ...flecha, opacity: fin ? .4 : 1 }}><ChevronRight size={17} /></button>
          </>}
        </div>
      </div>
      <div ref={trackRef} className="ce-carousel" onScroll={medir} style={{ alignItems: "stretch" }}>
        {props.children}
      </div>
    </section>
  );
}

export default function SuperCatalog(props: Props) {
  const [products, setProducts] = useState<Product[]>([]);
  const [category, setCategory] = useState("Todos");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [detail, setDetail] = useState<Product | null>(null);
  const [notice, setNotice] = useState("");
  const [adding, setAdding] = useState(false);
  const [slide, setSlide] = useState(0);
  const [toast, setToast] = useState("");
  const carouselRef = useRef<HTMLDivElement>(null);
  const addingRef = useRef(false);
  const mountedRef = useRef(true);
  const latestProps = useRef(props);
  latestProps.current = props;
  const modalRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const merchantIds = props.merchants.map(function (merchant) { return merchant.id; }).sort().join(",");
  const accents = ["var(--color-green)", "var(--color-yellow)", "var(--color-red)", "var(--color-blue)"];

  useEffect(function () {
    let active = true;
    mountedRef.current = true;
    async function load() {
      setLoading(true);
      setError("");
      setProducts([]);
      if (!merchantIds) { setLoading(false); return; }
      try {
        const all: Product[] = [];
        for (let offset = 0; ; offset += 500) {
          const { data, error: queryError } = await supabase.from("products")
            .select("id,merchant_id,name,description,price,image_url,category,is_available,is_featured")
            .in("merchant_id", merchantIds.split(","))
            .eq("is_available", true).order("name").order("id").range(offset, offset + 499);
          if (!active) return;
          if (queryError) throw queryError;
          all.push(...(data ?? []));
          if ((data ?? []).length < 500) break;
        }
        if (active) setProducts(all);
      } catch {
        if (active) setError("No pude cargar los productos de Changui Súper. Intenta de nuevo.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return function () { active = false; mountedRef.current = false; };
  }, [merchantIds, retry]);

  useEffect(function () {
    if (!detail) return;
    openerRef.current = document.activeElement as HTMLElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    modalRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setDetail(null);
      if (event.key !== "Tab") return;
      const buttons = Array.from(modalRef.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
    document.addEventListener("keydown", onKey);
    return function () {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      openerRef.current?.focus();
    };
  }, [detail?.id]);

  useEffect(function () {
    if (!notice || detail) return;
    setToast(notice);
    const timer = window.setTimeout(function () { setToast(""); }, 3200);
    return function () { window.clearTimeout(timer); };
  }, [notice, detail]);

  async function add(product: Product) {
    if (!tienePrecioConfirmado(product.price)) { setNotice(PRECIO_POR_CONFIRMAR + ": este producto aún no se puede pedir."); return; }
    if (addingRef.current) return;
    addingRef.current = true;
    setAdding(true);
    setNotice("");
    try {
      const { data, error: queryError } = await supabase.from("products")
        .select("id,merchant_id,name,description,price,image_url,category,is_available")
        .eq("id", product.id).maybeSingle();
      if (!mountedRef.current) return;
      if (queryError || !data) throw new Error("No pude comprobar el producto. Intenta de nuevo.");
      if (!data.is_available) throw new Error("Este producto ya no está disponible.");
      const price = Number(data.price);
      if (!tienePrecioConfirmado(data.price)) {
        setProducts(function (previous) { return previous.map(function (item) { return item.id === product.id ? data : item; }); });
        if (detail?.id === product.id) setDetail(data);
        throw new Error(PRECIO_POR_CONFIRMAR + ": este producto aún no se puede pedir.");
      }
      if (price !== Number(product.price)) {
        setProducts(function (previous) { return previous.map(function (item) { return item.id === product.id ? data : item; }); });
        if (detail?.id === product.id) setDetail(data);
        throw new Error("El precio cambió a " + money(price) + ". Revísalo y vuelve a agregar si estás de acuerdo.");
      }
      const currentCart = latestProps.current.cart;
      const merchant = latestProps.current.merchants.find(function (item) { return item.id === data.merchant_id; });
      if (!merchant) throw new Error("No pude identificar el negocio de este producto.");
      if (isClosed(merchant)) throw new Error("El negocio está cerrado por ahora. No agregué el producto.");
      const existing = currentCart.find(function (item) { return item.id === product.id; });
      if (!existing && new Set(currentCart.map(function (item) { return item.negocio_id; })).size >= 4 &&
          !currentCart.some(function (item) { return item.negocio_id === merchant.id; })) {
        throw new Error("Puedes pedir a un máximo de 4 negocios por carrito.");
      }
      latestProps.current.onUpdateCart(existing
        ? currentCart.map(function (item) { return item.id === product.id ? { ...item, precio: price, cantidad: item.cantidad + 1 } : item; })
        : [...currentCart, { id: product.id, nombre: data.name, precio: price, cantidad: 1,
          negocio: merchant.name, negocio_id: merchant.id, phone_number: merchant.phone_number ?? "522223339999", tipo: "producto" }]);
      setNotice("Agregaste " + data.name + " al carrito.");
      setDetail(null);
    } catch (cause: any) {
      setNotice(cause.message ?? "No pude agregar el producto.");
    } finally {
      addingRef.current = false;
      setAdding(false);
    }
  }

  const categories = ["Todos", ...Array.from(new Set(products.map(function (product) { return product.category?.trim() || "Otros"; })))];
  const filtered = products.filter(function (product) {
    return (category === "Todos" || (product.category?.trim() || "Otros") === category) &&
      product.name.toLocaleLowerCase("es").includes(props.search.trim().toLocaleLowerCase("es"));
  });
  const detailClosed = detail ? isClosed(props.merchants.find(function (merchant) { return merchant.id === detail.merchant_id; })) : false;
  const buttonStyle: React.CSSProperties = { padding: "14px 16px", minHeight: "48px", borderRadius: "16px", background: "var(--color-green)", color: "#fff", fontWeight: 800 };

  // Escaparate: los marcados como destacados; si no hay suficientes, la primera
  // foto de cada pasillo. Solo elige qué mostrar: no cambia datos ni precios.
  const destacados = (function () {
    const conFoto = products.filter(function (product) { return parseImageUrls(product.image_url).length > 0 && tienePrecioConfirmado(product.price); });
    const marcados = conFoto.filter(function (product) { return !!product.is_featured; });
    if (marcados.length >= 3) return marcados.slice(0, 10);
    const vistos = new Set<string>();
    const porPasillo: Product[] = [];
    conFoto.forEach(function (product) {
      const pasillo = product.category?.trim() || "Otros";
      if (vistos.has(pasillo) || porPasillo.length >= 10) return;
      vistos.add(pasillo);
      porPasillo.push(product);
    });
    return marcados.concat(porPasillo.filter(function (product) { return !product.is_featured; })).slice(0, 10);
  })();
  const vistaSecciones = category === "Todos" && !props.search.trim();
  const secciones = categories.slice(1).map(function (pasillo) {
    return { pasillo: pasillo, productos: filtered.filter(function (product) { return (product.category?.trim() || "Otros") === pasillo; }) };
  }).filter(function (seccion) { return seccion.productos.length > 0; });
  function abrirCategoria(pasillo: string) {
    setCategory(pasillo);
    requestAnimationFrame(function () { scrollToSectionHeading("super-products-heading"); });
  }
  const mostrarEscaparate = !loading && !error && category === "Todos" && !props.search.trim() && destacados.length > 1;

  function irASlide(index: number) {
    const track = carouselRef.current;
    if (!track) return;
    const total = track.children.length;
    const destino = Math.max(0, Math.min(total - 1, index));
    const child = track.children[destino] as HTMLElement | undefined;
    if (child) track.scrollTo({ left: child.offsetLeft - 16, behavior: "smooth" });
    setSlide(destino);
  }
  function alDeslizar() {
    const track = carouselRef.current;
    const first = track?.children[0] as HTMLElement | undefined;
    if (!track || !first) return;
    const paso = first.offsetWidth + 12;
    const index = Math.round(track.scrollLeft / paso);
    if (index !== slide) setSlide(index);
  }

  const flecha: React.CSSProperties = { width: "40px", height: "40px", borderRadius: "999px", display: "grid", placeItems: "center", background: "var(--bg-card)", color: "var(--text-primary)", border: "1px solid var(--border-subtle)", boxShadow: "var(--shadow-soft)" };
  const fondoFoto = "var(--ce-photo-bg, #F6F7F8)";

  function tarjetaProducto(product: Product, ancho?: string) {
    const photos = parseImageUrls(product.image_url);
    const closed = isClosed(props.merchants.find(function (merchant) { return merchant.id === product.merchant_id; }));
    const priced = tienePrecioConfirmado(product.price);
    return <article key={product.id} className="ce-card-press" style={{ ...(ancho ? { width: ancho } : {}), background: "var(--bg-card)", borderRadius: "20px", overflow: "hidden", border: "1px solid var(--border-subtle)", boxShadow: "var(--shadow-soft)", display: "flex", flexDirection: "column" }}>
      <button aria-label={"Ver " + product.name} onClick={function () { setDetail(product); }} style={{ width: "100%", textAlign: "left", color: "var(--text-primary)" }}>
        <div style={{ aspectRatio: "1 / 1", background: fondoFoto, display: "grid", placeItems: "center", fontSize: "46px", padding: photos.length > 0 ? "8px" : 0 }}>
          {photos.length > 0 ? <SmartImg src={photos[0]} alt={product.name} fit="contain" fallback={<span aria-label="Sin fotografía" role="img" style={{ color: "var(--color-green)", opacity: .5 }}><Icono e="🛒" size={40} strokeWidth={1.8} /></span>} /> : <span aria-label="Sin fotografía" role="img" style={{ color: "var(--color-green)", opacity: .5 }}><Icono e="🛒" size={40} strokeWidth={1.8} /></span>}
        </div>
        <h3 style={{ padding: "12px 12px 0", fontSize: "14px", lineHeight: 1.35, fontWeight: 700, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", minHeight: "calc(14px * 1.35 * 2 + 12px)" }}>{product.name}</h3>
        {closed && <p style={{ padding: "4px 12px 0", fontSize: "11px", color: "var(--text-secondary)" }}>Cerrado por ahora</p>}
      </button>
      <div style={{ marginTop: "auto", display: "flex", gap: "6px", justifyContent: "space-between", alignItems: "center", padding: "10px 12px 12px" }}>
        {priced ? <strong className="ce-price" style={{ fontSize: "16px", fontWeight: 800 }}>{money(Number(product.price))}</strong> :
          <span style={{ fontSize: "12px", fontWeight: 800, color: "var(--text-secondary)", lineHeight: 1.3 }}>{PRECIO_POR_CONFIRMAR}</span>}
        {priced && <button className="ce-press" disabled={adding || closed} aria-label={"Agregar " + product.name + " al carrito"} onClick={function () { void add(product); }} style={{ width: "44px", height: "44px", flexShrink: 0, borderRadius: "14px", display: "grid", placeItems: "center", cursor: closed || adding ? "not-allowed" : "pointer", background: closed ? "var(--border-medium)" : "var(--color-green)", color: closed ? "var(--text-secondary)" : "#fff", boxShadow: closed ? "none" : "0 6px 14px rgba(22,163,74,.28)" }}><Plus size={20} /></button>}
      </div>
    </article>;
  }

  return (
    <section aria-label="Catálogo de Changui Súper" style={{ padding: "18px 16px 45px" }}>
      <div style={{ background: "linear-gradient(125deg,#138548,#087f8c)", padding: "22px 22px 20px", borderRadius: "24px", color: "#fff", position: "relative", overflow: "hidden", boxShadow: "0 10px 28px rgba(8,127,140,.22)" }}>
        <div aria-hidden="true" style={{ position: "absolute", right: "-40px", top: "-50px", width: "190px", height: "190px", borderRadius: "50%", background: "radial-gradient(circle, rgba(255,223,105,.28), transparent 70%)" }} />
        <span style={{ fontSize: "10px", textTransform: "uppercase", letterSpacing: ".16em", fontWeight: 800, color: "#ffdf69" }}>Tu súper, sin vueltas</span>
        <h1 style={{ margin: "8px 0 6px", fontSize: "28px", letterSpacing: "-.04em", lineHeight: 1.1 }}>Changui Súper</h1>
        <p style={{ fontSize: "13.5px", lineHeight: 1.55, maxWidth: "270px", opacity: .92 }}>Elige tus productos aquí. Nosotros te los acercamos.</p>
        <div aria-hidden="true" style={{ display: "flex", gap: "6px", marginTop: "16px" }}>
          {accents.map(function (color) { return <span key={color} style={{ width: "32px", height: "5px", borderRadius: "8px", background: color }} />; })}
        </div>
      </div>

      {mostrarEscaparate && <section aria-roledescription="carrusel" aria-label="Destacados del Súper" style={{ marginTop: "22px" }}>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: "12px", marginBottom: "12px" }}>
          <div>
            <p style={{ fontSize: "10.5px", fontWeight: 800, letterSpacing: ".14em", textTransform: "uppercase", color: "var(--color-green)" }}>Uno de cada pasillo</p>
            <h2 style={{ fontSize: "20px", letterSpacing: "-.03em", marginTop: "3px" }}>Destacados del Súper</h2>
          </div>
          <div style={{ display: "flex", gap: "8px" }}>
            <button className="ce-press" aria-label="Destacado anterior" disabled={slide <= 0} onClick={function () { irASlide(slide - 1); }} style={{ ...flecha, opacity: slide <= 0 ? .4 : 1 }}><ChevronLeft size={18} /></button>
            <button className="ce-press" aria-label="Siguiente destacado" disabled={slide >= destacados.length - 1} onClick={function () { irASlide(slide + 1); }} style={{ ...flecha, opacity: slide >= destacados.length - 1 ? .4 : 1 }}><ChevronRight size={18} /></button>
          </div>
        </div>
        <div ref={carouselRef} className="ce-carousel" onScroll={alDeslizar} style={{ position: "relative" }}>
          {destacados.map(function (product, index) {
            const closed = isClosed(props.merchants.find(function (merchant) { return merchant.id === product.merchant_id; }));
            return <article key={product.id} aria-roledescription="diapositiva" aria-label={(index + 1) + " de " + destacados.length + ": " + product.name} className="ce-card-press" style={{ width: "calc(100% - 52px)", maxWidth: "360px", display: "grid", gridTemplateColumns: "128px 1fr", borderRadius: "22px", overflow: "hidden", background: "var(--bg-card)", border: "1px solid var(--border-subtle)", boxShadow: "var(--shadow-soft)" }}>
              <button aria-label={"Ver " + product.name} onClick={function () { setDetail(product); }} style={{ height: "152px", background: fondoFoto, padding: "10px" }}>
                <SmartImg src={parseImageUrls(product.image_url)[0]} alt={product.name} fit="contain" eager={index < 2} fallback={<span style={{ color: "var(--color-green)", opacity: .5 }}><Icono e="🛒" size={34} strokeWidth={1.8} /></span>} />
              </button>
              <div style={{ padding: "14px 14px 14px 12px", display: "flex", flexDirection: "column", minWidth: 0 }}>
                <span style={{ fontSize: "10px", fontWeight: 800, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--text-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{product.category?.trim() || "Otros"}</span>
                <h3 style={{ fontSize: "15px", lineHeight: 1.3, marginTop: "4px", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{product.name}</h3>
                <div style={{ marginTop: "auto", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                  <strong className="ce-price" style={{ fontSize: "17px" }}>{money(Number(product.price))}</strong>
                  <button className="ce-press" disabled={adding || closed} aria-label={"Agregar " + product.name + " al carrito"} onClick={function () { void add(product); }} style={{ width: "44px", height: "44px", borderRadius: "14px", display: "grid", placeItems: "center", background: closed ? "var(--border-medium)" : "var(--color-green)", color: closed ? "var(--text-secondary)" : "#fff", boxShadow: closed ? "none" : "0 6px 14px rgba(22,163,74,.3)", cursor: closed || adding ? "not-allowed" : "pointer" }}><Plus size={20} /></button>
                </div>
              </div>
            </article>;
          })}
        </div>
        <div role="group" aria-label="Elegir destacado" style={{ display: "flex", justifyContent: "center", gap: "2px", marginTop: "4px" }}>
          {destacados.map(function (product, index) {
            return <button key={product.id} aria-label={"Ir al destacado " + (index + 1)} aria-current={index === slide ? "true" : undefined} onClick={function () { irASlide(index); }} style={{ padding: "10px 3px", display: "grid", placeItems: "center" }}>
              <span style={{ display: "block", width: index === slide ? "20px" : "7px", height: "7px", borderRadius: "7px", background: index === slide ? "var(--color-yellow)" : "var(--border-medium)", transition: "width 260ms var(--ease-out), background 260ms ease" }} />
            </button>;
          })}
        </div>
      </section>}
      {props.wallet && <div style={{ margin: "0 -16px" }}>{props.wallet}</div>}

      {!loading && !error && <nav data-section-access-nav aria-label="Categorías de Changui Súper" style={{ position: "sticky", top: props.stickyTop, zIndex: 45, display: "flex", overflowX: "auto", gap: "8px", margin: "8px -16px 0", padding: "10px 16px", background: "var(--bg-nav)", backdropFilter: "blur(18px)", WebkitBackdropFilter: "blur(18px)", borderBottom: "1px solid var(--border-subtle)" }}>
        {categories.map(function (item) {
          const activo = item === category;
          return <button key={item} className="ce-press" aria-pressed={activo} onClick={function () {
            setCategory(item);
            requestAnimationFrame(function () { scrollToSectionHeading("super-products-heading"); });
          }} style={{ minHeight: "40px", padding: "0 16px", whiteSpace: "nowrap", borderRadius: "999px", border: "1px solid " + (activo ? "var(--color-green)" : "var(--border-subtle)"),
            background: activo ? "var(--color-green)" : "var(--bg-card)", color: activo ? "#fff" : "var(--text-primary)", fontWeight: activo ? 800 : 650, fontSize: "13px", boxShadow: activo ? "0 6px 14px rgba(22,163,74,.25)" : "none" }}>{item}</button>;
        })}
      </nav>}
      <h2 id="super-products-heading" style={{ fontSize: "21px", margin: "18px 0 4px", letterSpacing: "-.03em" }}>{category === "Todos" ? (vistaSecciones ? "Todo el Súper por pasillo" : "Todos los productos") : category}</h2>
      {!loading && !error && <p style={{ fontSize: "12.5px", color: "var(--text-muted)", marginBottom: "14px" }}>{filtered.length} {filtered.length === 1 ? "producto" : "productos"}{vistaSecciones ? " en " + secciones.length + (secciones.length === 1 ? " pasillo" : " pasillos") : ""}</p>}
      <p role="status" style={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" }}>{notice}</p>
      {loading || props.loadingMerchants ? <div role="status" aria-label="Cargando productos…" style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: "12px", marginTop: "14px" }}>
          {[0, 1, 2, 3, 4, 5].map(function (n) {
            return <div key={n} style={{ borderRadius: "20px", overflow: "hidden", background: "var(--bg-card)", border: "1px solid var(--border-subtle)" }}>
              <div className="ce-shimmer" style={{ aspectRatio: "1 / 1" }} />
              <div style={{ padding: "12px" }}>
                <div className="ce-shimmer" style={{ height: "12px", borderRadius: "6px", width: "85%" }} />
                <div className="ce-shimmer" style={{ height: "12px", borderRadius: "6px", width: "55%", marginTop: "8px" }} />
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "14px" }}>
                  <div className="ce-shimmer" style={{ height: "16px", borderRadius: "6px", width: "40%" }} />
                  <div className="ce-shimmer" style={{ width: "40px", height: "40px", borderRadius: "14px" }} />
                </div>
              </div>
            </div>;
          })}
        </div> : error ? <div role="alert"><p>{error}</p><button className="ce-press" onClick={function () { setRetry(retry + 1); }} style={{ ...buttonStyle, marginTop: "12px", display: "inline-flex", alignItems: "center", gap: "8px" }}><RefreshCw size={14} /> Reintentar</button></div> :
        filtered.length === 0 ? <p style={{ color: "var(--text-secondary)", lineHeight: 1.6 }}>No hay productos disponibles para esta selección.</p> :
          vistaSecciones ? <div>
            {secciones.map(function (seccion) {
              return <SeccionCarrusel key={seccion.pasillo} titulo={seccion.pasillo} cantidad={seccion.productos.length} onVerTodo={function () { abrirCategoria(seccion.pasillo); }}>
                {seccion.productos.map(function (product) { return tarjetaProducto(product, "clamp(150px, 42vw, 190px)"); })}
              </SeccionCarrusel>;
            })}
          </div> :
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: "12px" }}>
            {filtered.map(function (product) { return tarjetaProducto(product); })}
          </div>}
      {toast && !detail && <div aria-hidden="true" style={{ position: "fixed", left: 0, right: 0, bottom: "calc(150px + env(safe-area-inset-bottom))", zIndex: 240, display: "flex", justifyContent: "center", padding: "0 16px", pointerEvents: "none" }}>
        <div className="fade-in" style={{ maxWidth: "100%", padding: "12px 16px", borderRadius: "14px", background: "rgba(17,24,39,.94)", color: "#fff", fontSize: "13px", fontWeight: 650, boxShadow: "var(--shadow-lift)" }}>{toast}</div>
      </div>}
      {detail && <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.55)", zIndex: 250, display: "flex", alignItems: "flex-end", justifyContent: "center", padding: "12px" }} onClick={function (event) { if (event.target === event.currentTarget) setDetail(null); }}>
        <div ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="super-detail-name" style={{ width: "100%", maxWidth: "460px", maxHeight: "85dvh", overflowY: "auto", padding: "20px", background: "var(--bg-card)", borderRadius: "24px" }}>
          <button aria-label="Cerrar detalle de producto" onClick={function () { setDetail(null); }} style={{ display: "block", marginLeft: "auto", padding: "10px", color: "var(--text-primary)" }}><X size={20} /></button>
          <ProductImageCarousel key={detail.id} urls={parseImageUrls(detail.image_url)} alt={detail.name} />
          <h2 id="super-detail-name" style={{ fontSize: "23px" }}>{detail.name}</h2>
          <p style={{ color: "var(--text-secondary)", margin: "12px 0", lineHeight: 1.5 }}>{detail.description}</p>
          {tienePrecioConfirmado(detail.price) ? <>
            <p style={{ fontWeight: 850, fontSize: "23px", marginBottom: "16px" }}>{money(Number(detail.price))}</p>
            <p role="status" style={{ fontSize: "13px", marginBottom: "12px" }}>{notice}</p>
            <button disabled={adding || detailClosed} onClick={function () { void add(detail); }} style={{ ...buttonStyle, width: "100%", opacity: detailClosed ? .5 : 1 }}>{detailClosed ? "Cerrado por ahora" : adding ? "Revisando…" : "Agregar al carrito"}</button>
          </> : <>
            <p style={{ fontWeight: 850, fontSize: "19px", marginBottom: "8px" }}>{PRECIO_POR_CONFIRMAR}</p>
            <p role="status" style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: 1.5 }}>Este producto aún no tiene precio, por eso todavía no se puede agregar al carrito.</p>
          </>}
        </div>
      </div>}
    </section>
  );
}

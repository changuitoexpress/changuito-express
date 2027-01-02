/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React, { useEffect, useRef, useState } from "react";
import { Icono } from "./Icono";
import { Plus, X, ChevronLeft, ChevronRight } from "lucide-react";
import { supabase } from "../supabase";
import { parseImageUrls, ProductImageCarousel } from "../ChanguiShopping";
import { scrollToSectionHeading } from "../sectionScroll";
import type { Merchant, CartItem } from "../Dashboard";
import { tienePrecioConfirmado, PRECIO_POR_CONFIRMAR } from "../priceGuard";
import SmartImg from "./SmartImg";
import { Portada, useAparicion } from "./Changuito";
import { Fallo, Vacio } from "./Mundo";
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
  const [seccionRef, entrada] = useAparicion<HTMLElement>();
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
  const flecha: React.CSSProperties = { width: "44px", height: "44px", borderRadius: "999px", placeItems: "center", background: "var(--bg-card)", color: "var(--text-primary)", border: "1px solid var(--border-subtle)", boxShadow: "var(--shadow-soft)" };
  return (
    <section ref={seccionRef} aria-label={props.titulo} aria-roledescription="carrusel" style={{ marginBottom: "26px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", marginBottom: "10px" }}>
        <div style={{ minWidth: 0 }}>
          <h3 className="ce-display" style={{ fontSize: "clamp(18px, 5.4vw, 22px)" }}>{props.titulo}</h3>
          <p style={{ fontSize: "14px", color: "var(--text-muted)", marginTop: "2px" }}>{props.cantidad} {props.cantidad === 1 ? "producto" : "productos"}</p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
          <button className="ce-press" onClick={props.onVerTodo} aria-label={"Ver todo " + props.titulo} style={{ minHeight: "44px", padding: "0 14px", borderRadius: "999px", fontSize: "14px", fontWeight: 800, color: "var(--tinta-verde)", background: "var(--color-green-dim)" }}>Ver todo</button>
          {props.cantidad > 2 && <>
            <button className="ce-press ce-flecha" aria-label={"Anteriores de " + props.titulo} disabled={inicio} onClick={function () { mover(-1); }} style={{ ...flecha, opacity: inicio ? .4 : 1 }}><ChevronLeft size={17} /></button>
            <button className="ce-press ce-flecha" aria-label={"Siguientes de " + props.titulo} disabled={fin} onClick={function () { mover(1); }} style={{ ...flecha, opacity: fin ? .4 : 1 }}><ChevronRight size={17} /></button>
          </>}
        </div>
      </div>
      <div ref={trackRef} className={"ce-carousel " + entrada} onScroll={medir} style={{ alignItems: "stretch" }}>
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
  const buttonStyle: React.CSSProperties = { padding: "14px 16px", minHeight: "48px", borderRadius: "16px", background: "var(--boton-verde)", color: "#fff", fontWeight: 800 };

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
  // Mientras alguien busca, la portada y el monedero dejan su lugar a los resultados.
  const buscando = props.search.trim() !== "";
  const yaEntro = useRef(false); // Al borrar una búsqueda, la portada vuelve sin repetir su acto.
  if (buscando) yaEntro.current = true;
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

  const flecha: React.CSSProperties = { width: "44px", height: "44px", borderRadius: "999px", display: "grid", placeItems: "center", background: "var(--bg-card)", color: "var(--text-primary)", border: "1px solid var(--border-subtle)", boxShadow: "var(--shadow-soft)" };
  // Las fotos del catálogo traen fondo blanco: sobre blanco no se les ve marco.
  function fondoFoto(product: Product) {
    if (parseImageUrls(product.image_url).length === 0) return { background: "var(--ce-photo-bg)" } as React.CSSProperties;
    return { background: "#ffffff", "--shimmer-a": "#eef0f2", "--shimmer-b": "#f8f9fa" } as React.CSSProperties;
  }

  function tarjetaProducto(product: Product, ancho?: string) {
    const photos = parseImageUrls(product.image_url);
    const closed = isClosed(props.merchants.find(function (merchant) { return merchant.id === product.merchant_id; }));
    const priced = tienePrecioConfirmado(product.price);
    return <article key={product.id} className="ce-card-press" style={{ ...(ancho ? { width: ancho } : {}), background: "var(--bg-card)", borderRadius: "24px", overflow: "hidden", border: "1px solid var(--border-subtle)", boxShadow: "var(--shadow-soft)", display: "flex", flexDirection: "column" }}>
      <button aria-label={"Ver " + product.name} onClick={function () { setDetail(product); }} style={{ width: "100%", textAlign: "left", color: "var(--text-primary)" }}>
        <div style={{ position: "relative", aspectRatio: "1 / 1", ...fondoFoto(product), display: "grid", placeItems: "center", fontSize: "46px", padding: photos.length > 0 ? "8px" : 0 }}>
          {photos.length > 0 ? <SmartImg src={photos[0]} alt={product.name} fit="contain" fallback={<span aria-label="Sin fotografía" role="img" style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "#14784A", background: "#F6C62F" }}><Icono e="🛒" size={52} strokeWidth={1.7} /></span>} /> : <span aria-label="Sin fotografía" role="img" style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "#14784A", background: "#F6C62F" }}><Icono e="🛒" size={52} strokeWidth={1.7} /></span>}
        </div>
        <h3 style={{ padding: "12px 12px 0", fontSize: "14px", lineHeight: 1.35, fontWeight: 700, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", minHeight: "calc(14px * 1.35 * 2 + 12px)" }}>{product.name}</h3>
        {closed && <p style={{ padding: "4px 12px 0", fontSize: "14px", color: "var(--text-secondary)" }}>Cerrado por ahora</p>}
      </button>
      <div style={{ marginTop: "auto", display: "flex", gap: "6px", justifyContent: "space-between", alignItems: "center", padding: "10px 12px 12px" }}>
        {priced ? <strong className="ce-price" style={{ fontSize: "17px", fontWeight: 900 }}>{money(Number(product.price))}</strong> :
          <span style={{ fontSize: "14px", fontWeight: 800, color: "var(--text-secondary)", lineHeight: 1.3 }}>{PRECIO_POR_CONFIRMAR}</span>}
        {priced && <button className="ce-press" disabled={adding || closed} aria-label={"Agregar " + product.name + " al carrito"} onClick={function () { void add(product); }} style={{ width: "44px", height: "44px", flexShrink: 0, borderRadius: "50%", display: "grid", placeItems: "center", cursor: closed || adding ? "not-allowed" : "pointer", background: closed ? "var(--border-medium)" : "var(--ce-verde)", color: closed ? "var(--text-secondary)" : "#fff", boxShadow: closed ? "none" : "0 6px 14px rgba(20,120,74,.28)" }}><Plus size={20} /></button>}
      </div>
    </article>;
  }

  return (
    <section aria-label="Catálogo de Changui Súper" style={{ padding: "18px 16px 45px" }}>
      {!buscando && <div style={{ margin: "-20px -16px 0" }}>
        <Portada como="h1" pieza="super" etiqueta="Tu súper, sin vueltas" titulo="Changui Súper" texto="Elige y te lo llevamos a tu puerta." sinActo={yaEntro.current} />
      </div>}

      {mostrarEscaparate && <section aria-roledescription="carrusel" aria-label="Destacados del Súper" style={{ marginTop: "24px" }}>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: "12px", marginBottom: "12px" }}>
          <div>
            <h2 className="ce-display" style={{ fontSize: "clamp(19px, 6vw, 25px)" }}>Destacados del Súper</h2>
            <p style={{ fontSize: "14px", color: "var(--text-secondary)", marginTop: "3px" }}>Uno de cada pasillo</p>
          </div>
          <div style={{ display: "flex", gap: "8px" }}>
            <button className="ce-press" aria-label="Destacado anterior" disabled={slide <= 0} onClick={function () { irASlide(slide - 1); }} style={{ ...flecha, opacity: slide <= 0 ? .4 : 1 }}><ChevronLeft size={18} /></button>
            <button className="ce-press" aria-label="Siguiente destacado" disabled={slide >= destacados.length - 1} onClick={function () { irASlide(slide + 1); }} style={{ ...flecha, opacity: slide >= destacados.length - 1 ? .4 : 1 }}><ChevronRight size={18} /></button>
          </div>
        </div>
        <div ref={carouselRef} className="ce-carousel ce-cascada ce-de-lado" onScroll={alDeslizar} style={{ position: "relative" }}>
          {destacados.map(function (product, index) {
            const closed = isClosed(props.merchants.find(function (merchant) { return merchant.id === product.merchant_id; }));
            return <article key={product.id} aria-roledescription="diapositiva" aria-label={(index + 1) + " de " + destacados.length + ": " + product.name} className="ce-card-press" style={{ width: "calc(100% - 52px)", maxWidth: "360px", display: "grid", gridTemplateColumns: "clamp(104px, 35vw, 138px) 1fr", borderRadius: "26px", overflow: "hidden", background: "var(--bg-card)", border: "1px solid var(--border-subtle)", boxShadow: "var(--shadow-soft)" }}>
              <button aria-label={"Ver " + product.name} onClick={function () { setDetail(product); }} style={{ height: "172px", ...fondoFoto(product), padding: "10px" }}>
                <SmartImg src={parseImageUrls(product.image_url)[0]} alt={product.name} fit="contain" eager={index < 2} fallback={<span style={{ color: "var(--tinta-verde)" }}><Icono e="🛒" size={34} strokeWidth={1.8} /></span>} />
              </button>
              <div style={{ padding: "14px 14px 14px 12px", display: "flex", flexDirection: "column", minWidth: 0 }}>
                <span style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-secondary)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{product.category?.trim() || "Otros"}</span>
                <h3 style={{ fontSize: "16px", lineHeight: 1.3, marginTop: "4px", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{product.name}</h3>
                <div style={{ marginTop: "auto", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                  <strong className="ce-price" style={{ fontSize: "20px", fontWeight: 900 }}>{money(Number(product.price))}</strong>
                  <button className="ce-press" disabled={adding || closed} aria-label={"Agregar " + product.name + " al carrito"} onClick={function () { void add(product); }} style={{ width: "48px", height: "48px", flexShrink: 0, borderRadius: "50%", display: "grid", placeItems: "center", background: closed ? "var(--border-medium)" : "var(--ce-verde)", color: closed ? "var(--text-secondary)" : "#fff", boxShadow: closed ? "none" : "0 8px 16px rgba(20,120,74,.32)", cursor: closed || adding ? "not-allowed" : "pointer" }}><Plus size={20} /></button>
                </div>
              </div>
            </article>;
          })}
        </div>
        <div aria-hidden="true" style={{ display: "flex", justifyContent: "center", gap: "6px", margin: "12px 0 6px" }}>
          {destacados.map(function (product, index) {
            return <span key={product.id} style={{ width: index === slide ? "20px" : "7px", height: "7px", borderRadius: "7px", background: index === slide ? "var(--sec-letra, var(--tinta-verde))" : "var(--border-medium)", transition: "width 260ms var(--ease-out)" }} />;
          })}
        </div>
      </section>}
      {!buscando && props.wallet && <div style={{ margin: "0 -16px" }}>{props.wallet}</div>}

      {!loading && !error && <nav data-section-access-nav aria-label="Categorías de Changui Súper" style={{ position: "sticky", top: props.stickyTop, zIndex: 45, display: "flex", overflowX: "auto", gap: "8px", margin: "8px -16px 0", padding: "10px 16px", background: "var(--bg-nav)", backdropFilter: "blur(18px)", WebkitBackdropFilter: "blur(18px)", borderBottom: "1px solid var(--border-subtle)" }}>
        {categories.map(function (item) {
          const activo = item === category;
          return <button key={item} className="ce-press" aria-pressed={activo} onClick={function () {
            setCategory(item);
            requestAnimationFrame(function () { scrollToSectionHeading("super-products-heading"); });
          }} style={{ minHeight: "44px", padding: "0 16px", whiteSpace: "nowrap", borderRadius: "999px", border: "1px solid " + (activo ? "var(--ce-verde)" : "var(--border-subtle)"),
            background: activo ? "var(--ce-verde)" : "var(--bg-card)", color: activo ? "#fff" : "var(--text-primary)", fontWeight: activo ? 800 : 650, fontSize: "14px", boxShadow: activo ? "0 6px 14px rgba(20,120,74,.25)" : "none" }}>{item}</button>;
        })}
      </nav>}
      <h2 id="super-products-heading" className="ce-display" style={{ fontSize: "30px", margin: "22px 0 5px" }}>{category === "Todos" ? (vistaSecciones ? "Todo el Súper por pasillo" : "Todos los productos") : category}</h2>
      {!loading && !error && <p style={{ fontSize: "14px", color: "var(--text-muted)", marginBottom: "14px" }}>{filtered.length} {filtered.length === 1 ? "producto" : "productos"}{vistaSecciones ? " en " + secciones.length + (secciones.length === 1 ? " pasillo" : " pasillos") : ""}</p>}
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
        </div> : error ? <Fallo que="los productos" onReintentar={function () { setRetry(retry + 1); }} /> :
        filtered.length === 0 ? <Vacio titulo="Sin productos aquí" texto="No hay productos disponibles para esta selección. Prueba con otra palabra o pasillo." /> :
          vistaSecciones ? <div>
            {secciones.map(function (seccion) {
              return <SeccionCarrusel key={seccion.pasillo} titulo={seccion.pasillo} cantidad={seccion.productos.length} onVerTodo={function () { abrirCategoria(seccion.pasillo); }}>
                {seccion.productos.map(function (product) { return tarjetaProducto(product, "clamp(150px, 42vw, 190px)"); })}
              </SeccionCarrusel>;
            })}
          </div> :
          <div key={category} className="ce-cascada" style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: "12px" }}>
            {filtered.map(function (product) { return tarjetaProducto(product); })}
          </div>}
      {toast && !detail && <div aria-hidden="true" style={{ position: "fixed", left: 0, right: 0, bottom: "calc(150px + env(safe-area-inset-bottom))", zIndex: 240, display: "flex", justifyContent: "center", padding: "0 16px", pointerEvents: "none" }}>
        <div className="fade-in" style={{ maxWidth: "100%", padding: "12px 16px", borderRadius: "14px", background: "rgba(17,24,39,.94)", color: "#fff", fontSize: "14px", fontWeight: 650, boxShadow: "var(--shadow-lift)" }}>{toast}</div>
      </div>}
      {detail && <div className="ce-velo" style={{ position: "fixed", inset: 0, background: "rgba(8,24,16,.6)", zIndex: 250, display: "flex", alignItems: "flex-end", justifyContent: "center", padding: 0 }} onClick={function (event) { if (event.target === event.currentTarget) setDetail(null); }}>
        <div ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="super-detail-name" className="ce-hoja" style={{ width: "100%", maxWidth: "480px", maxHeight: "92dvh", overflowY: "auto", padding: "20px 20px 0", background: "var(--bg-card)", borderRadius: "28px 28px 0 0" }}>
          <button aria-label="Cerrar detalle de producto" onClick={function () { setDetail(null); }} className="mu-cerrar"><X size={20} /></button>
          <ProductImageCarousel key={detail.id} urls={parseImageUrls(detail.image_url)} alt={detail.name} />
          <h2 id="super-detail-name" className="ce-display" style={{ fontSize: "28px" }}>{detail.name}</h2>
          <p style={{ color: "var(--text-secondary)", margin: "12px 0", lineHeight: 1.5 }}>{detail.description}</p>
          {tienePrecioConfirmado(detail.price) ? <>
            <div className="ce-pie">
            <p style={{ fontWeight: 850, fontSize: "28px", lineHeight: 1, marginBottom: "12px" }}>{money(Number(detail.price))}</p>
            <p role="status" style={{ fontSize: "15px", fontWeight: 650, marginBottom: notice ? "12px" : 0 }}>{notice}</p>
            <button disabled={adding || detailClosed} onClick={function () { void add(detail); }} style={{ ...buttonStyle, width: "100%", minHeight: "56px", fontSize: "17px", background: detailClosed ? "var(--border-medium)" : "var(--boton-verde)", color: detailClosed ? "var(--text-primary)" : "#ffffff" }}>{detailClosed ? "Cerrado por ahora" : adding ? "Revisando…" : "Agregar al carrito"}</button>
            </div>
          </> : <>
            <p style={{ fontWeight: 850, fontSize: "19px", marginBottom: "8px" }}>{PRECIO_POR_CONFIRMAR}</p>
            <p role="status" style={{ fontSize: "14px", color: "var(--text-secondary)", lineHeight: 1.5, paddingBottom: "28px" }}>Este producto aún no tiene precio, por eso todavía no se puede agregar al carrito.</p>
          </>}
        </div>
      </div>}
    </section>
  );
}

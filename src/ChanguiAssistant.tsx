/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React, { useEffect, useRef, useState } from "react";
import { Icono } from "./components/Icono";
import { Check, Mic, MicOff, Send, Trash2, X } from "lucide-react";
import { supabase } from "./supabase";
import type { AppSession, Theme } from "./App";
import { tienePrecioConfirmado } from "./priceGuard";
import { esProductoOculto, salsasPorUnidad } from "./productOptions";
import { estadoHorario, type TurnoSemanal } from "./horarioNegocio";
import { readFormDraft, writeFormDraft } from "./formDrafts";
import { encargoDeUnaTienda, negociosNombrados } from "./detectarMandadito.js";
import { armarHistorial, armarPropuesta, avisoCerrados, avisoConservados, avisoFaltantes, conservarArmado, esCancelacion, esConfirmacion, haceUnaPregunta, negociosQueSuenan, prepararCatalogo, textoDelEncargo, type ItemPropuesta } from "./changuiBot.js";

interface Producto {
  id: string;
  merchant_id: string;
  name: string;
  price: number;
  is_available: boolean;
}

interface Negocio {
  id: string;
  name: string;
  phone_number?: string | null;
  category?: string | null;
  is_open?: boolean | null;
  horario_apertura?: string | null;
  horario_cierre?: string | null;
  horario_semanal?: TurnoSemanal[] | null;
}

interface Mensaje {
  id: string;
  rol: "user" | "bot";
  texto: string;
  hora: string;
}

interface Props {
  session: AppSession;
  theme: Theme;
  carritoGlobal: any[];
  onAddToCart: (items: ItemPropuesta[]) => void;
  onRemoveFromCart?: (id: string) => void;
  onMandaditoRequest?: (merchantId: string, text: string) => boolean;
  abierto: boolean;
  onCerrar: () => void;
}

interface RecognitionResultEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

function horaActual(): string {
  return new Date().toLocaleTimeString("es-MX", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function dinero(valor: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    maximumFractionDigits: 2,
  }).format(valor);
}

interface Catalogo {
  productos: Producto[];
  negocios: Negocio[];
}

const CAMPOS_NEGOCIO = "id, name, phone_number, category, is_open, horario_apertura, horario_cierre, horario_semanal";
const MAX_NEGOCIOS = 4;

const SIN_CATALOGO = "No me cargaron los menús. Revisa tu internet y vuelve a enviarlo; aquí abajo te dejé tu mensaje.";
const SIN_CONEXION = "Se me fue la señal. Revisa tu internet y vuelve a enviarlo; aquí abajo te dejé tu mensaje.";
const SATURADO = "Se me juntaron muchos pedidos. Dame un minuto y vuelve a enviarlo; aquí abajo te dejé tu mensaje.";
const TROPIEZO = "Me trabé tantito. Vuelve a enviarlo; aquí abajo te dejé tu mensaje.";

function sePuedeVender(producto: Producto): boolean {
  return producto.is_available && tienePrecioConfirmado(producto.price) && !esProductoOculto(producto.id);
}
function estadoDe(negocio: Negocio) {
  return estadoHorario(negocio);
}

// La plática se guarda en el celular un rato: si la persona sale a ver un menú o
// recarga la app, el pedido a medias sigue ahí. Se borra al cerrar sesión.
const PLATICA = "changuibot-platica";
const PLATICA_DURA_MS = 3 * 60 * 60 * 1000;
const MAX_GUARDADOS = 40;
interface Platica { guardada: number; mensajes: Mensaje[]; propuesta: ItemPropuesta[]; }
function leerPlatica(userId: string): Platica {
  const nada = { guardada: 0, mensajes: [], propuesta: [] };
  const leida = readFormDraft<Platica>(userId, PLATICA);
  if (!leida || !Array.isArray(leida.mensajes) || !Array.isArray(leida.propuesta)) return nada;
  return Date.now() - Number(leida.guardada) < PLATICA_DURA_MS ? leida : nada;
}

export default function ChanguiAssistant(props: Props) {
  const [platicaInicial] = useState(function () { return leerPlatica(props.session.user.id); });
  const [mensajes, setMensajes] = useState<Mensaje[]>(platicaInicial.mensajes);
  const [input, setInput] = useState("");
  const [cargando, setCargando] = useState(false);
  const [dictando, setDictando] = useState(false);
  const [catalogoCargando, setCatalogoCargando] = useState(false);
  const [propuesta, setPropuesta] = useState<ItemPropuesta[]>(platicaInicial.propuesta);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<any>(null);
  const confirmationLockRef = useRef(false);
  const mountedRef = useRef(true);
  const isDark = props.theme === "dark";

  // El catálogo se baja al abrir el chat, no al abrir la app. Si la señal falla,
  // se vuelve a intentar al reabrir el chat y al mandar cada mensaje.
  const catalogoRef = useRef<Catalogo | null>(null);
  const cargaRef = useRef<Promise<Catalogo | null> | null>(null);
  function asegurarCatalogo(): Promise<Catalogo | null> {
    if (catalogoRef.current) return Promise.resolve(catalogoRef.current);
    if (cargaRef.current) return cargaRef.current;
    setCatalogoCargando(true);
    const carga = Promise.all([
      supabase
        .from("products")
        .select("id, merchant_id, name, price, is_available")
        .eq("is_available", true)
        .limit(1000),
      supabase
        .from("merchants")
        .select(CAMPOS_NEGOCIO)
        .limit(300),
    ]).then(function ([productosResult, negociosResult]) {
      if (productosResult.error || negociosResult.error) return null;
      catalogoRef.current = {
        productos: (productosResult.data ?? []) as Producto[],
        negocios: (negociosResult.data ?? []) as Negocio[],
      };
      return catalogoRef.current;
    }).catch(function () {
      return null;
    }).then(function (catalogo) {
      cargaRef.current = null;
      if (mountedRef.current) setCatalogoCargando(false);
      return catalogo;
    });
    cargaRef.current = carga;
    return carga;
  }

  useEffect(function () {
    if (props.abierto) void asegurarCatalogo();
  }, [props.abierto]);

  useEffect(function () {
    mountedRef.current = true;
    return function () {
      mountedRef.current = false;
      recognitionRef.current?.stop?.();
    };
  }, []);

  useEffect(function () {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [mensajes, propuesta]);

  useEffect(function () {
    if (!mensajes.some(function (m) { return m.rol === "user"; })) return;
    writeFormDraft<Platica>(props.session.user.id, PLATICA, { guardada: Date.now(), mensajes: mensajes.slice(-MAX_GUARDADOS), propuesta });
  }, [mensajes, propuesta, props.session.user.id]);

  useEffect(function () {
    if (props.abierto && mensajes.length === 0) {
      setMensajes([
        {
          id: "bienvenida",
          rol: "bot",
          hora: horaActual(),
          texto: "¡Hola! Soy ChanguiBot, el asistente de Changuito. Dime qué necesitas, así como hablas. Puedes pedir de varios negocios en un solo mensaje y yo reparto cada cosa.",
        },
      ]);
      setTimeout(function () {
        inputRef.current?.focus();
      }, 250);
    }
  }, [props.abierto, mensajes.length]);

  useEffect(function () {
    if (!props.abierto) recognitionRef.current?.stop?.();
  }, [props.abierto]);

  function agregarMensajeBot(texto: string) {
    setMensajes(function (prev) {
      return [
        ...prev,
        { id: "b-" + Date.now(), rol: "bot", texto, hora: horaActual() },
      ];
    });
  }

  async function confirmarPropuesta() {
    if (propuesta.length === 0 || cargando || confirmationLockRef.current) return;
    confirmationLockRef.current = true;
    setCargando(true);
    let confirmado = false;
    try {
      const encargos = propuesta.filter(function (item) { return item.tipo === "mandadito"; });
      const conPrecio = propuesta.filter(function (item) { return item.tipo === "producto"; });
      const [{ data, error }, estadoActual] = await Promise.all([
        conPrecio.length === 0 ? { data: [], error: null } : supabase
          .from("products")
          .select("id, merchant_id, name, price, is_available")
          .in("id", conPrecio.map(function (item) { return item.id; })),
        supabase
          .from("merchants")
          .select(CAMPOS_NEGOCIO)
          .in("id", Array.from(new Set(propuesta.map(function (item) { return item.negocio_id; })))),
      ]);
      if (!mountedRef.current) return;
      // Si la señal falla aquí, se usa el horario que ya se había bajado.
      const negociosActuales = (estadoActual.data ?? []) as Negocio[];
      if (catalogoRef.current) {
        catalogoRef.current.negocios = catalogoRef.current.negocios.map(function (negocio) {
          return negociosActuales.find(function (n) { return n.id === negocio.id; }) ?? negocio;
        });
      }
      if (error || !data) throw new Error("No pude revisar los precios de ahorita. Toca Confirmar otra vez.");
      const latestProducts = new Map(data.map(function (producto) {
        return [String(producto.id), producto];
      }));
      const proposedIds = new Set(conPrecio.map(function (item) { return item.id; }));
      if (catalogoRef.current) {
        catalogoRef.current.productos = catalogoRef.current.productos.map(function (producto) {
          if (!proposedIds.has(producto.id)) return producto;
          const actual = latestProducts.get(producto.id);
          if (!actual) return { ...producto, is_available: false };
          const precioActual = Number(actual.price);
          return {
            ...producto,
            merchant_id: String(actual.merchant_id),
            name: actual.name,
            price: Number.isFinite(precioActual) && precioActual >= 0 ? precioActual : producto.price,
            is_available: Boolean(actual.is_available),
          };
        });
      }
      const actualizados: ItemPropuesta[] = [];
      let huboCambios = false;
      for (const item of conPrecio) {
        const actual = data.find(function (producto) {
          return String(producto.id) === item.id;
        });
        if (!actual?.is_available || String(actual.merchant_id) !== item.negocio_id) {
          huboCambios = true;
          continue;
        }
        const precio = Number(actual.price);
        if (!tienePrecioConfirmado(actual.price)) {
          huboCambios = true;
          continue;
        }
        if (precio !== item.precio || actual.name !== item.nombre) huboCambios = true;
        actualizados.push({ ...item, nombre: actual.name, precio });
      }
      // Pudo cerrar un negocio entre que se armó el pedido y se confirmó.
      const cerrados = new Map<string, { nombre: string; detalle: string }>();
      const vigentes = actualizados.concat(encargos).filter(function (item) {
        const negocio = catalogoRef.current?.negocios.find(function (n) { return String(n.id) === item.negocio_id; });
        const estado = negocio ? estadoDe(negocio) : { abierto: true, detalle: "" };
        if (!estado.abierto) cerrados.set(item.negocio_id, { nombre: item.negocio, detalle: estado.detalle });
        return estado.abierto;
      });
      if (cerrados.size > 0) {
        setPropuesta(vigentes);
        agregarMensajeBot(avisoCerrados(Array.from(cerrados.values())) + (vigentes.length > 0
          ? " Lo quité de tu pedido; revisa cómo quedó y vuelve a confirmar."
          : " No agregué nada. ¿Te busco otra opción?"));
        return;
      }
      if (huboCambios) {
        setPropuesta(vigentes);
        agregarMensajeBot(
          vigentes.length > 0
            ? "El menú cambió: ya puse los precios de ahorita y quité lo que se acabó. Revisa y vuelve a confirmar."
            : "Eso ya no está disponible y no agregué nada. ¿Te busco otra opción?",
        );
        return;
      }
      const cantidadNegocios = new Set(
        props.carritoGlobal.concat(vigentes).map(function (item) { return item.negocio_id; }),
      ).size;
      if (cantidadNegocios > MAX_NEGOCIOS) {
        throw new Error("En un pedido caben hasta 4 negocios. Dime cuál quitamos y te lo dejo listo.");
      }
      const ahora = Date.now();
      props.onAddToCart(vigentes.map(function (item) {
        return item.tipo === "mandadito" ? { ...item, id: item.negocio_id + "-" + ahora } : item;
      }));
      confirmado = true;
      setPropuesta([]);
      agregarMensajeBot(
        "Listo, ya está todo en tu carrito, cada cosa con su negocio. Ábrelo para ver el total y terminar tu pedido." +
          (vigentes.some(function (item) { return item.tipo === "producto" && salsasPorUnidad(item.id) > 0; }) ? " Ahí mismo eliges la salsa de tus alitas." : ""),
      );
    } catch (error: any) {
      agregarMensajeBot(error?.message ?? "No pude pasarlo al carrito. Toca Confirmar otra vez.");
    } finally {
      setCargando(false);
      if (!confirmado) confirmationLockRef.current = false;
    }
  }

  function abrirEncargo(tienda: Negocio, texto: string): boolean {
    if (!props.onMandaditoRequest?.(tienda.id, texto)) return false;
    // Queda escrito para cuando vuelva al chat, que se cierra al abrir el encargo.
    agregarMensajeBot("Te abrí el encargo de " + tienda.name + " con lo que me pediste. Revísalo y agrégalo al carrito.");
    return true;
  }

  async function enviarMensaje(textoOriginal?: string) {
    const texto = (textoOriginal ?? input).trim();
    if (!texto || cargando) return;
    recognitionRef.current?.stop?.();
    setInput("");
    const historial = armarHistorial(mensajes, propuesta, props.carritoGlobal);
    const ultimoDelBot = mensajes.filter(function (m) { return m.rol === "bot"; }).pop()?.texto ?? "";
    setMensajes(function (prev) {
      return [
        ...prev,
        { id: "u-" + Date.now(), rol: "user", texto, hora: horaActual() },
      ];
    });

    if (propuesta.length > 0 && esConfirmacion(texto, ultimoDelBot)) {
      await confirmarPropuesta();
      return;
    }
    if (propuesta.length > 0 && esCancelacion(texto)) {
      setPropuesta([]);
      agregarMensajeBot(
        "Va, borré el pedido. ¿Qué te traigo?",
      );
      return;
    }
    const catalogo = await asegurarCatalogo();
    if (!mountedRef.current) return;
    if (!catalogo) {
      // Se le regresa su texto para que no lo vuelva a escribir.
      setInput(texto);
      agregarMensajeBot(SIN_CATALOGO);
      return;
    }
    setCargando(true);
    try {
      const catalogoIA = prepararCatalogo({
        productos: catalogo.productos,
        negocios: catalogo.negocios,
        texto: mensajes.filter(function (m) { return m.rol === "user"; }).slice(-4).map(function (m) { return m.texto; }).concat(texto).join(" "),
        enPropuesta: propuesta.map(function (item) { return item.id; }),
        sePuedeVender,
        estadoDe,
      });
      const { data: authData, error: authError } = await supabase.auth.getSession();
      if (authError || !authData.session?.access_token) {
        throw new Error("Tu sesión no está disponible. Vuelve a entrar para usar ChanguiBot.");
      }
      const token = authData.session.access_token;
      const cuerpo = JSON.stringify({
        message: texto,
        history: historial,
        catalog: catalogoIA.catalog,
        draft: propuesta.map(function (item) {
          return { productId: catalogoIA.claveDe(item), quantity: item.cantidad };
        }),
      });
      function preguntar() {
        return fetch("/api/gemini-chat", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
          body: cuerpo,
        }).catch(function () { return null; });
      }
      let response = await preguntar();
      if (response?.status === 502) {
        // Un tropiezo del asistente casi siempre se arregla al segundo intento.
        await new Promise(function (listo) { setTimeout(listo, 1200); });
        response = await preguntar();
      }
      if (!mountedRef.current) return;
      const data = await response?.json().catch(function () { return null; });
      if (!response?.ok || !data) {
        const delaSesion = response && data?.error && response.status < 500 && response.status !== 429;
        if (!delaSesion) {
          // Sin asistente todavía se puede tomar un encargo que claramente es de una sola tienda.
          const tienda = propuesta.length === 0 ? encargoDeUnaTienda(texto, catalogo.negocios) : null;
          if (tienda && abrirEncargo(tienda, texto)) return;
        }
        setInput(texto);
        throw new Error(delaSesion ? data.error : response?.status === 429 ? SATURADO : response && data ? TROPIEZO : SIN_CONEXION);
      }

      const { items: recibidos, cerrados } = armarPropuesta(data, catalogoIA, estadoDe);
      const reply = String(data.reply ?? "").trim();
      const items = conservarArmado(propuesta, recibidos, cerrados, texto, reply);
      const nombrados = Array.from(new Set(
        negociosNombrados(texto, catalogo.negocios).concat(negociosQueSuenan(texto, catalogo.negocios, catalogo.productos)),
      ));
      const faltantes = recibidos.length === 0 ? "" : avisoFaltantes(nombrados, items, cerrados, reply, texto, props.carritoGlobal);
      if (propuesta.length === 0 && cerrados.length === 0 && !faltantes && !haceUnaPregunta(reply) && items.length === 1 && items[0].tipo === "mandadito") {
        // Un solo encargo: se abre su hoja, lista para revisar y agregar.
        const tienda = catalogoIA.negocioPorId.get(items[0].negocio_id);
        const suTexto = encargoDeUnaTienda(texto, catalogo.negocios) === tienda ? textoDelEncargo(texto, items[0].nombre) : items[0].nombre;
        if (tienda && abrirEncargo(tienda, suTexto)) return;
      }
      confirmationLockRef.current = false;
      setPropuesta(items);
      // Si el asistente no avisó que un negocio está cerrado, lo dice la app.
      const sinAvisar = cerrados.length > 0 && !/cerrad|no est[aá] (?:abiert|atendiendo)/i.test(reply);
      agregarMensajeBot([
        sinAvisar ? avisoCerrados(cerrados) : "",
        sinAvisar && recibidos.length === 0 ? "¿Te busco otra opción?" : reply,
        avisoConservados(items, recibidos),
        faltantes,
        new Set(props.carritoGlobal.concat(items).map(function (item) { return item.negocio_id; })).size > MAX_NEGOCIOS
          ? "Ojo: en un pedido caben hasta 4 negocios. Dime cuál dejamos fuera."
          : "",
      ].filter(Boolean).join(" ") || "¿Le cambio algo a tu pedido?");
    } catch (error: any) {
      agregarMensajeBot(
        error?.message ??
          TROPIEZO,
      );
    } finally {
      setCargando(false);
    }
  }

  function iniciarDictado() {
    if (dictando) {
      recognitionRef.current?.stop?.();
      return;
    }
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      agregarMensajeBot(
        "Este navegador no permite dictar desde la página. Puedes escribir tu pedido aquí.",
      );
      return;
    }
    try {
      const recognition = new SpeechRecognition();
      recognitionRef.current = recognition;
      recognition.lang = "es-MX";
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.onresult = function (event: RecognitionResultEvent) {
        const transcript = Array.from(event.results)
          .map(function (result) {
            return result[0]?.transcript ?? "";
          })
          .join(" ")
          .trim();
        if (transcript) setInput(transcript);
      };
      recognition.onerror = function (event: any) {
        if (event?.error === "aborted") return;
        const message =
          event?.error === "not-allowed" || event?.error === "service-not-allowed"
            ? "No tengo permiso para usar el micrófono. Autorízalo en el navegador o escribe tu pedido."
            : "No pude escuchar con claridad. Intenta otra vez o escribe tu pedido.";
        agregarMensajeBot(message);
      };
      recognition.onend = function () {
        setDictando(false);
        recognitionRef.current = null;
      };
      setDictando(true);
      recognition.start();
    } catch {
      setDictando(false);
      agregarMensajeBot(
        "No pude iniciar el micrófono. Revisa el permiso del navegador e intenta otra vez.",
      );
    }
  }

  if (!props.abierto) return null;

  const totalPropuesta = propuesta.reduce(function (total, item) {
    return total + item.precio * item.cantidad;
  }, 0);
  const hayEncargos = propuesta.some(function (item) { return item.tipo === "mandadito"; });
  const gruposPropuesta = Array.from(propuesta.reduce(function (groups, item) {
    const items = groups.get(item.negocio_id) ?? [];
    items.push(item);
    groups.set(item.negocio_id, items);
    return groups;
  }, new Map<string, ItemPropuesta[]>()).values());

  return (
    <div
      style={{
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 350,
        maxWidth: "480px",
        margin: "0 auto",
        height: "min(82dvh, 760px)",
        background: "var(--bg-card)",
        borderRadius: "24px 24px 0 0",
        border: "1px solid rgba(47,158,111,.24)",
        boxShadow: "0 -12px 48px rgba(0,0,0,.32)",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          padding: "14px 18px",
          display: "flex",
          alignItems: "center",
          gap: "12px",
          background: "#F6C62F",
          color: "#14231B",
          borderBottom: "1px solid var(--border-subtle)",
          flexShrink: 0,
        }}
      >
        <div
          style={{
            width: "46px",
            height: "46px",
            borderRadius: "16px",
            display: "grid",
            placeItems: "center",
            fontSize: "27px",
            background: "#F6C62F",
            boxShadow: "0 5px 15px rgba(224,165,38,.28)",
          }}
          aria-hidden="true"
        >
          <Icono e="🐒" size={42} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p
            style={{
              fontSize: "15px",
              fontWeight: 900,
              color: "#14231B",
              margin: 0,
            }}
          >
            ChanguiBot
          </p>
          <p
            style={{
              fontSize: "14px",
              fontWeight: 750,
              letterSpacing: ".06em",
              margin: "3px 0 0",
              color: "#14231B",
            }}
            role="status"
          >
            {catalogoCargando
              ? "CARGANDO CATÁLOGO…"
              : cargando
                ? "ARMANDO TU PEDIDO…"
                : dictando
                  ? "ESCUCHANDO…"
                  : "ASISTENTE DE CHANGUITO"}
          </p>
        </div>
        <div
          style={{
            padding: "6px 10px",
            borderRadius: "20px",
            fontSize: "14px",
            fontWeight: 850,
            background: "#14231B",
            color: "#ffffff",
          }}
          aria-label={props.carritoGlobal.length + " productos en el carrito"}
        >
          <Icono e="🛒" size={14} style={{ marginRight: "4px", verticalAlign: "-2px" }} />{props.carritoGlobal.length}
        </div>
        <button
          onClick={props.onCerrar}
          aria-label="Cerrar ChanguiBot"
          style={{
            width: "46px",
            height: "46px",
            borderRadius: "14px",
            background: "transparent",
            border: "2px solid rgba(20,35,27,.35)",
            display: "grid",
            placeItems: "center",
            color: "#14231B",
            cursor: "pointer",
          }}
        >
          <X size={18} />
        </button>
      </div>

      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          padding: "16px",
          display: "flex",
          flexDirection: "column",
          gap: "11px",
        }}
      >
        {mensajes.map(function (mensaje) {
          const esBot = mensaje.rol === "bot";
          return (
            <div
              key={mensaje.id}
              style={{
                display: "flex",
                justifyContent: esBot ? "flex-start" : "flex-end",
                alignItems: "flex-end",
                gap: "8px",
              }}
            >
              {esBot && (
                <div
                  aria-hidden="true"
                  style={{
                    width: "30px",
                    height: "30px",
                    borderRadius: "11px",
                    background: "#F6C62F",
                    display: "grid",
                    placeItems: "center",
                    fontSize: "17px",
                    flexShrink: 0,
                  }}
                >
                  <Icono e="🐒" size={18} />
                </div>
              )}
              <div
                style={{
                  maxWidth: "82%",
                  padding: "11px 14px",
                  borderRadius: esBot
                    ? "17px 17px 17px 5px"
                    : "17px 17px 5px 17px",
                  background: esBot
                    ? "var(--color-green-dim)"
                    : "var(--boton-verde)",
                  border: esBot
                    ? "1px solid rgba(47,158,111,.17)"
                    : "1px solid rgba(255,255,255,.14)",
                  boxShadow: esBot ? "none" : "0 5px 14px rgba(47,158,111,.18)",
                }}
              >
                <p
                  style={{
                    fontSize: "15px",
                    color: esBot ? "var(--text-primary)" : "#fff",
                    margin: "0 0 4px",
                    lineHeight: 1.55,
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {mensaje.texto}
                </p>
                <p
                  style={{
                    fontSize: "14px",
                    color: esBot ? "var(--text-muted)" : "#ffffff",
                    margin: 0,
                    textAlign: "right",
                  }}
                >
                  {mensaje.hora}
                </p>
              </div>
            </div>
          );
        })}

        {cargando && (
          <div
            role="status"
            style={{
              alignSelf: "flex-start",
              marginLeft: "38px",
              color: "var(--tinta-verde)",
              fontSize: "14px",
              fontWeight: 750,
            }}
          >
            Déjame ver…
          </div>
        )}

        {propuesta.length > 0 && (
          <section
            aria-label="Propuesta de pedido"
            style={{
              margin: "2px 0 4px 38px",
              padding: "14px",
              borderRadius: "17px",
              background: isDark ? "rgba(255,255,255,.04)" : "#fff",
              border: "1px solid rgba(47,158,111,.3)",
              boxShadow: "0 8px 22px rgba(22,61,42,.06)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                marginBottom: "10px",
              }}
            >
              <div>
                <div
                  style={{
                    color: "var(--tinta-verde)",
                    fontSize: "14px",
                    fontWeight: 900,
                    letterSpacing: ".1em",
                    textTransform: "uppercase",
                  }}
                >
                  Tu pedido
                </div>
                <div
                  style={{
                    marginTop: "3px",
                    color: "var(--text-primary)",
                    fontSize: "14px",
                    fontWeight: 850,
                  }}
                >
                  {gruposPropuesta.length === 1 ? "1 negocio" : gruposPropuesta.length + " negocios"}
                </div>
              </div>
              <button
                type="button"
                disabled={cargando}
                onClick={function () {
                  if (cargando) return;
                  setPropuesta([]);
                  agregarMensajeBot("Va, borré el pedido. ¿Qué te traigo?");
                }}
                aria-label="Descartar la propuesta"
                style={{
                  width: "44px",
                  height: "44px",
                  border: "1px solid var(--border-subtle)",
                  borderRadius: "10px",
                  background: "transparent",
                  color: "var(--text-muted)",
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer",
                }}
              >
                <Trash2 size={15} />
              </button>
            </div>
            {gruposPropuesta.map(function (grupo) {
              const subtotalNegocio = grupo.reduce(function (sum, item) {
                return sum + item.precio * item.cantidad;
              }, 0);
              return (
                <div key={grupo[0].negocio_id} style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: "8px", marginTop: "4px" }}>
                  <h4 style={{ margin: "0 0 4px", fontSize: "14px", color: "var(--text-primary)" }}>{grupo[0].negocio}</h4>
                  {grupo.map(function (item) {
                    if (item.tipo === "mandadito") {
                      return (
                        <div key={item.id} style={{ padding: "8px 0", fontSize: "14px", color: "var(--text-primary)" }}>
                          <span style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{item.nombre}</span>
                          <span style={{ display: "block", marginTop: "3px", color: "var(--text-secondary)" }}>Encargo: se cobra según el ticket de la tienda.</span>
                        </div>
                      );
                    }
                    return (
                      <div key={item.id} style={{ display: "flex", justifyContent: "space-between", gap: "12px", padding: "8px 0", fontSize: "14px", color: "var(--text-primary)" }}>
                        <span>{item.cantidad} × {item.nombre}</span>
                        <strong style={{ whiteSpace: "nowrap" }}>{dinero(item.precio * item.cantidad)}</strong>
                      </div>
                    );
                  })}
                  {subtotalNegocio > 0 && <div style={{ textAlign: "right", padding: "4px 0 8px", fontSize: "14px", color: "var(--text-secondary)" }}>
                    Subtotal de {grupo[0].negocio}: <strong>{dinero(subtotalNegocio)}</strong>
                  </div>}
                </div>
              );
            })}
            {totalPropuesta > 0 && <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                paddingTop: "10px",
                borderTop: "1px solid var(--border-subtle)",
                fontSize: "14px",
                fontWeight: 900,
                color: "var(--text-primary)",
              }}
            >
              <span>{hayEncargos ? "Subtotal sin encargos" : "Subtotal"}</span>
              <span>{dinero(totalPropuesta)}</span>
            </div>}
            <p
              style={{
                margin: "7px 0 11px",
                fontSize: "14px",
                lineHeight: 1.45,
                color: "var(--text-muted)",
              }}
            >
              {gruposPropuesta.length > 1 ? "El envío final puede incluir cargo por varios negocios y se calcula en el carrito." : "El envío se calcula después."} Nada se agrega hasta que lo confirmes.
            </p>
            <button
              type="button"
              onClick={confirmarPropuesta}
              disabled={cargando}
              style={{
                width: "100%",
                minHeight: "50px",
                border: 0,
                borderRadius: "12px",
                background: "var(--boton-verde)",
                color: "#fff",
                fontSize: "14px",
                fontWeight: 900,
                cursor: cargando ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "7px",
              }}
            >
              <Check size={16} /> Confirmar y pasar al carrito
            </button>
          </section>
        )}
        <div ref={chatEndRef} />
      </div>

      <div
        style={{
          padding: "12px 14px max(14px, env(safe-area-inset-bottom))",
          borderTop: "1px solid var(--border-subtle)",
          background: "var(--bg-card)",
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <button
            type="button"
            onClick={iniciarDictado}
            disabled={cargando || catalogoCargando}
            aria-label={dictando ? "Detener dictado" : "Dictar pedido"}
            title="Dictar pedido"
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "14px",
              flexShrink: 0,
              border: dictando ? "1px solid var(--tinta-roja)" : "1px solid rgba(47,158,111,.28)",
              background: dictando ? "var(--color-red-dim)" : "var(--color-green-dim)",
              color: dictando ? "var(--tinta-roja)" : "var(--tinta-verde)",
              display: "grid",
              placeItems: "center",
              cursor: cargando ? "not-allowed" : "pointer",
            }}
          >
            {dictando ? <MicOff size={18} /> : <Mic size={18} />}
          </button>
          <textarea
            ref={inputRef}
            value={input}
            rows={Math.min(4, input.split("\n").reduce(function (n, linea) { return n + Math.max(1, Math.ceil(linea.length / 26)); }, 0))}
            enterKeyHint="send"
            onChange={function (event) {
              setInput(event.target.value);
            }}
            onKeyDown={function (event) {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                void enviarMensaje();
              }
            }}
            placeholder={dictando ? "Te escucho…" : "Cuéntame qué necesitas…"}
            disabled={cargando || catalogoCargando}
            aria-label="Escribe o dicta tu pedido"
            style={{
              flex: 1,
              minWidth: 0,
              minHeight: "48px",
              boxSizing: "border-box",
              padding: "12px 14px",
              lineHeight: 1.35,
              resize: "none",
              fontFamily: "inherit",
              borderRadius: "14px",
              border: "1px solid var(--border-medium)",
              background: isDark ? "rgba(255,255,255,.05)" : "#fff",
              color: "var(--text-primary)",
              fontSize: "16px",
              outline: "none",
            }}
          />
          <button
            type="button"
            onClick={function () {
              void enviarMensaje();
            }}
            disabled={cargando || catalogoCargando || !input.trim()}
            aria-label="Enviar pedido"
            style={{
              width: "46px",
              height: "46px",
              borderRadius: "14px",
              border: 0,
              flexShrink: 0,
              cursor:
                cargando || catalogoCargando || !input.trim()
                  ? "not-allowed"
                  : "pointer",
              background:
                cargando || catalogoCargando || !input.trim()
                  ? "var(--border-medium)"
                  : "var(--boton-verde)",
              display: "grid",
              placeItems: "center",
              color: "#fff",
              boxShadow:
                cargando || !input.trim()
                  ? "none"
                  : "0 4px 12px rgba(47,158,111,.25)",
            }}
          >
            <Send size={17} />
          </button>
        </div>
      </div>
    </div>
  );
}

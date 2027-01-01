/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Registro de negocios: quien quiere entrar a Changuito Express sube aquí todos
// sus datos y el administrador los revisa en su panel. La zona se elige de la
// misma lista de reparto y la base vuelve a comprobarla al recibir la solicitud.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { CircleCheck, House, LocateFixed, MapPin, MessageCircle, Search, Store } from "lucide-react";
import { supabase, ThemeToggle } from "./App";
import type { AppSession, Theme } from "./App";
import { Aviso, Cabecera, Mundo } from "./components/Mundo";
import { Changuito } from "./components/Changuito";
import { alVolver, unPasoAtras } from "./atras";
import { clearFormDraft, readFormDraft, writeFormDraft } from "./formDrafts";
import { enlaceWhatsApp } from "./enlaceWhatsApp";
import { buscarLugares, ordenarLugares, puntoEnZona, zonaBonita, type Lugar } from "./fraccionamientos";
import { SelectorFotos, type Foto } from "./components/SelectorFotos";
import "./registro.css";

const PHONE_NEGOCIOS = "522223339999";
const BORRADOR = "registro-negocio";
const CUBETA = "solicitudes-negocio";
const GIROS = [
  "Desayunos y Comidas", "Tacos", "Tortas", "Cemitas", "Memelas y antojitos", "Hamburguesas", "Pizzas", "Pollos y alitas", "Pescados y Mariscos",
  "Pozole", "Barbacoa", "Birria", "Carnitas", "Elotes y esquites", "Crepas y waffles", "Comida Asiática", "Comida saludable", "Cafetería", "Panadería y pasteles", "Postres y helados",
  "Bebidas", "Abarrotes", "Frutas y Verduras", "Carnicería o pollería", "Farmacia", "Papelería", "Mascotas", "Lavandería", "Otro",
];
const TIEMPOS = ["10-20 min", "20-30 min", "30-45 min", "45-60 min", "Sobre pedido"];
const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const SEMANA = [1, 2, 3, 4, 5, 6, 0];
const PASOS = [["Negocio", "#1E9158"], ["Lugar", "#F6C62F"], ["Menú", "#D9232A"], ["Enviar", "#1E6FC8"]];

interface Datos {
  nombre: string; giro: string; otroGiro: string; descripcion: string; responsable: string; telefono: string; redes: string;
  tipo_local: "" | "local" | "casa"; lugar: Lugar | null; direccion: string; referencias: string; lat: number | null; lng: number | null; confirma: boolean;
  dias: number[]; abre: string; cierra: string; preparacion: string; productos: string;
}
const VACIO: Datos = {
  nombre: "", giro: "", otroGiro: "", descripcion: "", responsable: "", telefono: "", redes: "",
  tipo_local: "", lugar: null, direccion: "", referencias: "", lat: null, lng: null, confirma: false,
  dias: [], abre: "", cierra: "", preparacion: "", productos: "",
};
type TipoFoto = "menu" | "logo" | "lugar";
type Fotos = Record<TipoFoto, Foto[]>;
interface Mia { id: string; nombre: string; estado: string; nota_admin: string | null; created_at: string }

// Con la señal colgada una subida nunca contesta: a los 45 segundos se avisa y se ofrece WhatsApp.
function conLimite<T>(tarea: PromiseLike<T>): Promise<T> {
  let reloj: ReturnType<typeof setTimeout>;
  const limite = new Promise<never>(function (_, mal) { reloj = setTimeout(function () { mal(new Error("sin respuesta")); }, 45000); });
  return Promise.race([tarea, limite]).finally(function () { clearTimeout(reloj); });
}

function soloTelefono(t: string): string {
  const n = t.replace(/\D/g, "");
  return n.length === 12 && n.startsWith("52") ? n.slice(2) : n;
}

function useLugares() {
  const [lugares, setLugares] = useState<Lugar[] | null>(null);
  const [fallo, setFallo] = useState(false);
  const [vuelta, setVuelta] = useState(0);
  useEffect(function () {
    let vivo = true;
    setFallo(false);
    supabase.from("fraccionamientos").select("id,nombre,zona,costo_envio").eq("activo", true).then(function (r) {
      if (!vivo) return;
      if (r.error || !r.data?.length) setFallo(true);
      else setLugares(ordenarLugares(r.data));
    }, function () { if (vivo) setFallo(true); });
    return function () { vivo = false; };
  }, [vuelta]);
  return { lugares, fallo, reintentar: function () { setVuelta(function (v) { return v + 1; }); } };
}

function BuscadorLugar(props: { datos: ReturnType<typeof useLugares>; onElegir: (l: Lugar) => void; envio?: boolean; sinLugar: (texto: string) => React.ReactNode }) {
  const [texto, setTexto] = useState("");
  const { lugares, fallo, reintentar } = props.datos;
  const encontrados = useMemo(function () { return buscarLugares(lugares ?? [], texto).slice(0, 7); }, [lugares, texto]);
  return (
    <div>
      <label className="mu-campo rg-busca">
        <Search size={19} aria-hidden="true" />
        <input type="text" role="searchbox" autoComplete="off" value={texto} onChange={function (e) { setTexto(e.target.value); }} aria-label="Fraccionamiento o plaza" placeholder="Escribe tu fraccionamiento o plaza" />
      </label>
      {fallo && <Aviso>No pudimos traer la lista de lugares. <button type="button" className="rg-texto" onClick={reintentar}>Reintentar</button></Aviso>}
      {encontrados.length > 0 && (
        <div className="rg-lista">
          {encontrados.map(function (l) {
            return <button type="button" key={l.id} onClick={function () { setTexto(""); props.onElegir(l); }}>{l.nombre}<span>{props.envio ? "Envío $" + l.envio : zonaBonita(l.zona)}</span></button>;
          })}
        </div>
      )}
      {lugares && texto.trim().length > 2 && encontrados.length === 0 && <div style={{ marginTop: "10px" }}>{props.sinLugar(texto.trim())}</div>}
    </div>
  );
}

// ─── ¿Llegamos contigo? ───────────────────────────────────────────────────────
function Cobertura(props: { onPedir: () => void }) {
  const datos = useLugares();
  const [lugar, setLugar] = useState<Lugar | null>(null);
  return (
    <div className="rg">
      <h2 style={{ marginBottom: "12px" }}>¿Dónde vives?</h2>
      <BuscadorLugar datos={datos} envio onElegir={setLugar} sinLugar={function (texto) {
        return (
          <div className="rg-aviso" role="status">No encontramos «{texto}» en nuestra zona de reparto.
            <a className="mu-boton wa ce-press" target="_blank" rel="noreferrer" href={enlaceWhatsApp(PHONE_NEGOCIOS, "Hola, Changuito. Vengo de la app Changuito Express. Busqué «" + texto + "» y no aparece en la zona de reparto. ¿Llegan hasta ahí?")}><MessageCircle size={18} aria-hidden="true" />Preguntar por WhatsApp</a>
          </div>
        );
      }} />
      {lugar && (
        <div role="status" style={{ marginTop: "16px" }}>
          <div className="rg-elegido"><MapPin size={26} aria-hidden="true" /><div><strong>Sí llegamos a {lugar.nombre}</strong><span>{zonaBonita(lugar.zona)} · Envío ${lugar.envio}</span></div></div>
          <button type="button" className="mu-boton ce-press" style={{ marginTop: "14px", minHeight: "56px" }} onClick={props.onPedir}>Empezar mi pedido</button>
        </div>
      )}
      {!lugar && datos.lugares && <p className="rg-nota" style={{ marginTop: "12px" }}>Repartimos en {datos.lugares.length} fraccionamientos y plazas de Lomas 1, 2, 3, la Lateral y La Vista.</p>}
    </div>
  );
}

// ─── Qué falta en cada paso ───────────────────────────────────────────────────
function faltaEn(paso: number, d: Datos, fotos: Fotos): string {
  if (paso === 0) {
    if (d.nombre.trim().length < 2) return "Escribe el nombre del negocio.";
    if (!d.giro || (d.giro === "Otro" && d.otroGiro.trim().length < 2)) return "Elige qué tipo de negocio es.";
    if (d.descripcion.trim().length < 10) return "Cuéntanos qué vendes, con un poquito más de detalle.";
    if (d.responsable.trim().length < 3) return "Escribe el nombre de la persona responsable.";
    if (soloTelefono(d.telefono).length !== 10) return "El WhatsApp debe tener 10 números.";
  }
  if (paso === 1) {
    if (!d.tipo_local) return "Dinos si es un local o si vendes desde casa.";
    if (!d.lugar) return "Busca tu fraccionamiento o plaza y elígelo de la lista.";
    if (d.direccion.trim().length < 5) return "Escribe la calle y el número o el local.";
    if (!d.confirma) return "Confirma que el negocio está en esa zona.";
  }
  if (paso === 2) {
    if (d.dias.length === 0) return "Elige los días que abres.";
    if (!d.abre || !d.cierra || d.abre === d.cierra) return "Revisa la hora en que abres y cierras.";
    if (fotos.menu.length === 0 && d.productos.trim().length < 10) return "Sube fotos de tu menú o escribe tus productos con precio.";
  }
  return "";
}

function textoDias(dias: number[]): string {
  if (dias.length === 7) return "Todos los días";
  return SEMANA.filter(function (d) { return dias.includes(d); }).map(function (d) { return DIAS[d]; }).join(", ");
}

// ─── Registro ─────────────────────────────────────────────────────────────────
export default function RegistroNegocio(props: { session: AppSession; theme: Theme; onThemeToggle: () => void; onVolver: () => void; vista?: "cobertura" }) {
  const cobertura = props.vista === "cobertura";
  return (
    <Mundo mundo="casas">
      <Cabecera mundo="casas" pieza={cobertura ? "maqueta" : "restaurante"} onVolver={function () { if (!unPasoAtras()) props.onVolver(); }}
        titulo={cobertura ? "¿Llegamos contigo?" : "Sube tu negocio"}
        texto={cobertura ? "Busca tu fraccionamiento y mira cuánto cuesta el envío." : "Para negocios que están en nuestra zona de reparto."}
        tema={<ThemeToggle theme={props.theme} onToggle={props.onThemeToggle} />} />
      {cobertura ? <Cobertura onPedir={props.onVolver} /> : <Formulario session={props.session} onVolver={props.onVolver} />}
    </Mundo>
  );
}

function Formulario(props: { session: AppSession; onVolver: () => void }) {
  const uid = props.session.user.id;
  const [d, setD] = useState<Datos>(function () { return { ...VACIO, ...(readFormDraft<Partial<Datos>>(uid, BORRADOR) ?? {}) }; });
  const [fotos, setFotos] = useState<Fotos>({ menu: [], logo: [], lugar: [] });
  const [paso, setPaso] = useState(0);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState("");
  const [caido, setCaido] = useState<"" | "internet" | "tope">("");
  const [listo, setListo] = useState(false);
  const [gps, setGps] = useState<"" | "buscando" | "sin permiso">("");
  const [mias, setMias] = useState<Mia[]>([]);
  const carpeta = useRef(uid + "/" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8));
  const inicio = useRef<HTMLDivElement>(null);
  const datosLugares = useLugares();

  useEffect(function () { if (!listo) writeFormDraft(uid, BORRADOR, d); }, [uid, d, listo]);
  useEffect(function () {
    supabase.from("solicitudes_negocio").select("id,nombre,estado,nota_admin,created_at").eq("user_id", uid).order("created_at", { ascending: false }).limit(5)
      .then(function (r) { if (r.data) setMias(r.data as Mia[]); }, function () {});
  }, [uid, listo]);

  function pon(cambio: Partial<Datos>) { setError(""); setD(function (a) { return { ...a, ...cambio }; }); }
  function irA(n: number) {
    setError(""); setCaido(""); setPaso(n);
    requestAnimationFrame(function () { inicio.current?.scrollIntoView({ block: "start" }); });
  }
  useEffect(function () {
    // «Volver» regresa un paso, para no perder las fotos ya elegidas.
    return alVolver(function () {
      if (listo || paso === 0) return false;
      if (!enviando) irA(paso - 1);
      return true;
    });
  }, [paso, listo, enviando]);
  function seguir() {
    const falta = faltaEn(paso, d, fotos);
    if (falta) { setError(falta); return; }
    irA(paso + 1);
  }
  function ubicar() {
    if (!navigator.geolocation) { setGps("sin permiso"); return; }
    setGps("buscando");
    navigator.geolocation.getCurrentPosition(
      function (p) { setGps(""); pon({ lat: Math.round(p.coords.latitude * 1e6) / 1e6, lng: Math.round(p.coords.longitude * 1e6) / 1e6 }); },
      function () { setGps("sin permiso"); },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  }

  const giro = d.giro === "Otro" ? d.otroGiro.trim() : d.giro;
  const horario = textoDias(d.dias) + "\nDe " + d.abre + " a " + d.cierra;
  const nFotos = fotos.menu.length + fotos.logo.length + fotos.lugar.length;

  async function enviar() {
    for (let i = 0; i < 3; i++) { const falta = faltaEn(i, d, fotos); if (falta) { irA(i); setError(falta); return; } }
    setError(""); setCaido("");
    try {
      // Cada foto se sube una sola vez: si algo falla, al reintentar siguen las que faltan.
      let n = 0;
      const rutas: Record<TipoFoto, string[]> = { menu: [], logo: [], lugar: [] };
      for (const tipo of ["menu", "logo", "lugar"] as TipoFoto[]) {
        for (const foto of fotos[tipo]) {
          n++;
          if (!foto.ruta) {
            setEnviando("Subiendo foto " + n + " de " + nFotos + "…");
            const ruta = carpeta.current + "/" + tipo + "-" + Date.now().toString(36) + n + ".jpg";
            const { error: e } = await conLimite(supabase.storage.from(CUBETA).upload(ruta, foto.blob, { contentType: "image/jpeg", upsert: false }));
            if (e) throw e;
            foto.ruta = ruta;
          }
          rutas[tipo].push(foto.ruta);
        }
      }
      setEnviando("Enviando…");
      const { data, error: e } = await conLimite(supabase.rpc("enviar_solicitud_negocio", { p: {
        nombre: d.nombre, giro, descripcion: d.descripcion, responsable: d.responsable, telefono: soloTelefono(d.telefono), redes: d.redes,
        tipo_local: d.tipo_local, fraccionamiento_id: d.lugar?.id, direccion: d.direccion, referencias: d.referencias, lat: d.lat, lng: d.lng, confirma_zona: d.confirma,
        dias: d.dias, abre: d.abre, cierra: d.cierra, preparacion: d.preparacion, productos: d.productos, fotos: rutas,
      } }));
      if (e) throw e;
      if (!data?.ok) { setError(data?.error ?? "No pudimos recibir la solicitud."); return; }
      clearFormDraft(uid, BORRADOR);
      setListo(true);
      requestAnimationFrame(function () { inicio.current?.scrollIntoView({ block: "start" }); });
    } catch (e) { setCaido(/row-level security/i.test((e as Error)?.message ?? "") ? "tope" : "internet"); }
    finally { setEnviando(""); }
  }

  // Por letras completas: cortar un emoji a la mitad rompe el enlace.
  const menu = Array.from(d.productos.trim());
  const porWhatsApp = enlaceWhatsApp(PHONE_NEGOCIOS, "Hola, Changuito. Vengo de la app Changuito Express y quiero subir mi negocio.\n\nNegocio: " + d.nombre + "\nQué es: " + giro + "\nQué vendo: " + d.descripcion +
    "\nDónde estoy: " + d.direccion + (d.lugar ? ", " + d.lugar.nombre + " (" + zonaBonita(d.lugar.zona) + ")" : "") + "\nHorario: " + horario.replace("\n", ". ") + "\nResponsable: " + d.responsable + "\nWhatsApp: " + soloTelefono(d.telefono) +
    (menu.length ? "\n\nProductos y precios:\n" + menu.slice(0, 900).join("") + (menu.length > 900 ? "…" : "") : "") + (nFotos ? "\n\nAhorita mando las fotos por aquí." : ""));

  if (listo) {
    return (
      <div className="rg rg-listo" ref={inicio} role="status">
        <Changuito size={190} />
        <h2>¡Ya recibimos tu solicitud!</h2>
        <p>Revisamos los datos de {d.nombre.trim()} y te escribimos por WhatsApp al {soloTelefono(d.telefono).replace(/(\d{3})(\d{3})(\d{4})/, "$1 $2 $3")}.</p>
        <button type="button" className="mu-boton ce-press" style={{ minHeight: "56px" }} onClick={props.onVolver}>Volver al inicio</button>
      </div>
    );
  }

  const fuera = d.lat !== null && d.lng !== null && !puntoEnZona(d.lat, d.lng);
  return (
    <div className="rg" ref={inicio}>
      {paso === 0 && mias.length > 0 && (
        <div className="rg-mias">
          {mias.map(function (m) {
            const estado = m.estado === "aprobada" ? "Aprobada. Te escribimos para subirlo a la app." : m.estado === "rechazada" ? "Por ahora no" + (m.nota_admin ? ": " + m.nota_admin : ".") : "La estamos revisando.";
            return <article key={m.id}><h3>{m.nombre}</h3><p>{estado}</p></article>;
          })}
        </div>
      )}
      <ol className="rg-pasos" aria-label={"Paso " + (paso + 1) + " de 4"}>
        {PASOS.map(function (p, i) { return <li key={p[0]} className={i <= paso ? "va" : undefined} aria-current={i === paso ? "step" : undefined} style={{ "--c": p[1] } as React.CSSProperties}>{p[0]}</li>; })}
      </ol>

      {paso === 0 && (
        <>
          <h2>Cuéntanos de tu negocio</h2>
          <div className="rg-campos">
            <label className="mu-campo"><span>Nombre del negocio</span><input value={d.nombre} maxLength={80} onChange={function (e) { pon({ nombre: e.target.value }); }} /></label>
            <label className="mu-campo"><span>¿Qué tipo de negocio es?</span>
              <select value={d.giro} onChange={function (e) { pon({ giro: e.target.value }); }}><option value="" disabled>Elige uno</option>{GIROS.map(function (g) { return <option key={g}>{g}</option>; })}</select>
            </label>
            {d.giro === "Otro" && <label className="mu-campo"><span>¿Cuál?</span><input value={d.otroGiro} maxLength={60} onChange={function (e) { pon({ otroGiro: e.target.value }); }} /></label>}
            <label className="mu-campo"><span>¿Qué vendes?</span><textarea rows={3} maxLength={600} value={d.descripcion} placeholder="Tus platillos o productos principales y lo que te hace especial" onChange={function (e) { pon({ descripcion: e.target.value }); }} /></label>
            <label className="mu-campo"><span>Nombre de la persona responsable</span><input autoComplete="name" value={d.responsable} maxLength={80} onChange={function (e) { pon({ responsable: e.target.value }); }} /></label>
            <label className="mu-campo"><span>WhatsApp del negocio</span><input type="tel" inputMode="tel" autoComplete="tel-national" placeholder="10 números" value={d.telefono} maxLength={18} onChange={function (e) { pon({ telefono: e.target.value }); }} /><small>Por aquí te contestamos.</small></label>
            <label className="mu-campo"><span>Instagram o Facebook (opcional)</span><input value={d.redes} maxLength={160} onChange={function (e) { pon({ redes: e.target.value }); }} /></label>
          </div>
        </>
      )}

      {paso === 1 && (
        <>
          <h2>¿Dónde está?</h2>
          <p className="rg-nota" style={{ marginTop: "8px" }}>Solo recibimos negocios que están dentro de la zona donde repartimos.</p>
          <div className="rg-campos">
            <div className="rg-par" role="group" aria-label="Tipo de lugar">
              <button type="button" className="rg-opcion ce-press" aria-pressed={d.tipo_local === "local"} onClick={function () { pon({ tipo_local: "local" }); }}><Store size={26} aria-hidden="true" />Tengo local</button>
              <button type="button" className="rg-opcion ce-press" aria-pressed={d.tipo_local === "casa"} onClick={function () { pon({ tipo_local: "casa" }); }}><House size={26} aria-hidden="true" />Vendo desde casa</button>
            </div>
            <fieldset>
              <legend>Fraccionamiento o plaza</legend>
              {d.lugar
                ? <div className="rg-elegido"><MapPin size={24} aria-hidden="true" /><div><strong>{d.lugar.nombre}</strong><span>{zonaBonita(d.lugar.zona)} · sí repartimos ahí</span></div><button type="button" className="rg-texto" onClick={function () { pon({ lugar: null, confirma: false }); }}>Cambiar</button></div>
                : <BuscadorLugar datos={datosLugares} onElegir={function (l) { pon({ lugar: l, confirma: false }); }} sinLugar={function (texto) {
                  return (
                    <div className="rg-aviso" role="status">«{texto}» no está en nuestra zona de reparto, por eso todavía no podemos subir negocios de ahí. Si crees que es un error, escríbenos.
                      <a className="mu-boton wa ce-press" target="_blank" rel="noreferrer" href={enlaceWhatsApp(PHONE_NEGOCIOS, "Hola, Changuito. Vengo de la app Changuito Express y quiero subir mi negocio" + (d.nombre.trim() ? " «" + d.nombre.trim() + "»" : "") + ". Estoy en «" + texto + "» y no aparece en la lista de lugares donde reparten. ¿Lo pueden revisar?")}><MessageCircle size={18} aria-hidden="true" />Escribir por WhatsApp</a>
                    </div>
                  );
                }} />}
            </fieldset>
            <label className="mu-campo"><span>{d.tipo_local === "casa" ? "Calle, número o torre" : "Calle y número, o número de local"}</span><input value={d.direccion} maxLength={200} onChange={function (e) { pon({ direccion: e.target.value }); }} /></label>
            <label className="mu-campo"><span>Cómo llegar (opcional)</span><input value={d.referencias} maxLength={300} placeholder="Entre qué calles, qué hay cerca" onChange={function (e) { pon({ referencias: e.target.value }); }} /></label>
            <fieldset>
              <legend>Punto en el mapa (opcional)</legend>
              {d.lat === null
                ? <button type="button" className="mu-boton linea ce-press" disabled={gps === "buscando"} onClick={ubicar}><LocateFixed size={19} aria-hidden="true" />{gps === "buscando" ? "Buscando…" : "Estoy en el negocio: usar mi ubicación"}</button>
                : <div className={fuera ? "rg-aviso" : "rg-elegido"} role="status">
                    {fuera
                      ? <>Tu ubicación de ahora está fuera de nuestra zona. Si no estás en el negocio, quítala y sigue sin ella.<br /><button type="button" className="rg-texto" style={{ paddingLeft: 0 }} onClick={function () { pon({ lat: null, lng: null }); }}>Quitar ubicación</button></>
                      : <><CircleCheck size={24} aria-hidden="true" /><div><strong>Ubicación dentro de la zona</strong></div><button type="button" className="rg-texto" onClick={function () { pon({ lat: null, lng: null }); }}>Quitar</button></>}
                  </div>}
              {gps === "sin permiso" && <small>No pudimos ver tu ubicación. Puedes seguir sin ella.</small>}
            </fieldset>
            {d.lugar && <label className="rg-check"><input type="checkbox" checked={d.confirma} onChange={function (e) { pon({ confirma: e.target.checked }); }} />Confirmo que el negocio está en {d.lugar.nombre} y que ahí recogen los pedidos.</label>}
          </div>
        </>
      )}

      {paso === 2 && (
        <>
          <h2>Horario y menú</h2>
          <div className="rg-campos">
            <fieldset>
              <legend>Días que abres</legend>
              <div className="rg-dias">
                {SEMANA.map(function (n) {
                  const si = d.dias.includes(n);
                  return <button type="button" key={n} aria-pressed={si} aria-label={DIAS[n]} onClick={function () { pon({ dias: si ? d.dias.filter(function (x) { return x !== n; }) : d.dias.concat(n) }); }}>{DIAS[n].charAt(0)}</button>;
                })}
              </div>
            </fieldset>
            <div className="rg-par">
              <label className="mu-campo"><span>Abres a las</span><input type="time" value={d.abre} onChange={function (e) { pon({ abre: e.target.value }); }} /></label>
              <label className="mu-campo"><span>Cierras a las</span><input type="time" value={d.cierra} onChange={function (e) { pon({ cierra: e.target.value }); }} /></label>
            </div>
            <label className="mu-campo"><span>¿Cuánto tardas en preparar un pedido?</span>
              <select value={d.preparacion} onChange={function (e) { pon({ preparacion: e.target.value }); }}><option value="">Elige uno</option>{TIEMPOS.map(function (t) { return <option key={t}>{t}</option>; })}</select>
            </label>
            <SelectorFotos titulo="Fotos de tu menú, con precios" nota="Hasta 6. Que se lean bien los precios." max={6} fotos={fotos.menu} onCambio={function (f) { setError(""); setFotos(function (a) { return { ...a, menu: f }; }); }} />
            <label className="mu-campo"><span>O escribe tus productos y precios</span><textarea rows={4} maxLength={4000} value={d.productos} onChange={function (e) { pon({ productos: e.target.value }); }} /></label>
            <SelectorFotos titulo="Tu logotipo (opcional)" max={1} fotos={fotos.logo} onCambio={function (f) { setFotos(function (a) { return { ...a, logo: f }; }); }} />
            <SelectorFotos titulo="Fotos del lugar o de tus productos (opcional)" nota="Hasta 3, tomadas por ti." max={3} fotos={fotos.lugar} onCambio={function (f) { setFotos(function (a) { return { ...a, lugar: f }; }); }} />
          </div>
        </>
      )}

      {paso === 3 && (
        <>
          <h2>Revisa que todo esté bien</h2>
          <div className="rg-resumen">
            {([
              [0, "Negocio", d.nombre + "\n" + giro + "\n" + d.descripcion],
              [0, "Contacto", d.responsable + "\nWhatsApp " + soloTelefono(d.telefono) + (d.redes ? "\n" + d.redes : "")],
              [1, "Lugar", (d.tipo_local === "casa" ? "Desde casa" : "Local") + " en " + (d.lugar?.nombre ?? "") + ", " + zonaBonita(d.lugar?.zona ?? "") + "\n" + d.direccion + (d.referencias ? "\n" + d.referencias : "")],
              [2, "Horario", horario + (d.preparacion ? "\nPreparación: " + d.preparacion : "")],
              [2, "Menú y fotos", (fotos.menu.length ? fotos.menu.length + (fotos.menu.length === 1 ? " foto" : " fotos") + " del menú" : "Menú escrito") + (nFotos > fotos.menu.length ? "\n" + (nFotos - fotos.menu.length) + " más del negocio" : "")],
            ] as [number, string, string][]).map(function (f) {
              return <div key={f[1]}><dl><dt>{f[1]}</dt><dd>{f[2]}</dd></dl><button type="button" className="rg-texto" aria-label={"Cambiar " + f[1].toLowerCase()} onClick={function () { irA(f[0]); }}>Cambiar</button></div>;
            })}
          </div>
          <p className="rg-nota" style={{ marginTop: "14px" }}>Usamos estos datos solo para revisar tu negocio y escribirte.</p>
        </>
      )}

      {error && <Aviso>{error}</Aviso>}
      {caido && (
        <div className="rg-aviso" role="alert" style={{ marginTop: "14px" }}>{caido === "tope" ? "Hoy ya subiste muchas fotos. Manda tu solicitud por WhatsApp o intenta mañana." : "No pudimos enviar la solicitud. Tus datos siguen aquí: revisa tu internet y vuelve a intentar, o mándalos por WhatsApp."}
          <a className="mu-boton wa ce-press" target="_blank" rel="noreferrer" href={porWhatsApp}><MessageCircle size={18} aria-hidden="true" />Mandar por WhatsApp</a>
        </div>
      )}
      <div className="rg-botones">
        {paso > 0 && <button type="button" className="mu-boton linea ce-press" disabled={!!enviando} onClick={function () { irA(paso - 1); }}>Atrás</button>}
        {paso < 3
          ? <button type="button" className="mu-boton ce-press" onClick={seguir}>Continuar</button>
          : <button type="button" className="mu-boton ce-press" disabled={!!enviando} onClick={enviar}>{enviando || "Enviar solicitud"}</button>}
      </div>
    </div>
  );
}

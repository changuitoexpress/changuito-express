/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Elegir fotos desde el celular. Se quedan en el teléfono hasta que se envía el
// formulario, ya achicadas.
import React, { useRef, useState } from "react";
import { Camera, X } from "lucide-react";
import { Aviso } from "./Mundo";
import "../registro.css";

export interface Foto { blob: Blob; url: string; ruta?: string }

// Las fotos se achican en el celular: el menú se sigue leyendo y sube en segundos.
async function achicar(archivo: File): Promise<Blob> {
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const escala = Math.min(1, 1700 / Math.max(img.naturalWidth, img.naturalHeight));
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.round(img.naturalWidth * escala);
    lienzo.height = Math.round(img.naturalHeight * escala);
    const pincel = lienzo.getContext("2d");
    if (!pincel) throw new Error("sin lienzo");
    pincel.fillStyle = "#ffffff";
    pincel.fillRect(0, 0, lienzo.width, lienzo.height);
    pincel.drawImage(img, 0, 0, lienzo.width, lienzo.height);
    return await new Promise<Blob>(function (ok, mal) {
      lienzo.toBlob(function (b) { if (b) ok(b); else mal(new Error("sin imagen")); }, "image/jpeg", 0.8);
    });
  } finally { URL.revokeObjectURL(url); }
}

export function SelectorFotos(props: { titulo: string; nota?: string; max: number; fotos: Foto[]; onCambio: (f: Foto[]) => void }) {
  const [error, setError] = useState("");
  const [abriendo, setAbriendo] = useState(false);
  // Las fotos de este momento: mientras unas se abren, la persona puede quitar otras.
  const actuales = useRef(props.fotos);
  actuales.current = props.fotos;
  async function elegir(e: React.ChangeEvent<HTMLInputElement>) {
    const archivos = Array.from(e.target.files ?? []).slice(0, props.max - props.fotos.length);
    e.target.value = "";
    if (archivos.length === 0) return;
    setAbriendo(true); setError("");
    const nuevas: Foto[] = [];
    for (const a of archivos) {
      try { const blob = await achicar(a); nuevas.push({ blob, url: URL.createObjectURL(blob) }); }
      catch { setError("No pudimos abrir una de las fotos. Prueba con otra."); }
    }
    setAbriendo(false);
    if (nuevas.length) props.onCambio(actuales.current.concat(nuevas));
  }
  return (
    <fieldset className="sf">
      <legend>{props.titulo}</legend>
      <div className="sf-fotos">
        {props.fotos.map(function (f, i) {
          return (
            <div key={f.url}>
              <img src={f.url} alt={props.titulo + ", foto " + (i + 1)} />
              <button type="button" aria-label={"Quitar foto " + (i + 1)} onClick={function () { URL.revokeObjectURL(f.url); props.onCambio(props.fotos.filter(function (x) { return x !== f; })); }}><X size={18} /></button>
            </div>
          );
        })}
        {props.fotos.length < props.max && (
          <label aria-busy={abriendo}>
            <Camera size={22} aria-hidden="true" />{abriendo ? "Abriendo…" : "Agregar"}
            <input type="file" accept="image/*" multiple={props.max > 1} disabled={abriendo} onChange={elegir} aria-label={"Agregar: " + props.titulo} />
          </label>
        )}
      </div>
      {props.nota && <small>{props.nota}</small>}
      {error && <Aviso>{error}</Aviso>}
    </fieldset>
  );
}

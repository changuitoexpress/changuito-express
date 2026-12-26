/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Celebración al agregar: el producto «vuela» al carrito y el carrito reacciona.
// Solo observa: recuerda qué botón «Agregar» se tocó y, si el carrito creció,
// anima. No decide nada ni modifica el carrito.
import { useEffect, useRef } from "react";

interface Origen { boton: HTMLElement; rect: DOMRect; foto: string; icono: Element | null; cuando: number }

function sinMovimiento(): boolean {
  return typeof Element.prototype.animate !== "function" || matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function destinoVisible(): HTMLElement | null {
  const todos = Array.from(document.querySelectorAll<HTMLElement>("[data-carrito]"));
  return todos.reverse().find(function (el) {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight + 1;
  }) ?? null;
}

function chispas(x: number, y: number) {
  ["#FED711", "#039D36", "#F90109", "#015AB4", "#FED711", "#039D36"].forEach(function (color, i) {
    const p = document.createElement("i");
    p.style.cssText = "position:fixed;z-index:1300;pointer-events:none;width:8px;height:8px;border-radius:50%;left:" + (x - 4) + "px;top:" + (y - 4) + "px;background:" + color;
    document.body.appendChild(p);
    const a = (i / 6) * Math.PI * 2 - 0.5;
    p.animate(
      [{ transform: "none", opacity: 1 }, { transform: "translate(" + Math.cos(a) * 34 + "px," + Math.sin(a) * 34 + "px) scale(.3)", opacity: 0 }],
      { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" },
    );
    setTimeout(function () { p.remove(); }, 440);
  });
}

function volar(origen: Origen) {
  const destino = destinoVisible();
  if (!destino) return;
  const vivo = origen.boton.isConnected ? origen.boton.getBoundingClientRect() : origen.rect;
  const r = vivo.width > 0 ? vivo : origen.rect;
  const d = destino.getBoundingClientRect();
  const x0 = r.left + r.width / 2;
  const y0 = r.top + r.height / 2;
  // En una barra ancha apunta al ícono de la izquierda; en un botón, al centro.
  const x1 = d.width > 120 ? d.left + 34 : d.left + d.width / 2;
  const y1 = d.top + d.height / 2;
  const lado = 58;
  const fuera = document.createElement("div");
  const dentro = document.createElement("div");
  fuera.setAttribute("aria-hidden", "true");
  fuera.style.cssText = "position:fixed;z-index:1300;pointer-events:none;left:" + (x0 - lado / 2) + "px;top:" + (y0 - lado / 2) + "px;width:" + lado + "px;height:" + lado + "px";
  dentro.style.cssText = "width:100%;height:100%;border-radius:50%;overflow:hidden;background:#fff;border:3px solid #039D36;box-shadow:0 10px 22px rgba(0,0,0,.24)";
  if (origen.foto) {
    const img = document.createElement("img");
    img.src = origen.foto;
    img.alt = "";
    img.style.cssText = "width:100%;height:100%;object-fit:contain";
    dentro.appendChild(img);
  } else {
    dentro.style.cssText += ";background:#039D36;border-color:#FED711;display:grid;place-items:center;color:#fff";
    if (origen.icono) dentro.appendChild(origen.icono.cloneNode(true));
  }
  fuera.appendChild(dentro);
  document.body.appendChild(fuera);
  chispas(x0, y0);
  const ms = 560;
  const dy = y1 - y0;
  const cima = Math.min(0, dy) - 70;
  fuera.animate([{ transform: "none" }, { transform: "translateX(" + (x1 - x0) + "px)" }], { duration: ms, easing: "cubic-bezier(.4,0,.7,1)", fill: "forwards" });
  dentro.animate(
    [
      { transform: "scale(.5)", easing: "cubic-bezier(.2,.8,.4,1)" },
      { transform: "translateY(" + cima + "px) scale(1.06)", offset: 0.4, easing: "cubic-bezier(.6,0,.9,.6)" },
      { transform: "translateY(" + dy + "px) scale(.32)" },
    ],
    { duration: ms, fill: "forwards" },
  );
  setTimeout(function () {
    fuera.remove();
    if (!destino.isConnected) return;
    destino.animate(
      [{ transform: "none" }, { transform: "scale(1.07) rotate(-1.4deg)" }, { transform: "scale(.97) rotate(1deg)" }, { transform: "none" }],
      { duration: 360, easing: "ease-out" },
    );
  }, ms - 20);
}

export function useVueloAlCarrito(carrito: Array<{ cantidad?: number }>) {
  const total = carrito.reduce(function (suma, i) { return suma + (Number(i.cantidad) || 1); }, 0);
  const previo = useRef(total);
  const origen = useRef<Origen | null>(null);

  useEffect(function () {
    function alTocar(e: MouseEvent) {
      const boton = (e.target as Element | null)?.closest?.("button") as HTMLElement | null;
      const nombre = boton ? (boton.getAttribute("aria-label") || boton.textContent || "").trim() : "";
      if (boton && /^\+?\s*Agregar/i.test(nombre)) {
        // El botón final del selector de salsas conserva el producto original.
        if (origen.current && boton.closest('[aria-labelledby="salsa-picker-title"]')) return;
        const tarjeta = boton.closest("article,[data-producto],[role=dialog]");
        const foto = tarjeta?.querySelector("img");
        origen.current = { boton: boton, rect: boton.getBoundingClientRect(), foto: foto?.currentSrc ?? "", icono: tarjeta?.querySelector("svg") ?? null, cuando: Date.now() };
      } else if (!(e.target as Element | null)?.closest?.("[role=dialog]")) {
        origen.current = null;
      }
    }
    document.addEventListener("click", alTocar, true);
    return function () { document.removeEventListener("click", alTocar, true); };
  }, []);

  useEffect(function () {
    const crecio = total > previo.current;
    previo.current = total;
    const o = origen.current;
    if (!crecio || !o || Date.now() - o.cuando > 20000 || sinMovimiento()) return;
    origen.current = null;
    requestAnimationFrame(function () { volar(o); });
  }, [total]);
}

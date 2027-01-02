/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Reparto del pedido de ChanguiBot: qué se le manda al asistente y cómo se lee lo
// que contesta. Un mismo mensaje puede traer productos de varios menús y encargos
// escritos a tiendas de Mandaditos; cada cosa termina en su negocio.

import { identifica } from "./detectarMandadito.js";

// El servidor distingue por este nombre las tiendas de encargo de los productos.
export const RENGLON_MANDADITO = "MANDADITO";
const MAX_PRODUCTOS = 700;
const MAX_TIENDAS = 150;
const MAX_MENSAJES = 10;
const PHONE_OPERATIVO = "522223339999";

export function normalizar(texto) {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

// «cocas» debe encontrar Coca-Cola: se quita el plural y se comparan las primeras letras.
function raices(texto) {
  return normalizar(texto).split(/[^a-z0-9]+/).filter(function (p) { return p.length > 2; }).map(function (p) {
    return p.replace(p.length > 5 ? /(?:es|s)$/ : /s$/, "").slice(0, 5);
  });
}

export function esTiendaDeMandaditos(negocio) {
  return normalizar(negocio?.category) === "mandaditos";
}

function primeros(lista, maximo, puntosDe) {
  if (lista.length <= maximo) return lista;
  return lista
    .map(function (dato, orden) { return { dato, orden, puntos: puntosDe(dato) }; })
    .sort(function (a, b) { return b.puntos - a.puntos || a.orden - b.orden; })
    .slice(0, maximo)
    .map(function (x) { return x.dato; });
}

// Los ids reales son larguísimos y gastan el límite del asistente: viajan claves
// cortas (P_12, N_3), fijas mientras no se vuelva a bajar el catálogo.
export function prepararCatalogo({ productos, negocios, texto, enPropuesta = [], sePuedeVender, estadoDe }) {
  const claveNegocio = new Map(negocios.map(function (n, i) { return [String(n.id), "N_" + (i + 1)]; }));
  const negocioPorId = new Map(negocios.map(function (n) { return [String(n.id), n]; }));
  const nombres = new Map(negocios.map(function (n) {
    const estado = estadoDe(n);
    return [String(n.id), n.name + (estado.abierto ? "" : " (CERRADO AHORA" + (estado.detalle ? ", " + estado.detalle : "") + ")")];
  }));
  const buscadas = raices(texto);
  function parecido(nombre) {
    return buscadas.filter(function (p) { return nombre.includes(p); }).length;
  }

  const conClave = productos
    .map(function (producto, i) { return { producto, clave: "P_" + (i + 1) }; })
    .filter(function (x) { return claveNegocio.has(String(x.producto.merchant_id)) && sePuedeVender(x.producto); });
  const elegidos = primeros(conClave, MAX_PRODUCTOS, function (x) {
    return (enPropuesta.includes(String(x.producto.id)) ? 100 : 0) +
      parecido(normalizar(x.producto.name) + " " + normalizar(negocioPorId.get(String(x.producto.merchant_id)).name));
  });
  const tiendas = primeros(negocios.filter(esTiendaDeMandaditos), MAX_TIENDAS, function (n) { return parecido(normalizar(n.name)); });

  return {
    catalog: tiendas.map(function (n) {
      const clave = claveNegocio.get(String(n.id));
      return { id: clave, merchantId: clave, name: RENGLON_MANDADITO, price: 0, merchantName: nombres.get(String(n.id)) };
    }).concat(elegidos.map(function (x) {
      const id = String(x.producto.merchant_id);
      return { id: x.clave, merchantId: claveNegocio.get(id), name: x.producto.name, price: Number(x.producto.price), merchantName: nombres.get(id) };
    })),
    productoDe: new Map(elegidos.map(function (x) { return [x.clave, x.producto]; })),
    tiendaDe: new Map(tiendas.map(function (n) { return [claveNegocio.get(String(n.id)), n]; })),
    negocioPorId,
    claveDe: function (item) {
      if (item.tipo === "mandadito") return claveNegocio.get(String(item.negocio_id)) ?? "";
      return conClave.find(function (x) { return String(x.producto.id) === String(item.id); })?.clave ?? "";
    },
  };
}

// Convierte la respuesta del servidor en renglones del carrito, cada uno con su negocio.
// Lo de un negocio cerrado no entra y se regresa aparte para avisarle al cliente.
export function armarPropuesta(respuesta, catalogo, estadoDe) {
  const productos = [];
  const encargos = [];
  const cerrados = new Map();
  function disponible(negocio) {
    const estado = estadoDe(negocio);
    if (!estado.abierto) cerrados.set(String(negocio.id), { nombre: negocio.name, detalle: estado.detalle });
    return estado.abierto;
  }
  (respuesta?.items ?? []).forEach(function (pedido) {
    const producto = catalogo.productoDe.get(String(pedido?.id));
    const cantidad = Number(pedido?.quantity);
    if (!producto || !Number.isInteger(cantidad) || cantidad < 1 || cantidad > 20) return;
    const negocio = catalogo.negocioPorId.get(String(producto.merchant_id));
    if (!disponible(negocio)) return;
    productos.push({
      id: String(producto.id),
      nombre: producto.name,
      precio: Number(producto.price),
      cantidad,
      negocio: negocio.name,
      negocio_id: String(negocio.id),
      phone_number: String(negocio.phone_number ?? PHONE_OPERATIVO),
      tipo: "producto",
    });
  });
  (respuesta?.mandaditos ?? []).forEach(function (encargo) {
    const negocio = catalogo.tiendaDe.get(String(encargo?.id));
    const texto = String(encargo?.texto ?? "").trim();
    if (!negocio || !texto || !disponible(negocio)) return;
    encargos.push({
      id: "mandadito-" + negocio.id,
      nombre: texto,
      precio: 0,
      cantidad: 1,
      negocio: negocio.name,
      negocio_id: String(negocio.id),
      phone_number: String(negocio.phone_number ?? PHONE_OPERATIVO),
      tipo: "mandadito",
      emoji: "📝",
    });
  });
  return { items: productos.concat(encargos), cerrados: Array.from(cerrados.values()) };
}

export function avisoCerrados(cerrados) {
  return cerrados.map(function (c) {
    return c.nombre + " ahorita no está atendiendo" + (c.detalle && c.detalle !== "por ahora" ? "; " + c.detalle : "") + ".";
  }).join(" ");
}

const QUITA = /\b(?:quita\w*|quito|borra\w*|elimina\w*|saca\w*|cancela\w*|olvida\w*|descarta\w*|ya no|mejor no|no quiero)\b/;
const AGREGA = /^(?:(?:ok|va|si|sale|dale|bueno) )?(?:y|e|tambien|ademas|aparte|agrega\w*|ponle|sumale)\b|\b(?:tambien|ademas|agregale|agregame|sumale)\b/;
const CORRIGE = /\b(?:no|sin|cambia\w*|mejor|en vez|en lugar|solo|solamente|nomas|unicamente|era|eran|sea|sean|fuera|fueran|pasa\w*)\b/;
const CIERRE = /¿(?:quieres |te traigo |le agrego |necesitas |se te ofrece )?(?:algo m[aá]s|as[ií] est[aá] bien|est[aá] bien(?: as[ií])?|todo bien|te falta algo|qu[eé] m[aá]s)\?/gi;

// «¿Algo más?» es despedida, no una pregunta que haya que contestar.
export function haceUnaPregunta(reply) {
  return reply.replace(CIERRE, "").includes("?");
}

export function pideQuitar(texto) {
  return QUITA.test(normalizar(texto));
}

// Negocios que suenan en el mensaje aunque el dictado los haya escrito mal («Panaria»
// por Panareo). No cuentan palabras que también son comida o giros («barbacoa»).
const NO_SUENAN = new Set(["angelopolis", "daniel", "daniela", "domicilio", "mariana", "mariano"]);
export function negociosQueSuenan(texto, negocios, productos) {
  const dichas = new Set(normalizar(texto).split(/[^a-z0-9]+/).filter(function (p) { return p.length >= 5 && !NO_SUENAN.has(p); }).map(function (p) { return p.slice(0, 5); }));
  const comunes = new Set();
  productos.forEach(function (p) { normalizar(p.name).split(/[^a-z0-9]+/).forEach(function (x) { comunes.add(x.slice(0, 5)); }); });
  const veces = new Map();
  const inicios = negocios.map(function (n) {
    normalizar(n.category).split(/[^a-z0-9]+/).forEach(function (x) { comunes.add(x.slice(0, 5)); });
    const suyos = Array.from(new Set(normalizar(n.name).split(/[^a-z0-9]+/).filter(identifica).filter(function (p) { return p.length >= 5; }).map(function (p) { return p.slice(0, 5); })));
    suyos.forEach(function (x) { veces.set(x, (veces.get(x) ?? 0) + 1); });
    return suyos;
  });
  return negocios.filter(function (_, i) {
    return inicios[i].some(function (x) { return dichas.has(x) && veces.get(x) === 1 && !comunes.has(x); });
  });
}

// El encargo lleva las palabras del cliente si el mensaje ya lo dice todo; si parte lo
// dijo en mensajes anteriores, lleva el texto que juntó el asistente.
export function textoDelEncargo(mensaje, delAsistente) {
  // Se comparan todas las palabras, hasta «2» y «kg»: ahí va la cantidad.
  function todas(texto) { return normalizar(texto).split(/[^a-z0-9]+/).filter(Boolean); }
  const dichas = new Set(todas(mensaje));
  return todas(delAsistente).every(function (p) { return dichas.has(p); }) ? mensaje : delAsistente;
}

// Manda lo que contestó el asistente. Solo se conserva lo ya armado cuando la respuesta
// llega sin nada que poner y nadie habló de quitar, o cuando el cliente claramente agrega
// («y unos hielos del Oxxo») y el asistente olvidó repetir lo de otro negocio.
export function conservarArmado(propuesta, recibidos, cerrados, mensaje, reply) {
  const dicho = normalizar(mensaje).replace(/[^a-z0-9ñ]+/g, " ").trim();
  function sigue(item) { return !cerrados.some(function (c) { return c.nombre === item.negocio; }); }
  if (recibidos.length === 0) {
    const quito = pideQuitar(mensaje) || /\b(?:quit|saqu|borr|cancel|elimin|descart)\w*/.test(normalizar(reply));
    return quito && !/^No pude asociar/.test(reply) ? [] : propuesta.filter(sigue);
  }
  if (!AGREGA.test(dicho) || CORRIGE.test(dicho) || pideQuitar(mensaje)) return recibidos;
  // Lo mismo, pero en otro negocio, es un cambio de negocio: no se queda repetido.
  return propuesta.filter(function (item) {
    return sigue(item) && !recibidos.some(function (r) {
      return r.negocio_id === item.negocio_id || normalizar(r.nombre) === normalizar(item.nombre);
    });
  }).concat(recibidos);
}

// Si la app conservó algo que el asistente no repitió, se le dice al cliente.
export function avisoConservados(items, recibidos) {
  if (recibidos.length === 0) return "";
  const nombres = Array.from(new Set(items.filter(function (item) { return !recibidos.includes(item); }).map(function (item) { return item.negocio; })));
  return nombres.length === 0 ? "" : "También sigue lo de " + nombres.join(", ").replace(/, ([^,]*)$/, " y $1") + ".";
}

// Red de seguridad: un negocio que el cliente nombró y que no quedó en el pedido ni
// en la respuesta nunca se pierde en silencio.
export function avisoFaltantes(nombrados, items, cerrados, reply, mensaje = "", carrito = []) {
  if (items.length === 0 || haceUnaPregunta(reply) || pideQuitar(mensaje)) return "";
  const yaEnCarrito = /\b(?:ademas|aparte|ya (?:pedi|tengo|esta|puse))\b/.test(normalizar(mensaje)) ? carrito : [];
  const dicho = normalizar(reply);
  const faltan = nombrados.filter(function (n) {
    return !items.concat(yaEnCarrito).some(function (item) { return item.negocio_id === String(n.id); }) &&
      !cerrados.some(function (c) { return c.nombre === n.name; }) &&
      !dicho.includes(normalizar(n.name));
  }).map(function (n) { return n.name; });
  return faltan.length === 0 ? "" : "No me quedó claro qué va de " + faltan.join(", ").replace(/, ([^,]*)$/, " y $1") + ". ¿Me lo repites?";
}

// Lo que el asistente recuerda: los últimos mensajes, más lo que ya está escrito en
// los encargos de la propuesta y lo que ya pasó al carrito.
export function armarHistorial(mensajes, propuesta, carrito) {
  const notas = [];
  if (carrito.length > 0) {
    notas.push("(Nota de la app: ya está en su carrito, no lo repitas en la propuesta: " + carrito.map(function (item) {
      return (item.tipo === "mandadito" ? "encargo" : item.cantidad + " × " + item.nombre) + " de " + item.negocio;
    }).join("; ") + ")");
  }
  propuesta.forEach(function (item) {
    if (item.tipo === "mandadito") notas.push("(Nota de la app: en la propuesta está el encargo de " + item.negocio + ": " + item.nombre + ")");
  });
  return mensajes
    .filter(function (m) { return m.id !== "bienvenida"; })
    .slice(-MAX_MENSAJES)
    .map(function (m) { return { role: m.rol, text: m.texto }; })
    .concat(notas.map(function (text) { return { role: "bot", text }; }));
}

// «Confírmalo» siempre confirma. Un «sí» suelto solo confirma si el bot no acaba de
// preguntar otra cosa («¿De cuál farmacia?»): en ese caso es la respuesta a su pregunta.
export function esConfirmacion(texto, ultimoDelBot = "") {
  const dicho = normalizar(texto).replace(/[^a-z0-9ñ ]+/g, " ").replace(/\s+/g, " ").trim()
    .replace(/ (?:por favor|porfa|porfavor|gracias)$/, "");
  if (/^(?:si )?(?:confirmo|confirmar|confirmalo|agregalo|agregalos|agregar|pasalo al carrito|asi esta bien|esta bien asi)$/.test(dicho)) return true;
  if (!/^(?:si|ok|okay|okey|dale|va|sale|orale|correcto|asi es|perfecto|listo|(?:(?:eso )?es todo|seria todo|nada mas|asi nada mas)(?: nada mas)?)$/.test(dicho)) return false;
  const pregunta = normalizar(ultimoDelBot).match(/[^.!?¿]*\?\s*$/);
  return !pregunta || /carrito|confirm|asi esta bien|esta bien asi|todo bien/.test(pregunta[0]);
}

export function esCancelacion(texto) {
  return /^(?:cancel(?:a|ar|alo)?|olvida(?:lo)?|borra(?:lo)?(?: todo)?|descarta(?:lo)?|no quiero(?: nada)?|empezar de nuevo)[.! ]*$/.test(
    normalizar(texto),
  );
}

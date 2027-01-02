/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Reconoce a qué negocio de Mandaditos se refiere el cliente cuando pide un encargo.

const INTENCION = /\b(?:ve|vete|vaya|vayas|vayan|ir|pasa|pasate|pase|pasen|compra|comprame|comprar|compras|compre|compren|trae|traeme|traer|traiga|traigan|traiganme|consigue|consigueme|encarga|encargar|manda|mandame|pide|pideme|recoge|recojan|quiero|quisiera|necesito|ocupo|haz|hazme|hagan|lleva|llevame|mandadito|mandado|encargo)\b/;

const ARTICULOS = new Set(["de", "del", "la", "el", "los", "las", "the", "mi", "tienda", "tiendas", "mandadito", "mandaditos"]);

// Palabras de todos los días que también están en nombres de negocios.
// Por sí solas no identifican a ninguno: hace falta el nombre completo.
const COMUNES = new Set([
  "activo", "almeja", "almendra", "barra", "burger", "cabo", "cafe", "canasta", "carbon", "carne", "carnes",
  "carniceria", "casa", "catedral", "cemitas", "chido", "clara", "clinica", "cochinito", "coffee", "comer",
  "cortes", "crepas", "depot", "express", "farmacia", "farmacias", "feliz", "fresas", "gallo", "gigante",
  "gran", "hospital", "marea", "marquesitas", "norte", "ocho", "oriental", "panaderia", "pastor", "pequeno",
  "pizza", "pizzas", "pollo", "pollos", "premier", "prime", "productos", "queen", "ramen", "salsa", "santa",
  "seven", "shop", "stop", "super", "supermercado", "supermercados", "servicio", "sushi", "taco", "tacos",
  "veterinaria", "veterinario", "viejo", "zapata",
  "aguacates", "ahumados", "antojitos", "barbacoa", "birria", "carnitas", "corazon", "costillas", "crepa", "cubiertos",
  "francisco", "fresa", "hamburguesas", "hijos", "lavanderia", "lomas", "maiz", "mercadito", "pozoleria", "tortas", "tortilleria",
]);

function palabrasDe(texto) {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’`´]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/ s(?= |$)/g, "s")
    .split(" ")
    .filter(Boolean);
}

export function identifica(palabra) {
  if (COMUNES.has(palabra) || ARTICULOS.has(palabra)) return false;
  return palabra.length >= 3 ? /[a-z]/.test(palabra) : /[a-z]/.test(palabra) && /[0-9]/.test(palabra);
}

// Todos los negocios que el cliente nombra, tengan menú o sean de Mandaditos.
export function negociosNombrados(texto, negocios) {
  const palabras = palabrasDe(texto);
  const mensaje = palabras.join(" ");

  // Se comparan todos los negocios, para no confundir un restaurante con menú con una tienda de Mandaditos.
  const candidatos = negocios.map(function (negocio) {
    return {
      negocio,
      nombre: palabrasDe(negocio.name),
    };
  });
  const veces = new Map();
  candidatos.forEach(function (candidato) {
    new Set(candidato.nombre).forEach(function (palabra) { veces.set(palabra, (veces.get(palabra) ?? 0) + 1); });
  });
  // «wal mart» y «mc donalds» también cuentan como una sola palabra.
  const dichas = new Set(palabras);
  palabras.forEach(function (palabra, i) {
    if (i > 0) dichas.add(palabras[i - 1] + palabra);
  });

  const porNombre = candidatos.filter(function (candidato) {
    return candidato.nombre.length > 0 && (" " + mensaje + " ").includes(" " + candidato.nombre.join(" ") + " ");
  });
  const usadas = new Set(porNombre.flatMap(function (candidato) { return candidato.nombre; }));
  const porPalabra = candidatos.filter(function (candidato) {
    return !porNombre.includes(candidato) && candidato.nombre.some(function (palabra) {
      return veces.get(palabra) === 1 && !usadas.has(palabra) && identifica(palabra) && dichas.has(palabra);
    });
  });
  return porNombre.concat(porPalabra).map(function (candidato) { return candidato.negocio; });
}

export function detectarComerciosMandadito(texto, negocios) {
  if (!INTENCION.test(palabrasDe(texto).join(" "))) return [];
  return negociosNombrados(texto, negocios).filter(function (negocio) {
    return palabrasDe(negocio.category).join(" ") === "mandaditos";
  });
}

const RELLENO = /^(?:hola|oye|changuito|changuibot|buen|buenos|buenas|dia|dias|tardes|noches|por|favor|porfa|me|nos|puedes|podrias|pueden|que|un|una|unos|unas|a|al|en|y|de|del|la|el|los|las|ve|vete|ir|vayan|vaya|pasa|pasen|pase|compra|comprame|compren|trae|traeme|traiganme|manda|mandame|pide|pideme|encarga|encargame|haz|hazme|hagan|quiero|quisiera|necesito|ocupo|mandadito|mandado|encargo|pedido|tienda)$/;

// Respaldo para cuando el asistente no contesta: solo responde si el mensaje es, sin
// duda, para una sola tienda («De la Oriental quiero un kilo de carne»). Si trae algo
// antes de nombrarla, o suena a otro negocio, regresa null para no mandarle todo a ella.
export function encargoDeUnaTienda(texto, negocios) {
  const tiendas = detectarComerciosMandadito(texto, negocios);
  if (tiendas.length !== 1) return null;
  const tienda = tiendas[0];
  const suyas = new Set(palabrasDe(tienda.name));
  const palabras = palabrasDe(texto);
  const inicio = palabras.findIndex(function (p, i) {
    return !RELLENO.test(p) && (suyas.has(p) || suyas.has((palabras[i - 1] ?? "") + p) || suyas.has(p + (palabras[i + 1] ?? "")));
  });
  if (inicio < 0 || !palabras.slice(0, inicio).every(function (p) { return RELLENO.test(p); })) return null;
  const resto = palabras.slice(inicio).filter(function (p) { return p.length >= 5 && !suyas.has(p); }).map(function (p) { return p.slice(0, 5); });
  const suenaAOtro = negocios.some(function (negocio) {
    return negocio !== tienda && palabrasDe(negocio.name).some(function (p) {
      return p.length >= 5 && identifica(p) && resto.includes(p.slice(0, 5));
    });
  });
  return suenaAOtro ? null : tienda;
}

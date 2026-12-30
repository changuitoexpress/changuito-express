/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Reconoce a qué negocio de Mandaditos se refiere el cliente cuando pide un encargo.

const INTENCION = /\b(?:ve|vete|vaya|vayas|vayan|ir|pasa|pasate|pase|pasen|compra|comprame|comprar|compras|compre|compren|trae|traeme|traer|traiga|traigan|traiganme|consigue|consigueme|encarga|encargar|manda|mandame|pide|pideme|recoge|recojan|quiero|quisiera|necesito|ocupo)\b/;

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

function identifica(palabra) {
  if (COMUNES.has(palabra) || ARTICULOS.has(palabra)) return false;
  return palabra.length >= 3 ? /[a-z]/.test(palabra) : /[a-z]/.test(palabra) && /[0-9]/.test(palabra);
}

export function detectarComerciosMandadito(texto, negocios) {
  const palabras = palabrasDe(texto);
  const mensaje = palabras.join(" ");
  if (!INTENCION.test(mensaje)) return [];

  // Se comparan todos los negocios, para no confundir un restaurante con menú con una tienda de Mandaditos.
  const candidatos = negocios.map(function (negocio) {
    return {
      negocio,
      nombre: palabrasDe(negocio.name),
      esMandadito: palabrasDe(negocio.category).join(" ") === "mandaditos",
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
  return porNombre.concat(porPalabra)
    .filter(function (candidato) { return candidato.esMandadito; })
    .map(function (candidato) { return candidato.negocio; });
}

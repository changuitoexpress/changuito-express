import assert from "node:assert/strict";
import test from "node:test";
import { negociosNombrados } from "../src/detectarMandadito.js";
import {
  RENGLON_MANDADITO, armarHistorial, armarPropuesta, avisoCerrados, avisoConservados, avisoFaltantes, conservarArmado, esCancelacion, esConfirmacion, haceUnaPregunta, negociosQueSuenan, pideQuitar, prepararCatalogo, textoDelEncargo,
} from "../src/changuiBot.js";

const negocios = [
  { id: "super", name: "ChanguiSuper", category: "Tiendita", phone_number: "5550000001" },
  { id: "panareo", name: "Panareo", category: "Pizzeria" },
  { id: "oriental", name: "La Oriental", category: "Mandaditos" },
  { id: "oxxo", name: "Oxxo", category: "Mandaditos" },
  { id: "berenjena", name: "La Berenjena", category: "Pizzeria", cerrado: "abre mañana a las 13:00" },
];
const productos = [
  { id: "coca", merchant_id: "super", name: "Coca-Cola Original 3 L", price: 45 },
  { id: "pizza", merchant_id: "panareo", name: "Pizza Pepperoni", price: 165 },
  { id: "pizza2", merchant_id: "berenjena", name: "Pizza Pepperoni", price: 170 },
  { id: "sinprecio", merchant_id: "panareo", name: "Calzone", price: 0 },
  { id: "huerfano", merchant_id: "ya-no-existe", name: "Nada", price: 10 },
];
function estadoDe(n) { return n.cerrado ? { abierto: false, detalle: n.cerrado } : { abierto: true, detalle: "" }; }
function preparar(texto, extra = {}) {
  return prepararCatalogo({ productos, negocios, texto, sePuedeVender: function (p) { return p.price > 0; }, estadoDe, ...extra });
}
function clave(c, nombre, negocio) {
  return c.catalog.find(function (r) { return r.name === nombre && r.merchantName.startsWith(negocio); }).id;
}

test("catálogo: lleva menús y tiendas de encargo, con claves cortas y sin ids reales", function () {
  const c = preparar("hola");
  assert.deepEqual(c.catalog.filter(function (r) { return r.name === RENGLON_MANDADITO; }).map(function (r) { return r.merchantName; }), ["La Oriental", "Oxxo"]);
  assert.deepEqual(c.catalog.filter(function (r) { return r.name !== RENGLON_MANDADITO; }).map(function (r) { return r.name; }), ["Coca-Cola Original 3 L", "Pizza Pepperoni", "Pizza Pepperoni"]);
  assert.ok(c.catalog.every(function (r) { return /^[PN]_\d+$/.test(r.id) && /^N_\d+$/.test(r.merchantId); }));
  assert.match(c.catalog.find(function (r) { return r.merchantName.startsWith("La Berenjena"); }).merchantName, /CERRADO AHORA, abre mañana/);
});

test("el pedido que probó Gallo queda repartido en tres negocios", function () {
  const c = preparar("Hola, quiero una Coca-Cola de 3 litros. De la Oriental quiero un kilo de carne árabe. De Panaria una pizza de pepperoni.");
  const { items, cerrados } = armarPropuesta({
    items: [{ id: clave(c, "Coca-Cola Original 3 L", "ChanguiSuper"), quantity: 1 }, { id: clave(c, "Pizza Pepperoni", "Panareo"), quantity: 1 }],
    mandaditos: [{ id: clave(c, RENGLON_MANDADITO, "La Oriental"), texto: "un kilo de carne árabe" }],
  }, c, estadoDe);
  assert.deepEqual(items.map(function (i) { return [i.negocio, i.nombre, i.precio, i.cantidad, i.tipo]; }), [
    ["ChanguiSuper", "Coca-Cola Original 3 L", 45, 1, "producto"],
    ["Panareo", "Pizza Pepperoni", 165, 1, "producto"],
    ["La Oriental", "un kilo de carne árabe", 0, 1, "mandadito"],
  ]);
  assert.deepEqual(items.map(function (i) { return i.negocio_id; }), ["super", "panareo", "oriental"]);
  assert.deepEqual(cerrados, []);
  assert.equal(c.claveDe(items[0]), clave(c, "Coca-Cola Original 3 L", "ChanguiSuper"));
  assert.equal(c.claveDe(items[2]), clave(c, RENGLON_MANDADITO, "La Oriental"));
});

test("no entra lo inventado, las cantidades raras ni un encargo a un negocio con menú", function () {
  const c = preparar("x");
  const { items } = armarPropuesta({
    items: [{ id: "P_999", quantity: 1 }, { id: "coca", quantity: 1 }, { id: clave(c, "Pizza Pepperoni", "Panareo"), quantity: 1.5 }, { id: "P_4", quantity: 1 }],
    mandaditos: [{ id: "N_2", texto: "algo" }, { id: "N_3", texto: " " }, null],
  }, c, estadoDe);
  assert.deepEqual(items, []);
  assert.deepEqual(armarPropuesta(null, c, estadoDe), { items: [], cerrados: [] });
});

test("lo de un negocio cerrado no entra y se avisa", function () {
  const c = preparar("x");
  const r = armarPropuesta({ items: [{ id: clave(c, "Pizza Pepperoni", "La Berenjena"), quantity: 1 }] }, c, estadoDe);
  assert.deepEqual(r.items, []);
  assert.equal(avisoCerrados(r.cerrados), "La Berenjena ahorita no está atendiendo; abre mañana a las 13:00.");
});

test("si se pierde un negocio que el cliente nombró, lo dice", function () {
  const texto = "quiero una pizza de Panareo y unos hielos del Oxxo";
  const solo = [{ negocio_id: "panareo" }];
  assert.equal(avisoFaltantes(negociosNombrados(texto, negocios), solo, [], "Va, revísalo."), "No me quedó claro qué va de Oxxo. ¿Me lo repites?");
  assert.equal(avisoFaltantes(negociosNombrados(texto, negocios), solo, [], "¿Qué hielos del Oxxo?"), "");
  assert.equal(avisoFaltantes(negociosNombrados(texto, negocios), [], [], "¿De qué tamaño?"), "");
});

test("con un catálogo del tamaño real cabe en el límite del servidor y no deja fuera lo que se nombra", function () {
  const muchos = Array.from({ length: 150 }, function (_, i) { return { id: "11111111-2222-3333-4444-5555555555" + i, name: "Negocio de nombre larguito " + i, category: i < 126 ? "Mandaditos" : "Taqueria" }; })
    .concat([{ id: "pan", name: "Panareo", category: "Pizzeria" }]);
  const carta = Array.from({ length: 700 }, function (_, i) { return { id: "p" + i, merchant_id: muchos[126 + (i % 24)].id, name: "Platillo de la casa con nombre largo " + i, price: 100 }; })
    .concat([{ id: "pizza", merchant_id: "pan", name: "Pizza Pepperoni", price: 165 }]);
  const c = prepararCatalogo({ productos: carta, negocios: muchos, texto: "de panaria una pizza de peperoni", sePuedeVender: function () { return true; }, estadoDe });
  assert.ok(c.catalog.length <= 850);
  assert.ok(c.catalog.some(function (r) { return r.name === "Pizza Pepperoni"; }));
  assert.ok(Buffer.byteLength(JSON.stringify(c.catalog)) < 118_000);
});

test("la memoria incluye los encargos de la propuesta y lo que ya está en el carrito", function () {
  const h = armarHistorial(
    [{ id: "bienvenida", rol: "bot", texto: "¡Hola!" }, { id: "u1", rol: "user", texto: "de la oriental un kilo de carne" }],
    [{ tipo: "mandadito", negocio: "La Oriental", nombre: "un kilo de carne" }, { tipo: "producto", negocio: "Panareo", nombre: "Pizza" }],
    [{ tipo: "producto", negocio: "ChanguiSuper", nombre: "Coca", cantidad: 2 }],
  );
  assert.equal(h.length, 3);
  assert.deepEqual(h[0], { role: "user", text: "de la oriental un kilo de carne" });
  assert.match(h[1].text, /2 × Coca de ChanguiSuper/);
  assert.match(h[2].text, /encargo de La Oriental: un kilo de carne/);
});

test("un sí suelto no confirma si el bot preguntó otra cosa", function () {
  for (const si of ["sí", "Sí, por favor", "va", "dale", "perfecto", "eso es todo", "eso es todo, nada más", "nada más gracias", "ok."]) assert.ok(esConfirmacion(si, "Revísalo y toca Confirmar."), si);
  assert.equal(esConfirmacion("sí", "Va la pizza. ¿También quieres un refresco?"), false);
  assert.ok(esConfirmacion("sí", "¿Lo paso al carrito?"));
  assert.ok(esConfirmacion("confírmalo", "¿También quieres un refresco?"));
  assert.ok(esConfirmacion("agrégalo", ""));
  for (const no of ["sí pero sin la pizza", "va a ser para llevar", "no", "quita la coca"]) assert.equal(esConfirmacion(no, ""), false, no);
  for (const c of ["cancela", "bórralo todo", "no quiero nada", "olvídalo"]) assert.ok(esCancelacion(c), c);
  assert.equal(esCancelacion("no quiero cebolla"), false);
});

test("«cocas» en plural encuentra la Coca-Cola aunque el catálogo se recorte", function () {
  const carta = Array.from({ length: 900 }, function (_, i) { return { id: "r" + i, merchant_id: "panareo", name: "Relleno " + i, price: 10 }; }).concat(productos);
  const c = preparar("dos cocas de 3 litros", { productos: carta });
  assert.ok(c.catalog.length <= 850);
  assert.ok(c.catalog.some(function (r) { return r.name === "Coca-Cola Original 3 L"; }));
});

test("un nombre mal dictado suena al negocio; la comida no se confunde con uno", function () {
  const suena = function (t) { return negociosQueSuenan(t, negocios.concat([{ id: "barb", name: "La Barbacoa del Rey", category: "Barbacoa" }]), productos).map(function (n) { return n.name; }); };
  assert.deepEqual(suena("De Panaria una pizza de pepperoni"), ["Panareo"]);
  assert.deepEqual(suena("un kilo de barbacoa y una pizza"), []);
});

test("el aviso de negocio faltante no estorba cuando no toca", function () {
  const pan = [negocios[1]]; const otro = [{ negocio_id: "super" }];
  assert.match(avisoFaltantes(pan, otro, [], "Va.", "una pizza de panareo"), /Panareo/);
  assert.equal(avisoFaltantes(pan, otro, [], "Listo, la quité.", "ya no quiero la de Panareo"), "");
  assert.equal(avisoFaltantes(pan, otro, [], "Va.", "además de la pizza de Panareo, una coca", [{ negocio_id: "panareo" }]), "");
  assert.match(avisoFaltantes(pan, otro, [], "Va. ¿Algo más?", "una pizza de panareo"), /Panareo/);
  assert.equal(avisoFaltantes(pan, otro, [], "¿De qué tamaño?", "una pizza de panareo"), "");
  assert.ok(pideQuitar("quítala porfa"));
  assert.equal(pideQuitar("¿cuánto tarda?"), false);
});

test("el encargo no pierde lo que el cliente dijo en un mensaje anterior", function () {
  assert.equal(textoDelEncargo("ve al Oxxo", "unas pilas y un encendedor"), "unas pilas y un encendedor");
  assert.equal(textoDelEncargo("hola, de la Oriental quiero un kilo de carne árabe.", "un kilo de carne árabe"), "hola, de la Oriental quiero un kilo de carne árabe.");
});

test("la cantidad dicha antes no se pierde en el encargo", function () {
  assert.equal(textoDelEncargo("De la Oriental quiero la carne árabe", "2 kg de carne árabe"), "2 kg de carne árabe");
});

const pizza = { nombre: "Pizza", negocio: "Panareo", negocio_id: "panareo" };
const coca = { nombre: "Coca", negocio: "ChanguiSuper", negocio_id: "super" };
const hielo = { nombre: "hielo", negocio: "Oxxo", negocio_id: "oxxo" };

test("una respuesta a medias no borra lo que ya estaba armado", function () {
  assert.deepEqual(conservarArmado([pizza], [hielo], [], "y del Oxxo hielo", "Va."), [pizza, hielo]);
  assert.deepEqual(conservarArmado([pizza], [hielo], [], "también unos hielos", "Va."), [pizza, hielo]);
  for (const t of ["eso es todo, nada más", "¿cuánto tarda?", "sería solo eso"]) assert.deepEqual(conservarArmado([pizza], [], [], t, "Revísalo."), [pizza], t);
  assert.deepEqual(conservarArmado([pizza], [], [{ nombre: "La Berenjena" }], "y una pizza de la berenjena", "Va."), [pizza]);
  assert.deepEqual(conservarArmado([pizza], [], [], "quita eso", "No pude asociar eso con ningún menú."), [pizza]);
  assert.deepEqual(conservarArmado([pizza], [], [{ nombre: "Panareo" }], "y ya", "Va."), []);
});

test("lo que el cliente quita o cambia de negocio sí se va", function () {
  for (const t of ["sin la coca", "siempre no la coca", "la coca no", "nada más la pizza", "deja fuera la coca", "quita la coca", "no, la pizza era de Panareo", "sí", "Walmart"]) {
    assert.deepEqual(conservarArmado([pizza, coca], [pizza], [], t, "Listo."), [pizza], t);
  }
  assert.deepEqual(conservarArmado([coca], [], [], "la coca no", "Listo, ya la quité."), []);
  assert.deepEqual(conservarArmado([coca], [], [], "quítala", "Va."), []);
});

test("cambiar de negocio empezando con «y» no deja el pedido repetido", function () {
  const enOxxo = { ...hielo, nombre: "hielo" }; const enWalmart = { negocio: "Walmart", negocio_id: "walmart", nombre: "hielo" };
  const p = { ...pizza, nombre: "Pizza" };
  assert.deepEqual(conservarArmado([p, enOxxo], [p, enWalmart], [], "y el hielo que sea del walmart", "Va."), [p, enWalmart]);
  assert.deepEqual(conservarArmado([p, enOxxo], [enWalmart], [], "y el hielo del walmart", "Va."), [p, enWalmart]);
  assert.equal(avisoConservados([p, enWalmart], [enWalmart]), "También sigue lo de Panareo.");
  assert.equal(avisoConservados([p], [p]), "");
});

test("quitar, cambiar y volver a pedir en un pedido de tres negocios", function () {
  const P = { ...pizza, nombre: "Pizza", cantidad: 1 }; const C = { ...coca, nombre: "Coca", cantidad: 1 };
  const O = { negocio: "La Oriental", negocio_id: "oriental", nombre: "un kilo de carne" };
  const pasos = [
    ["y quítame la coca", [P, O], [P, O]],
    ["siempre sí la coca", [P, C, O], [P, C, O]],
    ["que sean tres cocas", [P, { ...C, cantidad: 3 }, O], [P, { ...C, cantidad: 3 }, O]],
    ["ya no vayas a la oriental", [P, C], [P, C]],
    ["y de la oriental medio kilo", [P, C, { ...O, nombre: "medio kilo" }], [P, C, { ...O, nombre: "medio kilo" }]],
    ["quita todo", [], []],
    ["pizza", [P], [P]],
  ];
  let armado = [P, C, O];
  for (const [mensaje, recibido, queda] of pasos) {
    armado = conservarArmado(armado, recibido, [], mensaje, "Va.");
    assert.deepEqual(armado, queda, mensaje);
  }
});

test("una pregunta de verdad no se confunde con una despedida", function () {
  assert.equal(haceUnaPregunta("Va. ¿Algo más?"), false);
  assert.equal(haceUnaPregunta("Va. ¿Así está bien?"), false);
  assert.equal(haceUnaPregunta("¿Está bien si va el hielo del Oxxo?"), true);
});

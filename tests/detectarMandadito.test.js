import assert from "node:assert/strict";
import test from "node:test";
import { detectarComerciosMandadito } from "../src/detectarMandadito.js";

const negocios = [
  "Walmart", "Oxxo", "Chedraui Selecto", "Farmacias Guadalajara", "Farmacias Benavides", "Farmacias Del Ahorro",
  "Dominos Pizza", "Jarochos Pizza", "Pollo Feliz", "Tacos El Diego", "Taco Cabo", "Sushi Seven", "SushiItto",
  "Seven Eleven", "Starbucks", "Mi Viejo Cafe", "Office Depot", "Casa De Carnes Las Maravillas", "La Comer",
  "Super Rola", "Tiendas 3B", "Waldo s", "Carls Jr", "McDonalds", "Santa Clara", "Burger King", "Dairy Queen",
].map(function (name) { return { name, category: "Mandaditos" }; }).concat([{ name: "Wings Army", category: "Alitas" }, { name: "Tacos Benavides", category: "Taquerías" }]);

function detecta(texto) {
  return detectarComerciosMandadito(texto, negocios).map(function (negocio) { return negocio.name; });
}

const casos = {
  "Ve al Walmart y cómprame leche y huevos": ["Walmart"],
  "Ve al Walmart, cómprame leche": ["Walmart"],
  "Pasa por Walmart.": ["Walmart"],
  "ve a wal mart por leche": ["Walmart"],
  "Necesito que vayan al Walmart": ["Walmart"],
  "ve a Chedraui: leche y pan": ["Chedraui Selecto"],
  "Tráeme un café del Starbucks": ["Starbucks"],
  "compra en Farmacias Guadalajara un paracetamol": ["Farmacias Guadalajara"],
  "quiero una pizza de Domino's": ["Dominos Pizza"],
  "tráeme un pollo de Pollo Feliz": ["Pollo Feliz"],
  "ve al 7 eleven por hielos": ["Seven Eleven"],
  "ve al Seven Eleven": ["Seven Eleven"],
  "tráeme sushi de Sushi Itto": ["SushiItto"],
  "compra en el 3B": ["Tiendas 3B"],
  "ve a Waldo's": ["Waldo s"],
  "tráeme algo de Carl's Jr": ["Carls Jr"],
  "ve a la Comer por pan": ["La Comer"],
  "Ve al Oxxo y al Walmart": ["Walmart", "Oxxo"],
  // Sin un negocio claro, el pedido sigue al asistente normal.
  "compra algo de comer": [],
  "cómprame una pizza": [],
  "compra pollo": [],
  "tráeme unos tacos y sushi": [],
  "compra una casa": [],
  "ve a Home Depot": [],
  "tráeme alitas de Wings Army": [],
  "quiero dos órdenes de Tacos Benavides": [],
  "¿Walmart está abierto?": [],
  "": [],
};

for (const [texto, esperado] of Object.entries(casos)) {
  test("encargo: " + (texto || "(vacío)"), function () {
    assert.deepEqual(detecta(texto).sort(), esperado.slice().sort());
  });
}

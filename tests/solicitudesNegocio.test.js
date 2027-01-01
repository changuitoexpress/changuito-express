import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { columnasHorario, fichaParecida, saleEnLaApp } from "../src/fichaNegocio.js";

const leer = (ruta) => readFile(new URL("../" + ruta, import.meta.url), "utf8");
const trozo = (texto, desde, hasta) => texto.slice(texto.indexOf(desde), texto.indexOf(hasta, texto.indexOf(desde)));
const llano = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// Estos giros no son comida: se proponen en Mandaditos, donde «Más negocios» recoge los que no caen en otra sección.
const MANDADITOS = ["Abarrotes", "Frutas y Verduras", "Carnicería o pollería", "Farmacia", "Papelería", "Mascotas", "Lavandería", "Otro"];

test("cada giro del registro termina en una sección que se ve en la app", async () => {
  const [registro, solicitudes, tablero] = await Promise.all([leer("src/RegistroNegocio.tsx"), leer("src/admin/AdminSolicitudes.tsx"), leer("src/Dashboard.tsx")]);
  const giros = [...trozo(registro, "const GIROS = [", "];").matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  const categoria = Object.fromEntries([...trozo(solicitudes, "const CATEGORIA", "};").matchAll(/'([^']+)': '([^']+)'/g)].map((m) => [m[1], m[2]]));
  const secciones = [...trozo(tablero, "const SECCIONES_REST = [", "\n];").matchAll(/cats: \["([^"]+)"\]/g)].map((m) => m[1]);
  const alias = Object.fromEntries([...trozo(tablero, "const alias", "};").matchAll(/"?([a-z ]+)"?: "([^"]+)"/g)].map((m) => [m[1], m[2]]));
  assert.ok(giros.length > 20 && secciones.length > 20);
  for (const giro of giros) {
    if (MANDADITOS.includes(giro)) { assert.equal(categoria[giro], undefined, giro); continue; }
    const c = llano(categoria[giro] ?? "");
    assert.ok(secciones.includes(alias[c] ?? c), `«${giro}» no cae en ninguna sección de Restaurantes`);
  }
  assert.match(tablero, /titulo: "Más negocios"/);
});

const turno = (dia, apertura = "09:00", cierre = "18:00") => ({ dia, apertura, cierre });

test("quitar todos los días cierra el negocio y volver a marcarlos lo abre", () => {
  assert.deepEqual(columnasHorario([]), { horario_semanal: null, horario_apertura: null, horario_cierre: null, is_open: false });
  const fila = columnasHorario([turno(3), turno(1), turno(2, "10:00", "14:00")]);
  assert.equal(fila.is_open, true);
  assert.deepEqual(fila.horario_semanal.map((t) => t.dia), [1, 2, 3]);
  assert.deepEqual([fila.horario_apertura, fila.horario_cierre], ["09:00", "18:00"]);
});

test("un negocio sale en la app si está abierto o tiene horario", () => {
  assert.equal(saleEnLaApp({ is_open: true }), true);
  assert.equal(saleEnLaApp({ is_open: false, horario_semanal: [turno(1)] }), true);
  assert.equal(saleEnLaApp({ is_open: false, horario_semanal: null, horario_apertura: null }), false);
  assert.equal(saleEnLaApp(undefined), false);
});

test("la ficha sugerida no confunde negocios", () => {
  const fichas = [
    { id: "1", name: "Dulce", phone_number: "522221110000" },
    { id: "2", name: "Dulce Antojo", phone_number: null },
    { id: "3", name: "Pollos", phone_number: "222 999 0000" },
    { id: "4", name: "Cemitas", phone_number: "52 222 999 0000" },
    { id: "5", name: "Tortas Lupita", phone_number: "2225556666" },
  ];
  const pide = (nombre, telefono = "2220000001", merchant_id = null) => fichaParecida({ nombre, telefono, merchant_id }, fichas);
  assert.deepEqual([pide("dulce antojo").ficha.id, pide("dulce antojo").igual], ["2", true]);
  assert.deepEqual([pide("Dulce Antojito").ficha.id, pide("Dulce Antojito").igual], ["1", false]);
  assert.equal(pide("Otro negocio", "2229990000"), null, "un teléfono que usan dos fichas no identifica a nadie");
  assert.deepEqual([pide("Lonches", "2225556666").ficha.id, pide("Lonches", "2225556666").igual], ["5", false]);
  assert.equal(pide("Dulce Antojo", "2220000001", "2").ficha.id, "1");
});

test("el SQL de solicitudes limita las fotos por persona y revisa que existan", async () => {
  const sql = await leer("supabase_solicitudes_negocio.sql");
  assert.match(sql, /count\(\*\) < 40 FROM storage\.objects/);
  assert.match(sql, /auth\.uid\(\)\)::text AND public\.cabe_otra_foto_solicitud\(\)\)/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.cabe_otra_foto_solicitud\(\) FROM PUBLIC, anon/);
  assert.match(sql, /NOT EXISTS \(SELECT 1 FROM storage\.objects o/);
});

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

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

test("quitar todos los días cierra el negocio en vez de dejarlo siempre abierto", async () => {
  const negocios = await leer("src/admin/AdminNegocios.tsx");
  assert.match(negocios, /if \(editando\.semana\.length === 0\) fila\.is_open = false;/);
});

test("el SQL de solicitudes limita las fotos por persona y revisa que existan", async () => {
  const sql = await leer("supabase_solicitudes_negocio.sql");
  assert.match(sql, /count\(\*\) < 40 FROM storage\.objects/);
  assert.match(sql, /auth\.uid\(\)\)::text AND public\.cabe_otra_foto_solicitud\(\)\)/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.cabe_otra_foto_solicitud\(\) FROM PUBLIC, anon/);
  assert.match(sql, /NOT EXISTS \(SELECT 1 FROM storage\.objects o/);
});

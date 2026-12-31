import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { faltaVolante, registrarVolante, textoVolante } from "../src/volantes.js";

function base(respuesta, llamadas = []) {
  return { rpc: function (nombre, datos) { llamadas.push([nombre, datos]); return respuesta(); } };
}

test("solo se pregunta al cerrar una entrega en camino", function () {
  assert.equal(faltaVolante("en_camino", null, true), true);
  assert.equal(faltaVolante("en_camino", "otra cosa", true), true);
  assert.equal(faltaVolante("en_camino", "entregado", true), false);
  assert.equal(faltaVolante("en_camino", "sin_volantes", true), false);
  assert.equal(faltaVolante("pendiente", null, true), false);
});

test("con la pregunta apagada nadie se detiene", function () {
  assert.equal(faltaVolante("en_camino", null, false), false);
});

test("guarda la respuesta con la función de la base", async function () {
  const llamadas = [];
  const ok = await registrarVolante(base(async function () { return { data: true, error: null }; }, llamadas), "p1", "entregado");
  assert.equal(ok, true);
  assert.deepEqual(llamadas, [["registrar_volante", { p_pedido_id: "p1", p_volante: "entregado" }]]);
});

test("si la base falla, truena o no contesta, la entrega puede seguir", async function () {
  const avisar = console.warn;
  console.warn = function () {};
  try {
    assert.equal(await registrarVolante(base(async function () { return { data: null, error: { message: "no existe la función" } }; }), "p1", "entregado"), false);
    assert.equal(await registrarVolante(base(function () { throw new Error("sin señal"); }), "p1", "entregado"), false);
    assert.equal(await registrarVolante(base(function () { return new Promise(function () {}); }), "p1", "sin_volantes", 20), false);
  } finally {
    console.warn = avisar;
  }
});

test("el panel de administración solo muestra lo que se contestó", function () {
  assert.equal(textoVolante("entregado"), "Volante entregado");
  assert.equal(textoVolante("sin_volantes"), "No traía volantes");
  assert.equal(textoVolante(null), "");
});

test("el SQL solo deja contestar al repartidor asignado y no abre permisos de la tabla", function () {
  const sql = readFileSync(new URL("../supabase_volantes.sql", import.meta.url), "utf8");
  assert.match(sql, /p\.repartidor_id = auth\.uid\(\)/);
  assert.match(sql, /p\.estatus = 'en_camino'/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.registrar_volante\(uuid, text\) FROM PUBLIC, anon/);
  assert.doesNotMatch(sql, /GRANT (?:ALL|UPDATE|INSERT)|DROP TABLE|DELETE FROM|TRUNCATE/i);
});

import test from "node:test";
import assert from "node:assert/strict";
import {
  tasaComision,
  baseComisionable,
  repartoPedido,
  sumarComisiones,
  porcentajeTexto,
} from "../src/comisiones.js";

test("la tasa acepta fracción o porcentaje y usa 10% si falta", function () {
  assert.equal(tasaComision(0.15), 0.15);
  assert.equal(tasaComision(10), 0.1);
  assert.equal(tasaComision(null), 0.1);
  assert.equal(tasaComision("abc"), 0.1);
  assert.equal(tasaComision(-1), 0.1);
  assert.equal(porcentajeTexto(0.1), "10%");
});

test("la comisión no se cobra sobre el envío", function () {
  assert.equal(baseComisionable({ subtotal: 200, total_pagar: 250, costo_envio: 50 }), 200);
  assert.equal(baseComisionable({ subtotal: null, total_pagar: 250, costo_envio: 50 }), 200);
  assert.equal(baseComisionable({ total_pagar: 30, costo_envio: 50 }), 0);
});

test("reparto con la tasa del negocio", function () {
  assert.deepEqual(repartoPedido({ total_pagar: 250, costo_envio: 50 }, 0.1), {
    base: 200,
    comision: 20,
    negocio: 180,
  });
});

test("respeta la ganancia que ya guardó la base de datos", function () {
  assert.deepEqual(repartoPedido({ subtotal: 100, ganancia_admin: 15 }, 0.1), {
    base: 100,
    comision: 15,
    negocio: 85,
  });
  assert.equal(repartoPedido({ subtotal: 100, ganancia_admin: 0 }, 0.1).comision, 10);
});

test("suma por negocio", function () {
  const r = sumarComisiones(
    [
      { negocio_id: "a", subtotal: 100 },
      { negocio_id: "b", subtotal: 100 },
      { negocio_id: "c", subtotal: 100 },
    ],
    { a: 0.1, b: 0.15 },
  );
  assert.deepEqual(r, { base: 300, comision: 35, negocio: 265 });
});

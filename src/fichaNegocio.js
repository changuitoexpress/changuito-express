/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Reglas de la ficha de un negocio en el panel del administrador.

/**
 * Lo que se guarda del horario: los turnos en orden y, como hora general, la que más se
 * repite. is_open va siempre junto: sin horario es lo único que ve el cliente, y el cobro
 * en línea lo revisa aunque haya horario.
 */
export function columnasHorario(semana) {
  const orden = semana.slice().sort(function (a, b) { return a.dia - b.dia; });
  const veces = new Map();
  orden.forEach(function (t) { const k = t.apertura + '|' + t.cierre; veces.set(k, (veces.get(k) ?? 0) + 1); });
  const general = ([...veces].sort(function (a, b) { return b[1] - a[1]; })[0] ?? ['|'])[0].split('|');
  return {
    horario_semanal: orden.length > 0 ? orden : null,
    horario_apertura: general[0] || null,
    horario_cierre: general[1] || null,
    is_open: orden.length > 0,
  };
}

/** ¿El cliente ya lo puede ver abierto en algún momento? */
export function saleEnLaApp(m) {
  return !!m && (!!m.is_open || !!m.horario_apertura || (Array.isArray(m.horario_semanal) && m.horario_semanal.length > 0));
}

function llano(t) { return String(t ?? '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, ''); }
function diez(t) { return String(t ?? '').replace(/\D/g, '').slice(-10); }

/**
 * Ficha que podría ser la misma que la de una solicitud: primero el nombre idéntico, luego
 * el teléfono y al final un nombre parecido. Un teléfono que usan varias fichas (el de
 * Changuito) no identifica a nadie.
 */
export function fichaParecida(solicitud, merchants) {
  const n = llano(solicitud.nombre);
  const tel = diez(solicitud.telefono);
  const otras = merchants.filter(function (m) { return m.id !== solicitud.merchant_id; });
  const igual = n ? otras.find(function (m) { return llano(m.name) === n; }) : null;
  if (igual) return { ficha: igual, igual: true };
  const mismoTel = tel.length === 10 ? merchants.filter(function (m) { return diez(m.phone_number) === tel; }) : [];
  const ficha = (mismoTel.length === 1 && otras.includes(mismoTel[0]) ? mismoTel[0] : null)
    ?? otras.find(function (m) { const o = llano(m.name); return n.length > 3 && o.length > 3 && (o.includes(n) || n.includes(o)); });
  return ficha ? { ficha, igual: false } : null;
}

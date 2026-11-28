/**
 * Reservas de la lista del bebé.
 *
 * Cada fila de la pestaña «Reservas» es UNA reserva de UN artículo:
 *   A id · B Artículo · C Nombre(s) · D Fecha · E Clave para deshacer (no tocar) · F Compartido · G Tipo
 * - Solo puede reservar la primera persona; el artículo queda bloqueado.
 *   Si es un regalo entre varios, se ponen todos los nombres en C («Ana y Pedro»).
 *   (Las columnas F y G quedan de una versión anterior con «unirse», ya desactivada.)
 * - Para liberar una reserva a mano, borra su fila.
 * - Quien reserva recibe una clave (columna E) que guarda su móvil; con ella puede deshacerla.
 * - Columna H «Dispositivo»: código anónimo del móvil/navegador desde el que se reservó.
 * - Pestaña «Historial»: TODO lo que pasa (reservas, anulaciones e intentos rechazados), con fecha y dispositivo.
 *
 * Para actualizar sin cambiar la URL: Implementar → Gestionar implementaciones → editar → Nueva versión.
 */

const HOJA = "Reservas";
const HOJA_LOG = "Historial";
const ID_HOJA = "1e_cceH69aFuRzYERpz1vrO2yqAHmQRIGJAFjIMnC-3A"; // hoja «Reservas lista bebé»
const CABECERA = ["id", "Artículo", "Nombre", "Fecha", "Clave para deshacer (no tocar)", "Compartido", "Tipo", "Dispositivo"];
const CABECERA_LOG = ["Fecha", "Qué ha pasado", "Resultado", "Artículo", "Nombre", "Dispositivo", "id"];

function libro_() { return SpreadsheetApp.openById(ID_HOJA); }

function hoja_() {
  const ss = libro_();
  let sh = ss.getSheetByName(HOJA);
  if (!sh) {
    sh = ss.insertSheet(HOJA);
    sh.appendRow(CABECERA);
    sh.setFrozenRows(1);
  }
  const actual = sh.getRange(1, 1, 1, CABECERA.length).getValues()[0];
  if (actual.join("|") !== CABECERA.join("|")) sh.getRange(1, 1, 1, CABECERA.length).setValues([CABECERA]);
  return sh;
}

// Apunta una línea en la pestaña «Historial» (nunca guarda claves)
function log_(que, resultado, articulo, nombre, dispositivo, id) {
  try {
    const ss = libro_();
    let lg = ss.getSheetByName(HOJA_LOG);
    if (!lg) {
      lg = ss.insertSheet(HOJA_LOG);
      lg.appendRow(CABECERA_LOG);
      lg.setFrozenRows(1);
      lg.getRange(1, 1, 1, CABECERA_LOG.length).setFontWeight("bold");
    }
    lg.appendRow([new Date(), que, resultado, articulo || "", nombre || "", dispositivo || "", id || ""]);
  } catch (err) { /* el historial nunca debe impedir una reserva */ }
}

// { id: { nombres: [...], compartido: bool } }  (sin claves: nunca salen de la hoja)
function leer_() {
  const filas = hoja_().getDataRange().getValues().slice(1);
  const reservas = {};
  for (const f of filas) {
    const id = String(f[0] || ""), nombre = String(f[2] || "");
    if (!id || !nombre) continue;
    if (!reservas[id]) reservas[id] = { nombres: [], compartido: false };
    reservas[id].nombres.push(nombre);
  }
  return reservas;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Evita que un texto se interprete como fórmula en la hoja
function limpio_(s, max) {
  s = String(s || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function doGet() {
  return json_({ ok: true, v: 3, reservas: leer_() });
}

function doPost(e) {
  let datos;
  try { datos = JSON.parse(e.postData.contents); } catch (err) {
    log_("Petición no válida", "rechazado");
    return json_({ ok: false, error: "datos" });
  }
  const id = String(datos.id || "").replace(/[^a-z0-9-]/g, "").slice(0, 80);
  const accion = String(datos.accion || "reservar");
  const dispositivo = String(datos.dispositivo || "").replace(/[^a-z0-9-]/gi, "").slice(0, 40) || "desconocido";
  const nombre = limpio_(datos.nombre, 60);
  const articulo = limpio_(datos.articulo, 120);
  if (!id) { log_("Petición sin artículo", "rechazado", articulo, nombre, dispositivo); return json_({ ok: false, error: "faltan datos" }); }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = hoja_();

    // Quitar una reserva: solo con la clave que se entregó al reservar
    if (accion === "cancelar") {
      const token = String(datos.token || "");
      const filas = sh.getDataRange().getValues();
      let deOtro = null;
      for (let i = filas.length - 1; i >= 1; i--) {
        if (String(filas[i][0]) !== id) continue;
        if (token && String(filas[i][4]) === token) {
          sh.deleteRow(i + 1);
          log_("Quita su reserva", "hecho", String(filas[i][1]), String(filas[i][2]), dispositivo, id);
          return json_({ ok: true, reservas: leer_() });
        }
        deOtro = filas[i];
      }
      log_(deOtro ? "Intenta quitar la reserva de " + String(deOtro[2]) : "Intenta quitar una reserva que no existe",
           "rechazado", deOtro ? String(deOtro[1]) : articulo, "", dispositivo, id);
      return json_({ ok: false, error: "no-es-tuya", reservas: leer_() });
    }

    const reservas = leer_();
    const r = reservas[id];

    // Unirse a un regalo ya reservado está desactivado: si se regala entre varios,
    // quien reserva pone todos los nombres («Ana y Pedro») y el regalo queda bloqueado igual.
    if (accion !== "reservar") {
      log_("Intenta «" + limpio_(accion, 30) + "»", "rechazado", articulo, nombre, dispositivo, id);
      return json_({ ok: false, error: "no-permitido", reservas });
    }
    if (!nombre) { log_("Intenta reservar sin nombre", "rechazado", articulo, "", dispositivo, id); return json_({ ok: false, error: "faltan datos" }); }
    if (r) {
      log_("Intenta reservar algo ya reservado por " + r.nombres.join(", "), "rechazado", articulo, nombre, dispositivo, id);
      return json_({ ok: false, error: "ocupado", reservas });
    }
    const token = Utilities.getUuid();
    sh.appendRow([id, articulo, nombre, new Date(), token, "", "reserva", dispositivo]);
    log_("Reserva", "hecho", articulo, nombre, dispositivo, id);
    return json_({ ok: true, reservas: leer_(), token });
  } finally {
    lock.releaseLock();
  }
}

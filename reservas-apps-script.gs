/**
 * Reservas de la lista del bebé.
 * Pegar en una hoja de Google: Extensiones → Apps Script, sustituir todo por este código,
 * y Implementar → Nueva implementación → Aplicación web
 * (Ejecutar como: Yo · Quién tiene acceso: Cualquier usuario).
 *
 * Las reservas se guardan en la pestaña «Reservas» (se crea sola).
 * Para liberar una reserva, borra su fila en la hoja.
 * Quien reserva recibe una clave (columna E) que su móvil guarda; con ella puede deshacer su propia reserva.
 * Para actualizar sin cambiar la URL: Implementar → Gestionar implementaciones → editar → Nueva versión.
 */

const HOJA = "Reservas";
const ID_HOJA = "1e_cceH69aFuRzYERpz1vrO2yqAHmQRIGJAFjIMnC-3A"; // hoja «Reservas lista bebé»

function hoja_() {
  const ss = SpreadsheetApp.openById(ID_HOJA);
  let sh = ss.getSheetByName(HOJA);
  if (!sh) {
    sh = ss.insertSheet(HOJA);
    sh.appendRow(["id", "Artículo", "Reservado por", "Fecha", "Clave para deshacer (no tocar)"]);
    sh.setFrozenRows(1);
  }
  if (sh.getRange(1, 5).getValue() === "") sh.getRange(1, 5).setValue("Clave para deshacer (no tocar)");
  return sh;
}

function leer_() {
  const filas = hoja_().getDataRange().getValues().slice(1);
  const reservas = {};
  for (const f of filas) if (f[0] && f[2]) reservas[String(f[0])] = String(f[2]);
  return reservas;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Evita que un nombre se interprete como fórmula en la hoja
function limpio_(s, max) {
  s = String(s || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function doGet() {
  return json_({ ok: true, reservas: leer_() });
}

function doPost(e) {
  let datos;
  try { datos = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: "datos" }); }
  const id = String(datos.id || "").replace(/[^a-z0-9-]/g, "").slice(0, 80);
  if (!id) return json_({ ok: false, error: "faltan datos" });

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    // Quitar una reserva: solo con la clave que se entregó al reservar (la guarda el móvil de quien reservó)
    if (datos.accion === "cancelar") {
      const token = String(datos.token || "");
      const sh = hoja_();
      const filas = sh.getDataRange().getValues();
      for (let i = filas.length - 1; i >= 1; i--) {
        if (String(filas[i][0]) === id) {
          if (!token || String(filas[i][4]) !== token) return json_({ ok: false, error: "no-es-tuya", reservas: leer_() });
          sh.deleteRow(i + 1);
          return json_({ ok: true, reservas: leer_() });
        }
      }
      return json_({ ok: false, error: "no-es-tuya", reservas: leer_() });
    }

    const nombre = limpio_(datos.nombre, 40);
    const articulo = limpio_(datos.articulo, 120);
    if (!nombre) return json_({ ok: false, error: "faltan datos" });
    const reservas = leer_();
    if (reservas[id]) return json_({ ok: false, error: "ocupado", nombre: reservas[id], reservas });
    const tokenNuevo = Utilities.getUuid();
    hoja_().appendRow([id, articulo, nombre, new Date(), tokenNuevo]);
    reservas[id] = nombre;
    return json_({ ok: true, reservas, token: tokenNuevo });
  } finally {
    lock.releaseLock();
  }
}

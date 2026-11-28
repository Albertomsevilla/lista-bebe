/**
 * Reservas de la lista del bebé (versión con regalos compartidos).
 *
 * Cada fila de la pestaña «Reservas» es UNA persona en UN artículo:
 *   A id · B Artículo · C Nombre · D Fecha · E Clave para deshacer (no tocar) · F Compartido · G Tipo
 * - La primera persona que reserva un artículo crea la reserva (Tipo «reserva»).
 *   Si marca «Compartido = sí», otras personas pueden unirse (Tipo «se une»).
 * - Para liberar a alguien a mano, borra su fila. Si se borran todas las filas de un artículo, queda libre.
 * - Cada persona recibe una clave (columna E) que guarda su móvil; con ella puede quitarse.
 *
 * Para actualizar sin cambiar la URL: Implementar → Gestionar implementaciones → editar → Nueva versión.
 */

const HOJA = "Reservas";
const ID_HOJA = "1e_cceH69aFuRzYERpz1vrO2yqAHmQRIGJAFjIMnC-3A"; // hoja «Reservas lista bebé»
const CABECERA = ["id", "Artículo", "Nombre", "Fecha", "Clave para deshacer (no tocar)", "Compartido", "Tipo"];
const MAX_PERSONAS = 12;

function hoja_() {
  const ss = SpreadsheetApp.openById(ID_HOJA);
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

// { id: { nombres: [...], compartido: bool } }  (sin claves: nunca salen de la hoja)
function leer_() {
  const filas = hoja_().getDataRange().getValues().slice(1);
  const reservas = {};
  for (const f of filas) {
    const id = String(f[0] || ""), nombre = String(f[2] || "");
    if (!id || !nombre) continue;
    if (!reservas[id]) reservas[id] = { nombres: [], compartido: false };
    reservas[id].nombres.push(nombre);
    if (/^s[ií]$/i.test(String(f[5] || "").trim())) reservas[id].compartido = true;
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
  return json_({ ok: true, v: 2, reservas: leer_() });
}

function doPost(e) {
  let datos;
  try { datos = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: "datos" }); }
  const id = String(datos.id || "").replace(/[^a-z0-9-]/g, "").slice(0, 80);
  const accion = String(datos.accion || "reservar");
  if (!id) return json_({ ok: false, error: "faltan datos" });

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = hoja_();

    // Quitarse de un regalo: solo con la clave que se entregó a esa persona
    if (accion === "cancelar") {
      const token = String(datos.token || "");
      const filas = sh.getDataRange().getValues();
      for (let i = filas.length - 1; i >= 1; i--) {
        if (String(filas[i][0]) === id && token && String(filas[i][4]) === token) {
          // Si se va quien creó un regalo compartido y queda alguien, el siguiente hereda la marca «compartido»
          const eraCompartido = /^s[ií]$/i.test(String(filas[i][5] || "").trim());
          sh.deleteRow(i + 1);
          if (eraCompartido) {
            const resto = sh.getDataRange().getValues();
            for (let j = 1; j < resto.length; j++) {
              if (String(resto[j][0]) === id) { sh.getRange(j + 1, 6).setValue("sí"); break; }
            }
          }
          return json_({ ok: true, reservas: leer_() });
        }
      }
      return json_({ ok: false, error: "no-es-tuya", reservas: leer_() });
    }

    const nombre = limpio_(datos.nombre, 60);
    const articulo = limpio_(datos.articulo, 120);
    if (!nombre) return json_({ ok: false, error: "faltan datos" });
    const reservas = leer_();
    const r = reservas[id];
    const token = Utilities.getUuid();

    if (accion === "unirse") {
      if (!r) return json_({ ok: false, error: "libre", reservas });
      if (!r.compartido) return json_({ ok: false, error: "no-compartido", reservas });
      if (r.nombres.length >= MAX_PERSONAS) return json_({ ok: false, error: "lleno", reservas });
      sh.appendRow([id, articulo, nombre, new Date(), token, "", "se une"]);
      return json_({ ok: true, reservas: leer_(), token });
    }

    // Reservar (primera persona)
    if (r) return json_({ ok: false, error: "ocupado", reservas });
    sh.appendRow([id, articulo, nombre, new Date(), token, datos.compartido ? "sí" : "", "reserva"]);
    return json_({ ok: true, reservas: leer_(), token });
  } finally {
    lock.releaseLock();
  }
}

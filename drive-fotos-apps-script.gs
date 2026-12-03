// Google Apps Script para el álbum privado del Baby Shower de Antonella.
// Antes de publicar, cambia GALLERY_KEY si deseas otra clave y ejecuta
// createGalleryFolder() una vez desde el editor para autorizar Drive.
const GALLERY_KEY = "antonella2026*";
const FOLDER_PROPERTY = "ANTONELLA_GALLERY_FOLDER_ID";

function createGalleryFolder() {
  const properties = PropertiesService.getScriptProperties();
  let folderId = properties.getProperty(FOLDER_PROPERTY);
  if (!folderId) {
    const folder = DriveApp.createFolder("Baby Shower Antonella - Fotos");
    folderId = folder.getId();
    properties.setProperty(FOLDER_PROPERTY, folderId);
  }
  return folderId;
}

function doPost(event) {
  const params = event && event.parameter ? event.parameter : {};
  try {
    const folder = getFolder_();
    if (params.action === "check") {
      if (params.key !== GALLERY_KEY) return json_({ ok: false, error: "Clave incorrecta." });
    }
    if (params.action === "check") return json_({ ok: true });
    if (params.action === "count") {
      if (!/^[a-f0-9-]{20,50}$/i.test(params.guestId || "")) {
        return json_({ ok: false, error: "Identificador de invitado inválido." });
      }
      const count = Number(PropertiesService.getScriptProperties().getProperty("GUEST_UPLOADS_" + params.guestId) || 0);
      return json_({ ok: true, count: count });
    }
    if (params.action === "list") {
      const files = folder.getFiles();
      const photos = [];
      while (files.hasNext()) {
        const file = files.next();
        photos.push({
          name: file.getName(),
          url: file.getUrl(),
          thumbnail: "https://drive.google.com/thumbnail?id=" + file.getId() + "&sz=w600"
        });
      }
      photos.reverse();
      return json_({ ok: true, photos: photos });
    }
    if (params.action === "upload") {
      if (!/^[a-f0-9-]{20,50}$/i.test(params.guestId || "")) {
        return uploadResponse_(params, { ok: false, error: "No se pudo identificar esta invitación." });
      }
      if (!params.data || !/^image\/(jpeg|png|gif|webp|heic|heif)$/.test(params.mimeType || "")) {
        return uploadResponse_(params, { ok: false, error: "Formato de imagen no permitido." });
      }
      const bytes = Utilities.base64Decode(params.data);
      if (bytes.length > 8 * 1024 * 1024) return uploadResponse_(params, { ok: false, error: "La imagen supera 8 MB." });
      const properties = PropertiesService.getScriptProperties();
      const countKey = "GUEST_UPLOADS_" + params.guestId;
      const lock = LockService.getScriptLock();
      lock.waitLock(20000);
      const count = Number(properties.getProperty(countKey) || 0);
      if (count >= 4) {
        lock.releaseLock();
        return uploadResponse_(params, { ok: false, error: "Esta invitación ya subió sus 4 fotos." });
      }
      const safeName = String(params.name || "foto").replace(/[\\/:*?"<>|]/g, "_").slice(0, 120);
      const blob = Utilities.newBlob(bytes, params.mimeType, safeName);
      const file = folder.createFile(blob);
      // Las fotos quedan visibles para quien tenga el enlace; la clave protege
      // la entrada al álbum, pero los enlaces directos pueden compartirse.
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      properties.setProperty(countKey, String(count + 1));
      lock.releaseLock();
      return uploadResponse_(params, { ok: true, id: file.getId() });
    }
    return json_({ ok: false, error: "Solicitud no reconocida." });
  } catch (error) {
    return params.action === "upload"
      ? uploadResponse_(params, { ok: false, error: "Error del álbum: " + error.message })
      : json_({ ok: false, error: "Error del álbum: " + error.message });
  }
}

function uploadResponse_(params, result) {
  const token = String(params.callbackToken || "");
  const message = JSON.stringify({ type: "antonella-gallery-upload", token: token, result: result });
  const safeMessage = message.replace(/</g, "\\u003c");
  return HtmlService.createHtmlOutput(
    "<!doctype html><meta charset='utf-8'><script>window.top.postMessage(" + safeMessage + ", '*');</script>"
  ).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// Lectura JSONP para que la invitación pueda consultar Apps Script desde otro dominio.
function doGet(event) {
  const callback = String((event && event.parameter && event.parameter.callback) || "");
  if (!/^[A-Za-z_$][\w.$]*$/.test(callback)) {
    return ContentService.createTextOutput("Callback inválido.");
  }
  const result = doPost(event).getContent();
  return ContentService.createTextOutput(callback + "(" + result + ");")
    .setMimeType(ContentService.MimeType.JAVASCRIPT);
}

function getFolder_() {
  const id = PropertiesService.getScriptProperties().getProperty(FOLDER_PROPERTY);
  if (!id) throw new Error("Primero ejecuta createGalleryFolder() en Apps Script.");
  return DriveApp.getFolderById(id);
}

function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}

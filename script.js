// Completa estos datos cuando tengas la información definitiva.
const invitation = {
  whatsapp: "573146774534", // Número con código de país, sin + ni espacios. Ejemplo: 573001234567
  message: "¡Hola! Confirmo mi asistencia al Baby Shower. 💗"
};

const cover = document.getElementById("portada");
const coverAction = document.querySelector(".cover-action");
const mainInvitation = document.getElementById("invitacion");
const backgroundMusic = document.getElementById("backgroundMusic");
backgroundMusic.volume = 0.32;

document.getElementById("openInvitation").addEventListener("click", (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  cover.classList.add("book-page-opening");
  coverAction.classList.add("book-action-opening");
  document.body.classList.add("invitation-opened");
  backgroundMusic.play().catch(() => {
    // El toque en el botón normalmente habilita el audio; reintentar en el siguiente toque si el navegador lo bloquea.
    const retryMusic = () => {
      backgroundMusic.play().catch(() => {});
      document.removeEventListener("pointerdown", retryMusic);
    };
    document.addEventListener("pointerdown", retryMusic, { once: true });
  });
  const openingTime = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 50 : 1050;
  window.setTimeout(() => {
    cover.hidden = true;
    coverAction.hidden = true;
    mainInvitation.hidden = false;
    mainInvitation.scrollIntoView({ behavior: "smooth", block: "start" });
  }, openingTime);
});

const countdown = document.getElementById("countdown");
// 23 de diciembre de 2026, 4:00 p. m. en Colombia (UTC-5).
const eventStartsAt = new Date(Date.UTC(2026, 11, 23, 21, 0, 0));
const countdownParts = {
  days: document.getElementById("countdownDays"),
  hours: document.getElementById("countdownHours"),
  minutes: document.getElementById("countdownMinutes"),
  seconds: document.getElementById("countdownSeconds")
};
function updateCountdown() {
  const remaining = eventStartsAt.getTime() - Date.now();
  if (remaining <= 0) {
    countdown.innerHTML = '<p class="countdown-finished">¡Hoy celebramos juntos!</p>';
    return;
  }
  countdownParts.days.textContent = Math.floor(remaining / 86400000);
  countdownParts.hours.textContent = String(Math.floor((remaining % 86400000) / 3600000)).padStart(2, "0");
  countdownParts.minutes.textContent = String(Math.floor((remaining % 3600000) / 60000)).padStart(2, "0");
  countdownParts.seconds.textContent = String(Math.floor((remaining % 60000) / 1000)).padStart(2, "0");
}
updateCountdown();
window.setInterval(updateCountdown, 1000);

const button = document.getElementById("rsvpButton");
button.addEventListener("click", (event) => {
  if (!invitation.whatsapp) {
    event.preventDefault();
    alert("Para activar la confirmación por WhatsApp, agrega el número de contacto en script.js.");
    return;
  }
  button.href = `https://wa.me/${invitation.whatsapp}?text=${encodeURIComponent(invitation.message)}`;
  button.target = "_blank";
  button.rel = "noopener noreferrer";
});

// Álbum familiar: configura la URL del despliegue de Google Apps Script.
const galleryConfig = { endpoint: "https://script.google.com/macros/s/AKfycbxzXsdvk2TmIknfIRPPVpZjHxLFEuD8cbBVsAthACXuExO6oHbOSdCazxYRt00iggkg7A/exec" };
const galleryContent = document.getElementById("galleryContent");
const galleryStatus = document.getElementById("galleryStatus");
const galleryGrid = document.getElementById("galleryGrid");
const galleryFiles = document.getElementById("galleryFiles");
// La sección familiar queda disponible para revisar el mosaico cuando deseen.
document.getElementById("galleryFamilyAccess").hidden = false;
const guestId = localStorage.getItem("antonellaGalleryGuestId") || crypto.randomUUID();
localStorage.setItem("antonellaGalleryGuestId", guestId);
const guestPhotoCountKey = `antonellaGalleryPhotoCount_${guestId}`;
let guestPhotoCount = Number(localStorage.getItem(guestPhotoCountKey) || 0);
const galleryUploadLabel = document.getElementById("galleryUploadLabel");
const uploadStatusElement = document.getElementById("uploadStatus");
const maxGuestPhotos = 4;

function updateUploadAllowance() {
  const remaining = Math.max(0, maxGuestPhotos - guestPhotoCount);
  galleryUploadLabel.querySelector("span").textContent = remaining
    ? `Elegir fotos · quedan ${remaining}`
    : "Ya subiste tus 4 fotos";
  galleryFiles.disabled = remaining === 0;
  galleryUploadLabel.classList.toggle("gallery-upload-disabled", remaining === 0);
  uploadStatusElement.textContent = remaining
    ? `Te ${remaining === 1 ? "queda" : "quedan"} ${remaining} ${remaining === 1 ? "foto" : "fotos"} por subir.`
    : "Ya alcanzaste el máximo de 4 fotos para este navegador.";
}

updateUploadAllowance();

async function galleryRequest(values) {
  if (values.action === "upload") {
    const before = await galleryRequest({ action: "count", guestId: values.guestId });
    return new Promise((resolve, reject) => {
      const token = crypto.randomUUID();
      const frameName = `galleryUploadFrame_${token.replaceAll("-", "")}`;
      const frame = document.createElement("iframe");
      frame.name = frameName;
      frame.hidden = true;
      const form = document.createElement("form");
      form.hidden = true;
      form.method = "POST";
      form.action = galleryConfig.endpoint;
      form.target = frameName;
      for (const [name, value] of Object.entries({ ...values, callbackToken: token })) {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = name;
        input.value = String(value);
        form.append(input);
      }
      let checking = false;
      let attempts = 0;
      const poll = window.setInterval(async () => {
        if (checking) return;
        checking = true;
        attempts += 1;
        try {
          const current = await galleryRequest({ action: "count", guestId: values.guestId });
          if (current.count > before.count) finish(null, { ok: true, count: current.count });
          else if (attempts >= 22) finish(new Error("Drive no confirmó el guardado. El cupo de esta foto no se descontó."));
        } catch (error) {
          if (attempts >= 22) finish(error);
        } finally {
          checking = false;
        }
      }, 4000);
      const timeout = window.setTimeout(() => finish(new Error("Drive no confirmó el guardado. El cupo de esta foto no se descontó.")), 90000);
      function cleanup() {
        window.clearTimeout(timeout);
        window.clearInterval(poll);
        window.removeEventListener("message", onMessage);
        frame.remove();
        form.remove();
      }
      function finish(error, result) {
        cleanup();
        if (error) return reject(error);
        if (!result?.ok) return reject(new Error(result?.error || "Drive no confirmó que se guardara la foto."));
        resolve({ ...result, count: result.count || before.count + 1 });
      }
      function onMessage(event) {
        const message = event.data;
        if (message?.type !== "antonella-gallery-upload" || message.token !== token) return;
        finish(null, message.result);
      }
      window.addEventListener("message", onMessage);
      document.body.append(frame, form);
      form.submit();
    });
  }

  return new Promise((resolve, reject) => {
    const callbackName = `antonellaGalleryCallback${Date.now()}${Math.floor(Math.random() * 10000)}`;
    const script = document.createElement("script");
    const timeout = window.setTimeout(() => finish(new Error("La conexión tardó demasiado. Inténtalo de nuevo.")), 30000);
    function finish(error, result) {
      window.clearTimeout(timeout);
      delete window[callbackName];
      script.remove();
      if (error) return reject(error);
      if (!result || !result.ok) return reject(new Error(result?.error || "No se pudo completar la solicitud."));
      resolve(result);
    }
    window[callbackName] = (result) => finish(null, result);
    script.onerror = () => finish(new Error("No se pudo conectar con el álbum."));
    const query = new URLSearchParams({ ...values, callback: callbackName });
    script.src = `${galleryConfig.endpoint}?${query}`;
    document.head.append(script);
  });
}

async function loadGallery() {
  // Compatibilidad con la implementación de Apps Script publicada, que aún valida la clave para listar.
  const result = await galleryRequest({ action: "list", key: "antonella2026*" });
  galleryGrid.replaceChildren(...result.photos.map((photo) => {
    const tile = document.createElement("div");
    tile.className = "gallery-photo";
    const img = document.createElement("img");
    img.src = photo.thumbnail;
    img.alt = photo.name;
    img.loading = "lazy";
    tile.append(img);
    return tile;
  }));
}

// Disuade acciones casuales de guardado; no bloquea capturas de pantalla.
galleryGrid.addEventListener("contextmenu", (event) => event.preventDefault());
galleryContent.hidden = false;
loadGallery().catch((error) => {
  galleryStatus.textContent = error.message;
});

galleryFiles.addEventListener("change", async () => {
  const files = Array.from(galleryFiles.files || []);
  const uploadStatus = document.getElementById("uploadStatus");
  const uploadProgress = document.getElementById("uploadProgress");
  const uploadProgressText = document.getElementById("uploadProgressText");
  if (!files.length) return;
  if (files.length > 4) {
    uploadStatus.textContent = `Puedes elegir hasta ${Math.max(0, maxGuestPhotos - guestPhotoCount)} fotos más.`;
    galleryFiles.value = "";
    return;
  }
  if (guestPhotoCount + files.length > maxGuestPhotos) {
    uploadStatus.textContent = `Te quedan ${maxGuestPhotos - guestPhotoCount} espacios. Elige menos fotos.`;
    galleryFiles.value = "";
    return;
  }
  if (files.some((file) => !file.type.startsWith("image/") || file.size > 8 * 1024 * 1024)) {
    uploadStatus.textContent = "Elige imágenes de hasta 8 MB cada una.";
    galleryFiles.value = "";
    return;
  }
  try {
    uploadProgress.hidden = false;
    uploadStatus.textContent = "Mantén esta página abierta mientras se suben.";
    for (const [index, file] of files.entries()) {
      uploadProgressText.textContent = `Subiendo foto ${index + 1} de ${files.length}: ${file.name}`;
      const data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1]);
        reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
        reader.readAsDataURL(file);
      });
      const uploaded = await galleryRequest({ action: "upload", guestId, name: file.name, mimeType: file.type, data });
      guestPhotoCount = uploaded.count;
      localStorage.setItem(guestPhotoCountKey, String(guestPhotoCount));
    }
    uploadProgress.hidden = true;
    updateUploadAllowance();
  } catch (error) {
    uploadProgress.hidden = true;
    uploadStatus.textContent = error.message;
  } finally {
    galleryFiles.value = "";
    if (uploadStatus.textContent) uploadProgress.hidden = true;
  }
});


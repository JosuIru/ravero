/**
 * Utilidades de codificación y criptografía para los packs de recuperación.
 * Migrado del monolito app.js (lote 65). Funciones puras: solo dependen de la Web
 * Crypto API (window.crypto.subtle), btoa/atob, TextEncoder y unas de otras (llamadas
 * locales dentro de este IIFE). Sin estado mutable. Las consumen buildRecoveryPack /
 * openRecoveryPack (que permanecen en app.js) vía los globals window.* exportados aquí.
 */
(function () {
  "use strict";

  function arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    // Optimizado: usar chunks para evitar stack overflow en buffers grandes
    const chunkSize = 8192;
    const chunks = [];
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const chunk = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
      chunks.push(String.fromCharCode.apply(null, chunk));
    }
    return btoa(chunks.join(""));
  }

  function base64ToUint8Array(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  async function sha256HexFromText(text) {
    if (!window.crypto?.subtle) return "";
    const data = new TextEncoder().encode(text);
    const digest = await window.crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  async function deriveRecoveryAesKey(password, salt, iterations = 180000) {
    const keyMaterial = await window.crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(password),
      "PBKDF2",
      false,
      ["deriveKey"],
    );
    return window.crypto.subtle.deriveKey(
      { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
      keyMaterial,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"],
    );
  }

  async function deriveRecoveryHmacKey(password, salt, iterations = 180000) {
    const keyMaterial = await window.crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(password),
      "PBKDF2",
      false,
      ["deriveKey"],
    );
    return window.crypto.subtle.deriveKey(
      { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
      keyMaterial,
      { name: "HMAC", hash: "SHA-256", length: 256 },
      false,
      ["sign", "verify"],
    );
  }

  async function hmacSha256Base64(key, text) {
    const data = new TextEncoder().encode(text);
    const sig = await window.crypto.subtle.sign("HMAC", key, data);
    return arrayBufferToBase64(sig);
  }

  function timingSafeEqual(a, b) {
    const x = String(a || "");
    const y = String(b || "");
    const len = Math.max(x.length, y.length);
    let diff = x.length ^ y.length;
    for (let i = 0; i < len; i += 1) {
      const ca = i < x.length ? x.charCodeAt(i) : 0;
      const cb = i < y.length ? y.charCodeAt(i) : 0;
      diff |= ca ^ cb;
    }
    return diff === 0;
  }

  window.arrayBufferToBase64 = arrayBufferToBase64;
  window.base64ToUint8Array = base64ToUint8Array;
  window.sha256HexFromText = sha256HexFromText;
  window.deriveRecoveryAesKey = deriveRecoveryAesKey;
  window.deriveRecoveryHmacKey = deriveRecoveryHmacKey;
  window.hmacSha256Base64 = hmacSha256Base64;
  window.timingSafeEqual = timingSafeEqual;
})();

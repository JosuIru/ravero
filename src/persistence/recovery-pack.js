// Recovery Pack: construcción/parseo (con cifrado AES-GCM + HMAC opcional) e import/export/inspección
// de paquetes de recuperación. Migrado del monolito app.js (lote 131) como bloque cohesivo. Es
// persistencia + Web Crypto; NO toca el grafo de audio. Deps globales (runtime, todas ya en src/):
// crypto (sha256HexFromText/derive*Key/arrayBufferToBase64/base64ToUint8Array/hmacSha256Base64/
// timingSafeEqual en src/persistence/crypto-utils.js), recovery (getRecoveryPassword/updateRecoveryStatus/
// load·saveAutosaveHistoryEntries/sanitizeRecoveryLabel/refreshRecoveryUi en recovery-wrappers.js),
// downloadBlob (src/export), hashProjectSnapshot (src/persistence), formatRecoveryDate (src/core).
(function () {
  "use strict";

  async function buildRecoveryPack(entries, password = "") {
    const payload = {
      version: 1,
      exportedAt: Date.now(),
      app: "neon-grid-mixer",
      entries,
    };
    const payloadText = JSON.stringify(payload);
    const checksum = await sha256HexFromText(payloadText);
    if (!password) {
      return {
        version: 2,
        encrypted: false,
        checksum,
        payload,
      };
    }
    if (!window.crypto?.getRandomValues || !window.crypto?.subtle) {
      throw new Error("crypto_not_supported");
    }
    const salt = window.crypto.getRandomValues(new Uint8Array(16));
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const iterations = 180000;
    const key = await deriveRecoveryAesKey(password, salt, iterations);
    const authSalt = window.crypto.getRandomValues(new Uint8Array(16));
    const authIterations = 180000;
    const authKey = await deriveRecoveryHmacKey(password, authSalt, authIterations);
    const cipherBuffer = await window.crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      new TextEncoder().encode(payloadText),
    );
    const cipherDataBase64 = arrayBufferToBase64(cipherBuffer);
    const authScope = `v2|enc|${checksum}|${cipherDataBase64}`;
    const authTag = await hmacSha256Base64(authKey, authScope);
    return {
      version: 2,
      encrypted: true,
      checksum,
      kdf: {
        name: "PBKDF2",
        hash: "SHA-256",
        iterations,
        salt: arrayBufferToBase64(salt),
      },
      cipher: {
        name: "AES-GCM",
        iv: arrayBufferToBase64(iv),
        data: cipherDataBase64,
      },
      auth: {
        name: "HMAC-SHA256",
        iterations: authIterations,
        salt: arrayBufferToBase64(authSalt),
        scope: "cipher",
        tag: authTag,
      },
    };
  }

  async function parseRecoveryPack(parsed, password = "") {
    if (Array.isArray(parsed)) return parsed;
    if (!parsed || typeof parsed !== "object") return null;
    if (parsed.version === 2 && parsed.encrypted === true) {
      if (!password) throw new Error("password_required");
      if (!window.crypto?.subtle) throw new Error("crypto_not_supported");
      const kdf = parsed.kdf || {};
      const cipher = parsed.cipher || {};
      const salt = base64ToUint8Array(String(kdf.salt || ""));
      const iv = base64ToUint8Array(String(cipher.iv || ""));
      const data = base64ToUint8Array(String(cipher.data || ""));
      if (parsed.auth && typeof parsed.auth === "object") {
        const auth = parsed.auth;
        const authSalt = base64ToUint8Array(String(auth.salt || ""));
        const authIterations = Number(auth.iterations) || 180000;
        const authKey = await deriveRecoveryHmacKey(password, authSalt, authIterations);
        const authScope = `v2|enc|${String(parsed.checksum || "")}|${String(cipher.data || "")}`;
        const authTag = await hmacSha256Base64(authKey, authScope);
        if (!timingSafeEqual(authTag, String(auth.tag || ""))) throw new Error("auth_mismatch");
      }
      const key = await deriveRecoveryAesKey(password, salt, Number(kdf.iterations) || 180000);
      const plainBuffer = await window.crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, data);
      const plainText = new TextDecoder().decode(plainBuffer);
      if (parsed.checksum) {
        const digest = await sha256HexFromText(plainText);
        if (digest && digest !== parsed.checksum) throw new Error("checksum_mismatch");
      }
      const plain = JSON.parse(plainText);
      return plain?.entries || null;
    }
    if (parsed.version === 2 && parsed.encrypted === false && parsed.payload) {
      if (parsed.auth && typeof parsed.auth === "object") {
        if (!password) throw new Error("password_required");
        const auth = parsed.auth;
        const payloadTextForAuth = JSON.stringify(parsed.payload);
        const authSalt = base64ToUint8Array(String(auth.salt || ""));
        const authIterations = Number(auth.iterations) || 180000;
        const authKey = await deriveRecoveryHmacKey(password, authSalt, authIterations);
        const authScope = `v2|open|${String(parsed.checksum || "")}|${payloadTextForAuth}`;
        const authTag = await hmacSha256Base64(authKey, authScope);
        if (!timingSafeEqual(authTag, String(auth.tag || ""))) throw new Error("auth_mismatch");
      }
      const payloadText = JSON.stringify(parsed.payload);
      if (parsed.checksum) {
        const digest = await sha256HexFromText(payloadText);
        if (digest && digest !== parsed.checksum) throw new Error("checksum_mismatch");
      }
      return parsed.payload.entries || null;
    }
    return parsed.entries || null;
  }

  async function inspectRecoveryPackFromFile(file) {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const encrypted = Boolean(parsed?.encrypted);
      const version = Number(parsed?.version) || 1;
      const exportedAt = Number(parsed?.exportedAt || parsed?.payload?.exportedAt || 0);
      const checksum = typeof parsed?.checksum === "string" ? parsed.checksum.slice(0, 10) : "n/a";
      if (encrypted) {
        const pass = getRecoveryPassword();
        if (!pass) {
          updateRecoveryStatus(`inspect v${version} · cifrado · checksum ${checksum} · pass requerido`);
          return;
        }
        const entries = await parseRecoveryPack(parsed, pass);
        if (!Array.isArray(entries)) {
          updateRecoveryStatus("inspect: pack cifrado invalido", true);
          return;
        }
        updateRecoveryStatus(`inspect v${version} · cifrado · ${entries.length} snapshots · ${exportedAt ? formatRecoveryDate(exportedAt) : "sin fecha"}`);
        return;
      }
      const entries = await parseRecoveryPack(parsed, "");
      if (!Array.isArray(entries)) {
        updateRecoveryStatus("inspect: pack invalido", true);
        return;
      }
      updateRecoveryStatus(`inspect v${version} · abierto · ${entries.length} snapshots · ${exportedAt ? formatRecoveryDate(exportedAt) : "sin fecha"}`);
    } catch (error) {
      if (error?.message === "password_required") {
        updateRecoveryStatus("inspect: pass requerida", true);
        return;
      }
      if (error?.message === "checksum_mismatch") {
        updateRecoveryStatus("inspect: checksum invalido", true);
        return;
      }
      updateRecoveryStatus("inspect: error leyendo pack", true);
    }
  }

  async function exportRecoveryPack() {
    try {
      const entries = loadAutosaveHistoryEntries();
      const password = getRecoveryPassword();
      const pack = await buildRecoveryPack(entries, password);
      const blob = new Blob([JSON.stringify(pack, null, 2)], { type: "application/json" });
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      downloadBlob(blob, `neon-grid-recovery-pack-${stamp}.json`);
      updateRecoveryStatus(`pack exportado (${entries.length})${password ? " cifrado" : ""}`);
    } catch {
      updateRecoveryStatus("no se pudo exportar (crypto)", true);
    }
  }

  async function importRecoveryPackFromFile(file, mode = "merge") {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const imported = await parseRecoveryPack(parsed, getRecoveryPassword());
      if (!Array.isArray(imported)) {
        updateRecoveryStatus("pack invalido", true);
        return;
      }
      const current = loadAutosaveHistoryEntries();
      const normalized = imported
        .filter((entry) => entry && typeof entry === "object" && entry.snapshot && Number.isFinite(entry.savedAt))
        .map((entry, idx) => ({
          id: typeof entry.id === "string" ? entry.id : `imp-${entry.savedAt}-${idx}`,
          savedAt: Number(entry.savedAt),
          hash: typeof entry.hash === "string" ? entry.hash : hashProjectSnapshot(entry.snapshot),
          snapshot: entry.snapshot,
          label: sanitizeRecoveryLabel(entry.label || "Import"),
          pinned: Boolean(entry.pinned),
        }));
      if (normalized.length === 0) {
        updateRecoveryStatus("pack sin snapshots", true);
        return;
      }
      const keyFor = (entry) => `${entry.hash}|${entry.savedAt}`;
      const merged = mode === "replace" ? [...normalized] : [...normalized, ...current];
      const dedup = [];
      const seen = new Set();
      merged.forEach((entry) => {
        const key = keyFor(entry);
        if (seen.has(key)) return;
        seen.add(key);
        dedup.push(entry);
      });
      dedup.sort((a, b) => Number(b.savedAt) - Number(a.savedAt));
      saveAutosaveHistoryEntries(dedup);
      refreshRecoveryUi();
      updateRecoveryStatus(`pack importado (${normalized.length}) · modo ${mode}`);
    } catch (error) {
      if (error?.message === "password_required") {
        updateRecoveryStatus("pack cifrado: introduce Recovery Pass", true);
        return;
      }
      if (error?.message === "auth_mismatch") {
        updateRecoveryStatus("firma HMAC invalida", true);
        return;
      }
      if (error?.message === "checksum_mismatch") {
        updateRecoveryStatus("checksum invalido: pack alterado", true);
        return;
      }
      updateRecoveryStatus("error importando pack", true);
    }
  }

  window.buildRecoveryPack = buildRecoveryPack;
  window.parseRecoveryPack = parseRecoveryPack;
  window.inspectRecoveryPackFromFile = inspectRecoveryPackFromFile;
  window.exportRecoveryPack = exportRecoveryPack;
  window.importRecoveryPackFromFile = importRecoveryPackFromFile;
})();

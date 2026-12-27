function getTauriRoot() {
  return window.__TAURI__ || null;
}

function getDialogOpenFn() {
  const t = getTauriRoot();
  return (
    t?.dialog?.open
    || t?.plugin?.dialog?.open
    || null
  );
}

function getFsReadFileFn() {
  const t = getTauriRoot();
  return (
    t?.fs?.readBinaryFile
    || t?.plugin?.fs?.readFile
    || null
  );
}

function getPathBasenameFn() {
  const t = getTauriRoot();
  return t?.path?.basename || t?.plugin?.path?.basename || null;
}

function guessMimeByName(name) {
  const lower = String(name || "").toLowerCase();
  if (lower.endsWith(".wav")) return "audio/wav";
  if (lower.endsWith(".mp3")) return "audio/mpeg";
  if (lower.endsWith(".flac")) return "audio/flac";
  if (lower.endsWith(".ogg")) return "audio/ogg";
  if (lower.endsWith(".m4a")) return "audio/mp4";
  if (lower.endsWith(".aac")) return "audio/aac";
  return "application/octet-stream";
}

async function pathToFile(pathStr) {
  const readFile = getFsReadFileFn();
  if (!readFile) return null;
  const basenameFn = getPathBasenameFn();
  let name = String(pathStr).split(/[\\/]/).pop() || "audio-file";
  if (basenameFn) {
    try {
      name = await basenameFn(pathStr);
    } catch (_) {
      // keep fallback
    }
  }
  const bytes = await readFile(pathStr);
  const array = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return new File([array], name, { type: guessMimeByName(name) });
}

function injectFilesIntoInput(inputEl, files) {
  if (!inputEl || !files?.length) return false;
  const dt = new DataTransfer();
  files.forEach((f) => dt.items.add(f));
  inputEl.files = dt.files;
  inputEl.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}

async function openAudioPaths(multiple = true) {
  const openDialog = getDialogOpenFn();
  if (!openDialog) return null;
  const result = await openDialog({
    multiple,
    filters: [{
      name: "Audio",
      extensions: ["wav", "mp3", "flac", "ogg", "m4a", "aac"],
    }],
  });
  if (!result) return [];
  return Array.isArray(result) ? result : [result];
}

async function handleNativeAudioImport(buttonId, inputId, multiple) {
  const button = document.getElementById(buttonId);
  const input = document.getElementById(inputId);
  if (!button || !input) return;

  button.addEventListener("click", async (event) => {
    const openDialog = getDialogOpenFn();
    const readFile = getFsReadFileFn();
    if (!openDialog || !readFile) return; // fallback web handler

    event.preventDefault();
    event.stopImmediatePropagation();
    try {
      const paths = await openAudioPaths(multiple);
      if (!paths?.length) return;
      const files = [];
      for (const p of paths) {
        const file = await pathToFile(p);
        if (file) files.push(file);
      }
      if (!files.length) return;
      injectFilesIntoInput(input, files);
    } catch (_) {
      // If native I/O fails, fallback to normal input picker.
      input.click();
    }
  }, true);
}

export function initDesktopNativeIo() {
  handleNativeAudioImport("tracksImportBtn", "tracksImportInput", true);
  handleNativeAudioImport("songImportBtn", "songImportInput", false);
}

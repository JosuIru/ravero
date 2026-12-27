export function initModuleShell() {
  const shell = {
    version: "es6-phase-1",
    loadedAt: new Date().toISOString(),
  };
  globalThis.NeonGridModules = shell;
}

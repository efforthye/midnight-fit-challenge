import "./style.css";
import { renderDemo, disposeDemo } from "./demo";
import { $, on } from "./dom";
import { LANGS, lang, setLang, t } from "./i18n";
import { canInstall, onInstallChange, promptInstall, registerServiceWorker } from "./pwa";

type Mode = "demo" | "live";
const MODE_KEY = "fit.mode";

let mode: Mode = (() => {
  const q = new URLSearchParams(location.search);
  if (q.get("contract")) return "live";
  try {
    return localStorage.getItem(MODE_KEY) === "live" ? "live" : "demo";
  } catch {
    return "demo";
  }
})();
let disposeLive: (() => void) | null = null;

document.documentElement.lang = lang();
document.querySelector("#app")!.innerHTML = `<header id="hdr"></header><main id="view"></main>`;

function header() {
  $("#hdr").innerHTML = `
    <div class="brand">${t("appTitle")}</div>
    <nav class="tabs">
      <button id="mDemo" class="${mode === "demo" ? "on" : ""}">${t("modeDemo")}</button>
      <button id="mLive" class="${mode === "live" ? "on" : ""}">${t("modeLive")}</button>
    </nav>
    <div class="right">
      ${canInstall() ? `<button class="btn ghost" id="install">${t("install")}</button>` : ""}
      <select id="lang" aria-label="${t("language")}">${LANGS.map((l) => `<option value="${l.id}" ${l.id === lang() ? "selected" : ""}>${l.label}</option>`).join("")}</select>
    </div>`;
  on("mDemo", () => switchMode("demo"));
  on("mLive", () => switchMode("live"));
  on("install", () => void promptInstall());
  ($("#lang") as HTMLSelectElement).onchange = (e) => {
    setLang((e.target as HTMLSelectElement).value as "ko" | "en");
    render();
  };
}

function switchMode(m: Mode) {
  mode = m;
  try {
    localStorage.setItem(MODE_KEY, m);
  } catch {
    /* ignore */
  }
  render();
}

async function render() {
  header();
  disposeDemo();
  disposeLive?.();
  disposeLive = null;
  const view = $("#view");
  if (mode === "demo") {
    renderDemo(view);
  } else {
    view.innerHTML = `<p class="muted pad">${t("working")}</p>`;
    // Midnight.js and its WebAssembly load only in live mode
    const live = await import("./live");
    disposeLive = live.disposeLive;
    await live.renderLive(view);
  }
}

onInstallChange(header);
registerServiceWorker();
render();

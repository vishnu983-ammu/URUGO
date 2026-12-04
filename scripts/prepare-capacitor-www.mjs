import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

function serverUrl() {
  const fromProcess = process.env.CAPACITOR_SERVER_URL?.trim() || "";
  const raw = fromProcess || dotenvValue("CAPACITOR_SERVER_URL");
  if (!raw) return "";
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    return url.toString().replace(/\/$/, "");
  } catch {
    return "";
  }
}

function dotenvValue(name) {
  try {
    const match = readFileSync(".env.local", "utf8")
      .split(/\r?\n/)
      .find((line) => line.startsWith(`${name}=`));
    return match ? match.slice(name.length + 1).trim() : "";
  } catch {
    return "";
  }
}

function page({ title, body }) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>${title}</title>
    <style>
      html, body { margin: 0; min-height: 100%; background: #e7eef8; color: #10233f; font-family: "Segoe UI", sans-serif; }
      main { box-sizing: border-box; min-height: 100dvh; display: flex; align-items: center; justify-content: center; padding: max(24px, env(safe-area-inset-top)) 20px 24px; }
      section { width: min(100%, 390px); background: #fff; border-radius: 24px; padding: 28px 22px; text-align: center; }
      h1 { margin: 0; font-size: 28px; }
      p { margin: 12px 0 0; line-height: 1.45; }
      button { margin-top: 16px; border: 0; border-radius: 999px; background: #102a56; color: #fff; font-weight: 700; padding: 10px 18px; }
    </style>
  </head>
  <body>
    <main><section>${body}</section></main>
  </body>
</html>
`;
}

const url = serverUrl();
mkdirSync("www", { recursive: true });
writeFileSync(
  "www/index.html",
  page({
    title: "URUGO",
    body: `<h1>URUGO</h1><p id="status">Opening URUGO…</p><button type="button" id="retry" hidden>Retry</button>
<script>
const serverUrl = ${JSON.stringify(url)};
const status = document.getElementById("status");
const retry = document.getElementById("retry");
function show(message) {
  status.textContent = message;
  retry.hidden = !serverUrl;
}
window.addEventListener("error", (event) => show(event.message || "URUGO could not start."));
window.addEventListener("unhandledrejection", (event) => show(String(event.reason || "URUGO could not start.")));
function openApp() {
  if (!serverUrl) {
    show("This Android build does not include the URUGO website. Set CAPACITOR_SERVER_URL to the running app, then rebuild the APK.");
    return;
  }
  show("Opening URUGO…");
  location.replace(serverUrl);
}
retry.addEventListener("click", openApp);
openApp();
</script>`,
  }),
);
writeFileSync(
  "www/error.html",
  page({
    title: "URUGO",
    body: `<h1>URUGO</h1><p>The app could not reach its server. Check that the phone and the computer are on the same network, then try again.</p><button type="button" onclick="location.href='index.html'">Retry</button>`,
  }),
);
console.log(url ? "Capacitor web shell will open the configured server." : "Capacitor web shell has no server URL yet.");

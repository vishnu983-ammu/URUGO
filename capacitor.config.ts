import { readFileSync } from "node:fs";
import type { CapacitorConfig } from "@capacitor/cli";

function serverUrl() {
  const fromProcess = process.env.CAPACITOR_SERVER_URL?.trim() || dotenvValue("CAPACITOR_SERVER_URL");
  if (!fromProcess) return "";
  try {
    const url = new URL(fromProcess);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    return url.toString().replace(/\/$/, "");
  } catch {
    return "";
  }
}

function dotenvValue(name: string) {
  try {
    const match = readFileSync(".env.local", "utf8")
      .split(/\r?\n/)
      .find((line) => line.startsWith(`${name}=`));
    return match ? match.slice(name.length + 1).trim() : "";
  } catch {
    return "";
  }
}

const url = serverUrl();

const config: CapacitorConfig = {
  appId: "com.urugo.app",
  appName: "URUGO",
  webDir: "www",
  backgroundColor: "#e7eef8",
  server: {
    androidScheme: "https",
    errorPath: "error.html",
    ...(url ? { url, cleartext: url.startsWith("http://") } : {}),
  },
};

export default config;

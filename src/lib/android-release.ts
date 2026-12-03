import type { AndroidBuilds } from "@/lib/types";

const RELEASE_TAG = "latest";
const DEFAULT_REPOSITORY = "vishnu983-ammu/URUGO";

type ReleaseAsset = { name?: string; browser_download_url?: string };
type ReleasePayload = { tag_name?: string; published_at?: string; assets?: ReleaseAsset[] };

export async function fetchLatestAndroidRelease(): Promise<{ ok: true; builds: AndroidBuilds } | { ok: false; error: string }> {
  const repo = (process.env.ANDROID_RELEASE_REPOSITORY || DEFAULT_REPOSITORY).trim();
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return { ok: false, error: "The Android release repository is not configured." };
  const token = process.env.GITHUB_RELEASES_TOKEN?.trim() || "";
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "URUGO",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  let response: Response;
  try {
    response = await fetch(`https://api.github.com/repos/${repo}/releases/tags/${RELEASE_TAG}`, { headers, cache: "no-store" });
  } catch {
    return { ok: false, error: "GitHub could not be reached." };
  }
  if (response.status === 404) return { ok: false, error: "No rolling GitHub release named latest yet." };
  if (!response.ok) return { ok: false, error: "GitHub did not return the latest Android release." };
  const body = (await response.json().catch(() => null)) as ReleasePayload | null;
  const assets = Array.isArray(body?.assets) ? body.assets : [];
  const apkUrl = assetUrl(assets, ".apk");
  const aabUrl = assetUrl(assets, ".aab");
  if (!apkUrl && !aabUrl) return { ok: false, error: "The latest GitHub release has no APK or AAB." };
  const published = body?.published_at && !Number.isNaN(Date.parse(body.published_at)) ? new Date(body.published_at).toISOString() : "";
  return {
    ok: true,
    builds: {
      version: (body?.tag_name || RELEASE_TAG).slice(0, 40),
      builtAt: published,
      status: apkUrl && aabUrl ? "ready" : "unavailable",
      apkUrl,
      aabUrl,
      manual: false,
    },
  };
}

function assetUrl(assets: ReleaseAsset[], extension: string) {
  const match = assets.find((asset) => typeof asset.name === "string" && asset.name.toLowerCase().endsWith(extension));
  const url = match?.browser_download_url || "";
  if (!url.startsWith("https://")) return "";
  return url;
}

export function apiBase() {
  const q = new URLSearchParams(location.search).get("api");
  if (q) return String(q).replace(/\/+$/, "");
  const meta = document.querySelector('meta[name="pulsetext-api"]');
  const fromMeta = meta?.getAttribute("content")?.trim();
  if (fromMeta) return fromMeta.replace(/\/+$/, "");
  if (typeof window.__PULSETEXT_API__ === "string" && window.__PULSETEXT_API__.trim()) {
    return window.__PULSETEXT_API__.trim().replace(/\/+$/, "");
  }
  return "";
}

export function looksLikeHtml(text) {
  const t = String(text || "").trim().slice(0, 200).toLowerCase();
  return t.startsWith("<!doctype") || t.startsWith("<html") || t.includes("<title>");
}

export function apiOfflineMessage(detail) {
  const base = apiBase();
  if (!base) {
    return "Tip API not set. Edit config.js — set __PULSETEXT_API__ to your VPS tip relay HTTPS origin.";
  }
  if (looksLikeHtml(detail) || /site not found|404/i.test(String(detail || ""))) {
    return `Tip API unreachable at ${base}. Check the VPS relay is up, and Website origin allows this tip page.`;
  }
  const msg = String(detail || "offline").trim().replace(/\s+/g, " ");
  return msg.length > 160 ? `${msg.slice(0, 157)}…` : msg;
}

export async function api(path, init) {
  const base = apiBase();
  if (!base && /github\.io$/i.test(location.hostname)) {
    throw new Error(
      "Tip API not set. Edit config.js — set __PULSETEXT_API__ to your VPS tip relay HTTPS origin.",
    );
  }
  const res = await fetch(`${base}${path}`, init);
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) {
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || res.statusText);
    return json;
  }
  const bodyText = await res.text();
  if (!res.ok || looksLikeHtml(bodyText)) {
    throw new Error(apiOfflineMessage(bodyText || res.statusText));
  }
  return bodyText;
}

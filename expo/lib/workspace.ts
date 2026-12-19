// Rules for the tools workspace, kept free of React Native imports so `bun test` can run them.

/** The site address from app config, or null when it is missing or not https. */
export function normalizeSiteUrl(raw: unknown): string | null {
  if (typeof raw !== "string" || !/^https:\/\/[^/\s]+/.test(raw)) return null;
  return raw.replace(/\/+$/, "");
}

/** The address of one of the site's pages, or null for anything that is not a path on the site. */
export function buildToolUrl(base: string | null, path: unknown): string | null {
  if (!base || typeof path !== "string") return null;
  if (!path.startsWith("/") || path.startsWith("//") || /[\s\\]/.test(path)) return null;
  return base + path;
}

/** True for the site's own pages: the workspace opens nothing else. */
export function isSameSite(base: string, url: string): boolean {
  return url === base || ["/", "?", "#"].some((next) => url.startsWith(base + next));
}

/** Pages that stay inside the embedded view: the site, and what the page builds itself. */
export function staysInWorkspace(base: string, url: string): boolean {
  return isSameSite(base, url) || /^(about:blank|about:srcdoc|blob:|data:)/.test(url);
}

/** A file name safe to write on the phone, keeping Arabic letters and the extension. */
export function safeFileName(name: unknown): string {
  const cleaned = (typeof name === "string" ? name : "")
    .replace(/[/\\:*?"<>|\u0000-\u001f]/g, "_")
    .replace(/^\.+/, "")
    .trim()
    .slice(0, 120);
  return cleaned || "download";
}

export type BridgeMessage =
  | { type: "download"; name: string; mime: string; base64: string }
  | { type: "download-error" };

/** What the page sent through the download bridge, or null for any other message. */
export function parseBridgeMessage(raw: string): BridgeMessage | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null) return null;
  const message = data as Record<string, unknown>;
  if (message["type"] === "download-error") return { type: "download-error" };
  if (message["type"] !== "download" || typeof message["base64"] !== "string") return null;
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(message["base64"])) return null;
  return {
    type: "download",
    name: safeFileName(message["name"]),
    mime: typeof message["mime"] === "string" && message["mime"] ? message["mime"] : "application/octet-stream",
    base64: message["base64"],
  };
}

/**
 * Runs inside the embedded page before its own code. The site saves files by clicking a link to a blob,
 * which an embedded view cannot download, so the file is handed to the app to save instead.
 */
export const DOWNLOAD_BRIDGE = `(function () {
  if (window.__appDownloadBridge || !window.ReactNativeWebView) return;
  window.__appDownloadBridge = true;
  var blobs = {};
  var create = URL.createObjectURL;
  var revoke = URL.revokeObjectURL;
  URL.createObjectURL = function (object) {
    var url = create.call(URL, object);
    if (object instanceof Blob) blobs[url] = object;
    return url;
  };
  URL.revokeObjectURL = function (url) {
    setTimeout(function () { delete blobs[url]; }, 60000);
    return revoke.call(URL, url);
  };
  function post(message) { window.ReactNativeWebView.postMessage(JSON.stringify(message)); }
  function fail() { post({ type: "download-error" }); }
  function send(anchor) {
    var href = anchor.href;
    var name = anchor.getAttribute("download") || "download";
    var ready = blobs[href] ? Promise.resolve(blobs[href]) : fetch(href).then(function (r) { return r.blob(); });
    ready.then(function (blob) {
      var reader = new FileReader();
      reader.onerror = fail;
      reader.onloadend = function () {
        var result = String(reader.result || "");
        post({ type: "download", name: name, mime: blob.type, base64: result.slice(result.indexOf(",") + 1) });
      };
      reader.readAsDataURL(blob);
    }).catch(fail);
  }
  function handled(anchor) {
    return anchor && anchor.hasAttribute("download") && /^(blob:|data:)/.test(anchor.href);
  }
  var click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (handled(this)) { send(this); return; }
    return click.apply(this, arguments);
  };
  document.addEventListener("click", function (event) {
    var anchor = event.target && event.target.closest ? event.target.closest("a") : null;
    if (handled(anchor)) { event.preventDefault(); send(anchor); }
  }, true);
})(); true;`;

import { describe, expect, test } from "bun:test";

import { buildToolUrl, isSameSite, normalizeSiteUrl, parseBridgeMessage, safeFileName, staysInWorkspace } from "./workspace";

const SITE = "https://tools.example.app";

describe("workspace addresses", () => {
  test("only an https site address is accepted", () => {
    expect(normalizeSiteUrl("https://tools.example.app/")).toBe(SITE);
    expect(normalizeSiteUrl("http://tools.example.app")).toBeNull();
    expect(normalizeSiteUrl(undefined)).toBeNull();
  });

  test("a tool opens only from a path on the site", () => {
    expect(buildToolUrl(SITE, "/xenoblade")).toBe(`${SITE}/xenoblade`);
    expect(buildToolUrl(SITE, "//evil.example/x")).toBeNull();
    expect(buildToolUrl(SITE, "https://evil.example")).toBeNull();
    expect(buildToolUrl(null, "/xenoblade")).toBeNull();
  });

  test("the workspace never becomes a browser for other sites", () => {
    expect(isSameSite(SITE, `${SITE}/editor?x=1`)).toBe(true);
    expect(isSameSite(SITE, "https://tools.example.app.evil.example/")).toBe(false);
    expect(isSameSite(SITE, "https://oauth.example/login")).toBe(false);
    expect(staysInWorkspace(SITE, "blob:https://tools.example.app/1")).toBe(true);
    expect(staysInWorkspace(SITE, "https://evil.example/")).toBe(false);
  });
});

describe("files handed over by the page", () => {
  test("file names lose path characters and keep Arabic and the extension", () => {
    expect(safeFileName("../../etc/pass:wd.zip")).toBe("_.._etc_pass_wd.zip");
    expect(safeFileName("ترجمة.json")).toBe("ترجمة.json");
    expect(safeFileName("")).toBe("download");
  });

  test("only a well-formed download message is accepted", () => {
    expect(parseBridgeMessage(JSON.stringify({ type: "download", name: "a/b.zip", mime: "", base64: "UEs=" }))).toEqual({
      type: "download",
      name: "a_b.zip",
      mime: "application/octet-stream",
      base64: "UEs=",
    });
    expect(parseBridgeMessage(JSON.stringify({ type: "download", name: "a.zip", base64: "not base64!" }))).toBeNull();
    expect(parseBridgeMessage("hello")).toBeNull();
    expect(parseBridgeMessage(JSON.stringify({ type: "other" }))).toBeNull();
  });
});

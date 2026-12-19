import { buildToolUrl, normalizeSiteUrl } from "./workspace";

/** The published site whose tools the app opens. Change it here when the site moves to another address. */
export const SITE_URL = normalizeSiteUrl("https://zelda-arabic-magic.lovable.app");

export function toolUrl(path: unknown): string | null {
  return buildToolUrl(SITE_URL, path);
}

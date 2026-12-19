import { requireOptionalNativeModule } from "expo";
import { File, Paths } from "expo-file-system";

// expo-sharing was added after the first app shell: an installed app built before it has no such module.
const sharingAvailable = requireOptionalNativeModule("ExpoSharing") !== null;

export type SaveResult = "shared" | "unavailable";

/** Writes a file the page produced to the phone and opens the system sheet to save or send it. */
export async function saveAndShare(name: string, mime: string, base64: string): Promise<SaveResult> {
  if (!sharingAvailable) return "unavailable";
  const Sharing = require("expo-sharing") as typeof import("expo-sharing");
  if (!(await Sharing.isAvailableAsync())) return "unavailable";
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  await file.write(base64, { encoding: "base64" });
  await Sharing.shareAsync(file.uri, { mimeType: mime, dialogTitle: name });
  return "shared";
}

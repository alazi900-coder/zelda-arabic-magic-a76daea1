import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { applyBdatJsonTranslations, buildZip } from "../../supabase/functions/arabize-xenoblade/build-utils";

describe("Xenoblade JSON build", () => {
  it("uses the sequential keys produced by extraction", () => {
    const source = JSON.stringify({ rows: [{ name: "Lucky Clover", caption: "Good luck." }] });
    const result = applyBdatJsonTranslations(
      "SYS_ItemTest.json",
      source,
      { "bdat:SYS_ItemTest.json:0": "برسيم الحظ" },
      new Set(),
      (text) => text,
    );

    expect(result.modifiedCount).toBe(1);
    expect(JSON.parse(result.json).rows[0]).toEqual({ name: "برسيم الحظ", caption: "Good luck." });
  });

  it("writes valid CRC-32 checksums into the ZIP", async () => {
    const content = new TextEncoder().encode('{"rows":[{"name":"برسيم الحظ"}]}');
    const zip = buildZip([{ name: "SYS_ItemTest.json", data: content }]);
    const archive = await JSZip.loadAsync(zip, { checkCRC32: true });

    await expect(archive.file("SYS_ItemTest.json")!.async("string")).resolves.toBe('{"rows":[{"name":"برسيم الحظ"}]}');
  });
});

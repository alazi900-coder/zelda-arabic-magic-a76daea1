import { describe, expect, it } from "vitest";
import { getSupabaseFormDataHeaders, getSupabaseHeaders } from "@/lib/supabase-edge";

describe("Supabase request headers", () => {
  it("omits the JSON content type for FormData so the browser sets the multipart boundary", () => {
    const formHeaders = getSupabaseFormDataHeaders();
    const jsonHeaders = getSupabaseHeaders();

    expect(formHeaders["Content-Type"]).toBeUndefined();
    expect(formHeaders["Authorization"]).toBe(jsonHeaders["Authorization"]);
    expect(formHeaders["apikey"]).toBe(jsonHeaders["apikey"]);
  });
});

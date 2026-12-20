import { describe, expect, it } from "vitest";
import { deleteAccount, type AccountAdmin } from "@/lib/account-deletion.server";

function fakeAdmin(failing?: string) {
  const calls: string[] = [];
  const result = (name: string) => Promise.resolve({ error: name === failing ? { message: "boom" } : null });
  const admin: AccountAdmin = {
    from: (table) => ({
      delete: () => ({
        eq: (column, value) => {
          calls.push(`${table}:${column}=${value}`);
          return result(table);
        },
      }),
    }),
    auth: {
      admin: {
        deleteUser: (id) => {
          calls.push(`auth:${id}`);
          return result("auth");
        },
      },
    },
  };
  return { admin, calls };
}

describe("deleteAccount", () => {
  it("deletes the account's saved projects and glossaries, then the account", async () => {
    const { admin, calls } = fakeAdmin();
    expect(await deleteAccount(admin, "u1")).toEqual({ ok: true });
    expect(calls).toEqual(["translation_projects:user_id=u1", "glossaries:user_id=u1", "auth:u1"]);
  });

  it("keeps the account when its saved data could not be deleted", async () => {
    const { admin, calls } = fakeAdmin("glossaries");
    expect(await deleteAccount(admin, "u1")).toEqual({ ok: false });
    expect(calls).not.toContain("auth:u1");
  });
});

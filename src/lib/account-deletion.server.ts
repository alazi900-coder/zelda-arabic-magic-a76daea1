// Removes everything the site keeps for one account, then the account itself.

/** The tables that hold rows owned by an account, each keyed by `user_id`. */
export const ACCOUNT_TABLES = ["translation_projects", "glossaries"] as const;

type DeleteResult = { error: { message: string } | null };

export interface AccountAdmin {
  from(table: (typeof ACCOUNT_TABLES)[number]): {
    delete(): { eq(column: "user_id", value: string): PromiseLike<DeleteResult> };
  };
  auth: { admin: { deleteUser(id: string): PromiseLike<DeleteResult> } };
}

/**
 * Deletes saved rows first, then the account. Database cascades through its
 * profile also remove concurrent saves and reject writes from stale sessions.
 */
export async function deleteAccount(admin: AccountAdmin, userId: string): Promise<{ ok: boolean }> {
  for (const table of ACCOUNT_TABLES) {
    const { error } = await admin.from(table).delete().eq("user_id", userId);
    if (error) {
      console.error(`[delete-account] ${table}: ${error.message}`);
      return { ok: false };
    }
  }
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) {
    console.error(`[delete-account] auth: ${error.message}`);
    return { ok: false };
  }
  return { ok: true };
}

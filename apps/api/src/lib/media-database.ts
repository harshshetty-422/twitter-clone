import { z } from "zod";

// The caller supplies an audited, restricted database connection. This module
// never creates a privileged client or reads credentials.
export type MediaDatabaseExecutor = { query(sql: string, values: unknown[]): Promise<{ rows: unknown[] }> };
const uuid = z.string().uuid();
const intentInput = z.object({ ownerId: uuid, purpose: z.enum(["avatar", "post"]), key: uuid, checksum: z.string().regex(/^[0-9a-f]{64}$/), publicId: z.string().max(255), token: uuid }).strict();
const intentRow = z.object({ asset_id: uuid, state: z.enum(["uploading", "upload_uncertain", "ready", "attached", "cleanup_pending", "deleting", "deleted"]) }).strict();

export function createMediaDatabase(db: MediaDatabaseExecutor) {
  return {
    async createPostImageIntent(input: z.infer<typeof intentInput>) {
      const value = intentInput.parse(input);
      if (value.purpose !== "post") throw new Error("Invalid purpose");
      const result = await db.query("select * from private.media_post_upload_intent($1,$2,$3,$4,$5)", [value.ownerId, value.key, value.checksum, value.publicId, value.token]);
      return z.tuple([intentRow.extend({ owns_upload: z.boolean(), lease_ms: z.number().int().min(0).max(120000) })]).parse(result.rows)[0];
    },
    async createAvatarIntent(input: z.infer<typeof intentInput>) {
      const value = intentInput.parse(input);
      if (value.purpose !== "avatar") throw new Error("Invalid purpose");
      const result = await db.query("select * from private.media_avatar_upload_intent($1,$2,$3,$4,$5)", [value.ownerId, value.key, value.checksum, value.publicId, value.token]);
      return z.tuple([intentRow.extend({ owns_upload: z.boolean(), lease_ms: z.number().int().min(0).max(120000), operation_complete: z.boolean() })]).parse(result.rows)[0];
    },
    async verifyAccess() {
      const result = await db.query("select current_user = 'media_backend' as role_ok, has_function_privilege(current_user, 'private.media_claim(uuid)', 'EXECUTE') as claim_ok, has_table_privilege(current_user, 'private.media_assets', 'SELECT') as table_read", []);
      const row = z.tuple([z.object({ role_ok: z.boolean(), claim_ok: z.boolean(), table_read: z.boolean() }).strict()]).parse(result.rows)[0];
      return row.role_ok && row.claim_ok && !row.table_read;
    },
    async createIntent(input: z.infer<typeof intentInput>) {
      const value = intentInput.parse(input);
      const result = await db.query("select * from private.media_intent($1,$2,$3,$4,$5,$6)", [value.ownerId, value.purpose, value.key, value.checksum, value.publicId, value.token]);
      return z.tuple([intentRow]).parse(result.rows)[0];
    },
    async complete(assetId: string, token: string, url: string, width: number, height: number) {
      const input = z.object({ assetId: uuid, token: uuid, url: z.string().url(), width: z.number().int().min(1).max(4096), height: z.number().int().min(1).max(4096) }).strict().parse({ assetId, token, url, width, height });
      const result = await db.query("select private.media_complete($1,$2,$3,$4,$5) as completed", [input.assetId, input.token, input.url, input.width, input.height]);
      return z.tuple([z.object({ completed: z.boolean() }).strict()]).parse(result.rows)[0].completed;
    },
    async recover() {
      const result = await db.query("select private.media_recover_uploads() as recovered", []);
      return z.tuple([z.object({ recovered: z.number().int().min(0).max(40) }).strict()]).parse(result.rows)[0].recovered;
    },
    async claim(token: string) {
      const result = await db.query("select * from private.media_claim($1)", [uuid.parse(token)]);
      return z.array(z.object({ asset_id: uuid, public_id: z.string().min(1).max(255), uncertain: z.boolean() }).strict()).max(1).parse(result.rows)[0] ?? null;
    },
    async finish(assetId: string, token: string, success: boolean) {
      const result = await db.query("select private.media_finish($1,$2,$3,$4) as finished", [uuid.parse(assetId), uuid.parse(token), success, success ? null : "provider"]);
      return z.tuple([z.object({ finished: z.boolean() }).strict()]).parse(result.rows)[0].finished;
    },
  };
}

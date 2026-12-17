// Pure offline-queue rules (no React Native imports, so they can be tested in Node).
export type Table = 'todos' | 'routines' | 'diary_entries' | 'moods';
export type Row = { id: string; [key: string]: unknown };
export type Change =
  | { kind: 'upsert'; table: Table; row: Row; ifAbsent?: boolean }
  | { kind: 'delete'; table: Table; id: string }
  | { kind: 'photo_put'; path: string }
  | { kind: 'photo_remove'; paths: string[] };
export type Op = Change & { seq: number };

/** What the list looks like once the waiting changes are applied. */
export function applyChanges<T extends { id: string }>(rows: T[], changes: Change[], table: Table): T[] {
  const byId = new Map(rows.map((r) => [r.id, r]));
  for (const c of changes) {
    if (c.kind === 'delete' && c.table === table) byId.delete(c.id);
    if (c.kind === 'upsert' && c.table === table) {
      const old = byId.get(c.row.id);
      if (old && c.ifAbsent) continue;
      byId.set(c.row.id, { ...old, ...c.row } as unknown as T);
    }
  }
  return [...byId.values()];
}

/** Bad data can never succeed, so it is dropped. Everything else (offline, expired login) is retried. */
export const isPermanent = (code: string | undefined) => /^(22|23)/.test(code ?? '');

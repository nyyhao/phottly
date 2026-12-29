import { sql } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { connectTestDatabase } from '../../testing/integration/database';
const SCHEMAS = [
  'identity',
  'accounts',
  'billing',
  'credits',
  'rewards',
  'media',
  'personas',
  'generation',
  'workflows',
  'moderation',
  'notifications',
  'catalog',
];
const { db, close } = connectTestDatabase();
afterAll(() => close());
const schemaList = sql.join(
  SCHEMAS.map((schema) => sql`${schema}`),
  sql`, `,
);
describe('schema conventions', () => {
  it('every table with updated_at has the set_updated_at trigger', async () => {
    const result = await db.execute<{
      table: string;
    }>(sql`
      select c.table_schema || '.' || c.table_name as table
      from information_schema.columns c
      join information_schema.tables t
        on t.table_schema = c.table_schema and t.table_name = c.table_name and t.table_type = 'BASE TABLE'
      where c.column_name = 'updated_at' and c.table_schema in (${schemaList})
        and not exists (
          select 1 from pg_trigger tr
          join pg_class cl on cl.oid = tr.tgrelid
          join pg_namespace ns on ns.oid = cl.relnamespace
          where ns.nspname = c.table_schema and cl.relname = c.table_name and tr.tgname = 'set_updated_at'
        )
    `);
    expect(result.rows.map((row) => row.table)).toEqual([]);
  });
  it('every timestamp column is timestamptz', async () => {
    const result = await db.execute<{
      column: string;
    }>(sql`
      select table_schema || '.' || table_name || '.' || column_name as column
      from information_schema.columns
      where table_schema in (${schemaList}) and data_type = 'timestamp without time zone'
    `);
    expect(result.rows.map((row) => row.column)).toEqual([]);
  });
  it('every column name is snake_case', async () => {
    const result = await db.execute<{
      column: string;
    }>(sql`
      select table_schema || '.' || table_name || '.' || column_name as column
      from information_schema.columns
      where table_schema in (${schemaList}) and column_name !~ '^[a-z][a-z0-9_]*$'
    `);
    expect(result.rows.map((row) => row.column)).toEqual([]);
  });
  it('every user_id column references auth.users with cascade', async () => {
    const result = await db.execute<{
      column: string;
    }>(sql`
      select c.table_schema || '.' || c.table_name || '.' || c.column_name as column
      from information_schema.columns c
      join information_schema.tables t
        on t.table_schema = c.table_schema and t.table_name = c.table_name and t.table_type = 'BASE TABLE'
      where c.table_schema in (${schemaList}) and c.column_name = 'user_id'
        and not exists (
          select 1
          from pg_constraint con
          join pg_class cl on cl.oid = con.conrelid
          join pg_namespace ns on ns.oid = cl.relnamespace
          join pg_class ref on ref.oid = con.confrelid
          join pg_namespace refns on refns.oid = ref.relnamespace
          join pg_attribute att on att.attrelid = con.conrelid and att.attnum = any (con.conkey)
          where con.contype = 'f' and ns.nspname = c.table_schema and cl.relname = c.table_name
            and att.attname = c.column_name and refns.nspname = 'auth' and ref.relname = 'users'
            and con.confdeltype = 'c'
        )
    `);
    expect(result.rows.map((row) => row.column)).toEqual([]);
  });
});

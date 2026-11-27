// @vitest-environment node
import type { Client, QueryResultRow } from "pg";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";

import {
  asAnon,
  connectToDatabase,
  describeWithDatabase,
  queryAsUser as runQueryAsUser,
  resetDatabase,
  warnWhenDatabaseIsUnset,
} from "./support";

warnWhenDatabaseIsUnset();

/**
 * 项目多租户隔离集成测试（Phase 3）。
 * 在真实 PostgreSQL 上验证：
 *  - 租户 A 可对自己的项目进行增删改查；
 *  - 租户 B 无法查询、更新、删除租户 A 的项目；
 *  - 无法创建或修改项目以挂载到其他租户的 client_id；
 *  - 有项目的客户无法被直接删除（NO ACTION 外键约束）；
 *  - `anon` 角色无权读写项目。
 */

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";

let admin: Client;
let app: Client;

let clientA: string;
let clientB: string;
let projectA: string;
let projectB: string;

async function insertAuthUser(id: string, email: string) {
  await admin.query("insert into auth.users (id, email) values ($1, $2)", [id, email]);
}

function queryAsUser<T extends QueryResultRow>(
  userId: string,
  text: string,
  values: unknown[] = [],
) {
  return runQueryAsUser<T>(app, userId, text, values);
}

async function insertClientAs(userId: string, name: string): Promise<string> {
  const result = await queryAsUser<{ id: string }>(
    userId,
    "insert into public.clients (user_id, name) values ($1, $2) returning id",
    [userId, name],
  );

  return result.rows[0].id;
}

async function insertProjectAs(userId: string, clientId: string, name: string): Promise<string> {
  const result = await queryAsUser<{ id: string }>(
    userId,
    "insert into public.projects (user_id, client_id, name, status, value) values ($1, $2, $3, 'planning', 1500) returning id",
    [userId, clientId, name],
  );

  return result.rows[0].id;
}

describeWithDatabase("project tenant isolation", () => {
  beforeAll(async () => {
    ({ admin, app } = await connectToDatabase());
  });

  afterAll(async () => {
    await admin.end();
    await app.end();
  });

  beforeEach(async () => {
    await resetDatabase(admin);
    await insertAuthUser(USER_A, "tenant-a@example.com");
    await insertAuthUser(USER_B, "tenant-b@example.com");

    clientA = await insertClientAs(USER_A, "Acme Corporation");
    clientB = await insertClientAs(USER_B, "Globex");
    projectA = await insertProjectAs(USER_A, clientA, "Acme Website");
    projectB = await insertProjectAs(USER_B, clientB, "Globex Portal");
  });

  it("allows a tenant to read, update and delete only their own projects", async () => {
    const visible = await queryAsUser<{ id: string }>(USER_A, "select id from public.projects");
    expect(visible.rows).toEqual([{ id: projectA }]);
    expect(visible.rows.map((row) => row.id)).not.toContain(projectB);

    const updated = await queryAsUser(
      USER_A,
      "update public.projects set status = 'completed', value = 3000 where id = $1",
      [projectA],
    );
    expect(updated.rowCount).toBe(1);

    const deleted = await queryAsUser(USER_A, "delete from public.projects where id = $1", [
      projectA,
    ]);
    expect(deleted.rowCount).toBe(1);
  });

  it("prevents tenant B from viewing, updating or deleting tenant A's project", async () => {
    const visible = await queryAsUser<{ id: string }>(
      USER_B,
      "select id from public.projects where id = $1",
      [projectA],
    );
    expect(visible.rows).toEqual([]);

    const updated = await queryAsUser(
      USER_B,
      "update public.projects set name = 'Hijacked' where id = $1",
      [projectA],
    );
    expect(updated.rowCount).toBe(0);

    const deleted = await queryAsUser(USER_B, "delete from public.projects where id = $1", [
      projectA,
    ]);
    expect(deleted.rowCount).toBe(0);
  });

  it("blocks attaching a project to another tenant's client on insert or update", async () => {
    await expect(
      queryAsUser(
        USER_A,
        "insert into public.projects (user_id, client_id, name) values ($1, $2, 'Cross-tenant')",
        [USER_A, clientB],
      ),
    ).rejects.toThrow();

    await expect(
      queryAsUser(USER_A, "update public.projects set client_id = $1 where id = $2", [
        clientB,
        projectA,
      ]),
    ).rejects.toThrow();
  });

  it("refuses deleting a client that still owns projects (23503)", async () => {
    await expect(
      queryAsUser(USER_A, "delete from public.clients where id = $1", [clientA]),
    ).rejects.toMatchObject({ code: "23503" });
  });

  it("denies anon access to public.projects", async () => {
    await expect(asAnon(app, () => app.query("select id from public.projects"))).rejects.toThrow();
  });
});

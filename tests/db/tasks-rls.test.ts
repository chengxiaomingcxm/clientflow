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
 * 任务多租户隔离集成测试（Phase 4）。
 * 验证：
 *  - 租户 A 可对自己的任务进行增删改查；
 *  - 租户 B 无法查改删租户 A 的任务；
 *  - 无法创建或修改任务以挂载到其他租户的 project_id；
 *  - 有任务的项目无法被直接删除（23503）；
 *  - `anon` 角色无权访问 `public.tasks`。
 */

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";

let admin: Client;
let app: Client;

let projectA: string;
let projectB: string;
let taskA: string;
let taskB: string;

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

describeWithDatabase("task tenant isolation", () => {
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

    const clientA = (
      await queryAsUser<{ id: string }>(
        USER_A,
        "insert into public.clients (user_id, name) values ($1, 'Acme') returning id",
        [USER_A],
      )
    ).rows[0].id;
    const clientB = (
      await queryAsUser<{ id: string }>(
        USER_B,
        "insert into public.clients (user_id, name) values ($1, 'Globex') returning id",
        [USER_B],
      )
    ).rows[0].id;

    projectA = (
      await queryAsUser<{ id: string }>(
        USER_A,
        "insert into public.projects (user_id, client_id, name) values ($1, $2, 'Acme Site') returning id",
        [USER_A, clientA],
      )
    ).rows[0].id;
    projectB = (
      await queryAsUser<{ id: string }>(
        USER_B,
        "insert into public.projects (user_id, client_id, name) values ($1, $2, 'Globex App') returning id",
        [USER_B, clientB],
      )
    ).rows[0].id;

    taskA = (
      await queryAsUser<{ id: string }>(
        USER_A,
        "insert into public.tasks (user_id, project_id, title) values ($1, $2, 'Draft copy') returning id",
        [USER_A, projectA],
      )
    ).rows[0].id;
    taskB = (
      await queryAsUser<{ id: string }>(
        USER_B,
        "insert into public.tasks (user_id, project_id, title) values ($1, $2, 'Setup CI') returning id",
        [USER_B, projectB],
      )
    ).rows[0].id;
  });

  it("allows a tenant to read, update and delete only their own tasks", async () => {
    const visible = await queryAsUser<{ id: string }>(USER_A, "select id from public.tasks");
    expect(visible.rows).toEqual([{ id: taskA }]);
    expect(visible.rows.map((r) => r.id)).not.toContain(taskB);

    const updated = await queryAsUser(
      USER_A,
      "update public.tasks set status = 'done', priority = 'high' where id = $1",
      [taskA],
    );
    expect(updated.rowCount).toBe(1);

    const deleted = await queryAsUser(USER_A, "delete from public.tasks where id = $1", [taskA]);
    expect(deleted.rowCount).toBe(1);
  });

  it("prevents tenant B from viewing, updating or deleting tenant A's task", async () => {
    const visible = await queryAsUser<{ id: string }>(
      USER_B,
      "select id from public.tasks where id = $1",
      [taskA],
    );
    expect(visible.rows).toEqual([]);

    const updated = await queryAsUser(
      USER_B,
      "update public.tasks set title = 'Hijacked' where id = $1",
      [taskA],
    );
    expect(updated.rowCount).toBe(0);

    const deleted = await queryAsUser(USER_B, "delete from public.tasks where id = $1", [taskA]);
    expect(deleted.rowCount).toBe(0);
  });

  it("blocks attaching a task to another tenant's project", async () => {
    await expect(
      queryAsUser(
        USER_A,
        "insert into public.tasks (user_id, project_id, title) values ($1, $2, 'Cross-tenant')",
        [USER_A, projectB],
      ),
    ).rejects.toThrow();

    await expect(
      queryAsUser(USER_A, "update public.tasks set project_id = $1 where id = $2", [
        projectB,
        taskA,
      ]),
    ).rejects.toThrow();
  });

  it("refuses deleting a project that still owns tasks (23503)", async () => {
    await expect(
      queryAsUser(USER_A, "delete from public.projects where id = $1", [projectA]),
    ).rejects.toMatchObject({ code: "23503" });
  });

  it("denies anon access to public.tasks", async () => {
    await expect(asAnon(app, () => app.query("select id from public.tasks"))).rejects.toThrow();
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { constructEventMock, createAdminClientMock } = vi.hoisted(() => ({
  constructEventMock: vi.fn(),
  createAdminClientMock: vi.fn(),
}));

vi.mock("@/lib/billing/stripe", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/billing/stripe")>();
  return {
    ...actual,
    getStripeClient: () => ({
      webhooks: {
        constructEvent: constructEventMock,
      },
    }),
  };
});

vi.mock("@/lib/supabase/admin", () => ({
  createServiceRoleSupabaseClient: createAdminClientMock,
}));

import { POST } from "@/app/api/stripe/webhook/route";

describe("POST /api/stripe/webhook", () => {
  beforeEach(() => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_mock");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_mock");
    constructEventMock.mockReset();
    createAdminClientMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("rejects requests without stripe-signature header with 400", async () => {
    createAdminClientMock.mockReturnValue({ from: vi.fn() });

    const req = new Request("http://localhost:3000/api/stripe/webhook", {
      method: "POST",
      body: "{}",
    });
    const res = await POST(req);

    expect(res.status).toBe(400);
  });

  it("rejects invalid signatures with 400", async () => {
    createAdminClientMock.mockReturnValue({ from: vi.fn() });
    constructEventMock.mockImplementation(() => {
      throw new Error("bad signature");
    });

    const req = new Request("http://localhost:3000/api/stripe/webhook", {
      method: "POST",
      headers: { "stripe-signature": "t=1,v1=bad" },
      body: "{}",
    });
    const res = await POST(req);

    expect(res.status).toBe(400);
  });

  it("returns 200 duplicate=true when event_id was already processed (idempotency)", async () => {
    const insertMock = vi.fn().mockResolvedValue({ error: { code: "23505" } });
    createAdminClientMock.mockReturnValue({
      from: () => ({ insert: insertMock }),
    });
    constructEventMock.mockReturnValue({
      id: "evt_duplicate_1",
      type: "checkout.session.completed",
      data: { object: {} },
    });

    const req = new Request("http://localhost:3000/api/stripe/webhook", {
      method: "POST",
      headers: { "stripe-signature": "t=1,v1=valid" },
      body: "{}",
    });
    const res = await POST(req);
    const json = (await res.json()) as { received: boolean; duplicate?: boolean };

    expect(res.status).toBe(200);
    expect(json).toEqual({ received: true, duplicate: true });
  });

  it("upserts subscription on checkout.session.completed", async () => {
    const upsertMock = vi.fn().mockResolvedValue({ error: null });
    const insertMock = vi.fn().mockResolvedValue({ error: null });

    createAdminClientMock.mockReturnValue({
      from: (table: string) =>
        table === "stripe_webhook_events" ? { insert: insertMock } : { upsert: upsertMock },
    });

    constructEventMock.mockReturnValue({
      id: "evt_checkout_1",
      type: "checkout.session.completed",
      data: {
        object: {
          client_reference_id: "11111111-1111-4111-8111-111111111111",
          metadata: { userId: "11111111-1111-4111-8111-111111111111", plan: "pro" },
          customer: "cus_test_123",
          subscription: "sub_test_456",
        },
      },
    });

    const req = new Request("http://localhost:3000/api/stripe/webhook", {
      method: "POST",
      headers: { "stripe-signature": "t=1,v1=valid" },
      body: "{}",
    });
    const res = await POST(req);

    expect(res.status).toBe(200);
    expect(upsertMock).toHaveBeenCalledWith({
      user_id: "11111111-1111-4111-8111-111111111111",
      plan: "pro",
      status: "active",
      stripe_customer_id: "cus_test_123",
      stripe_subscription_id: "sub_test_456",
      cancel_at_period_end: false,
    });
  });
});

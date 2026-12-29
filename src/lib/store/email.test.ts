import { afterEach, describe, expect, it, vi } from "vitest";

import { orderConfirmationText, sendEmail } from "./email";
import type { StoreEnv } from "./env";

const env = { RESEND_API_KEY: "re_test_key" } as unknown as StoreEnv;
const message = { to: "buyer@example.com", subject: "Order", text: "Hello" };

function captureRequest() {
  const fetchMock = vi.fn<typeof fetch>(async () => new Response("{}"));
  vi.stubGlobal("fetch", fetchMock);
  return () => {
    const init = fetchMock.mock.calls[0]?.[1];
    return { headers: new Headers(init?.headers), body: JSON.parse(String(init?.body)) };
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("sendEmail", () => {
  it("replies to the orders mailbox and names the client, which Resend requires", async () => {
    const request = captureRequest();
    await expect(sendEmail(env, "store@example.com", message)).resolves.toEqual({ sent: true });
    expect(request().body.reply_to).toBe("orders@patriotronix.com");
    expect(request().headers.get("user-agent")).toBe("patriotronix-site");
  });

  it("uses another reply address when the message names one", async () => {
    const request = captureRequest();
    await sendEmail(env, "store@example.com", { ...message, replyTo: "support@patriotronix.com" });
    expect(request().body.reply_to).toBe("support@patriotronix.com");
  });
});

it("tells the buyer where returns and payment questions go", () => {
  const text = orderConfirmationText({
    orderId: "ABC",
    lines: [],
    subtotal: "$0.00",
    shipping: "$0.00",
    tax: "$0.00",
    total: "$0.00",
  });
  expect(text).toContain("Returns: returns@patriotronix.com");
  expect(text).toContain("Payment questions: billing@patriotronix.com");
});

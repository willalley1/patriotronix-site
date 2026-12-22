"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { recordServerEvent } from "@/lib/analytics";
import { cartAvailabilityMap } from "@/lib/store/availability";
import {
  addToCart,
  applyDiscountCode,
  readCartId,
  removeCartItem,
  setCartQty,
} from "@/lib/store/cart";
import { getDb } from "@/lib/store/db";
import { getEnv } from "@/lib/store/env";
import { consumeRateLimit, rateBucketForIp } from "@/lib/store/rate-limit";
import { verifyTurnstile } from "@/lib/turnstile";

const VARIANT_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const HANDLE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const NOTIFY_LIMIT = 5;
const NOTIFY_WINDOW_MS = 10 * 60 * 1000;

function formText(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function parseQuantity(raw: string, allowZero: boolean): number | null {
  const text = raw.trim();
  if (!/^\d+$/.test(text)) {
    return null;
  }
  const quantity = Number(text);
  if (!Number.isSafeInteger(quantity)) {
    return null;
  }
  const minimum = allowZero ? 0 : 1;
  return quantity >= minimum && quantity <= 99 ? quantity : null;
}

function isValidEmail(email: string): boolean {
  if (email.length < 3 || email.length > 254) {
    return false;
  }
  if (/\s/.test(email) || email.includes("..")) {
    return false;
  }
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function redirectToCartError(message: string): never {
  redirect(`/store/cart?error=${encodeURIComponent(message.slice(0, 220))}`);
}

async function requestIp(): Promise<string> {
  const store = await headers();
  const forwarded = store.get("x-forwarded-for")?.split(",")[0]?.trim();
  return store.get("cf-connecting-ip")?.trim() || forwarded || "local";
}

export async function addToCartAction(formData: FormData): Promise<void> {
  const variantId = formText(formData, "variant_id").trim();
  const qty = parseQuantity(formText(formData, "qty"), false);

  if (!VARIANT_ID_PATTERN.test(variantId)) {
    redirectToCartError("That item could not be added. Please try again from the product page.");
  }
  if (qty === null) {
    redirectToCartError("Enter a quantity between 1 and 99.");
  }

  const db = await getDb();
  const cartId = await readCartId();
  const availability = await cartAvailabilityMap(db, [variantId], cartId);
  const entry = availability.get(variantId);

  if (!entry || entry.active !== 1) {
    redirectToCartError("That item is not available.");
  }
  if (entry.available <= 0) {
    redirectToCartError("That item is sold out.");
  }
  if (qty > entry.available) {
    redirectToCartError(`Only ${entry.available} left for that item.`);
  }

  let failure: string | null = null;
  try {
    await addToCart(db, variantId, qty);
  } catch (error: unknown) {
    failure =
      error instanceof Error ? error.message : "That item could not be added. Please try again.";
  }

  if (failure) {
    redirectToCartError(failure);
  }

  revalidatePath("/store/cart");
  redirect("/store/cart?added=1");
}

export async function setQtyAction(formData: FormData): Promise<void> {
  const variantId = formText(formData, "variant_id").trim();
  const qty = parseQuantity(formText(formData, "qty"), true);

  if (!VARIANT_ID_PATTERN.test(variantId)) {
    redirectToCartError("That cart item could not be updated. Please try again.");
  }
  if (qty === null) {
    redirectToCartError("Enter a quantity between 0 and 99. Use 0 or Remove to take an item out.");
  }

  const db = await getDb();
  await setCartQty(db, variantId, qty);
  revalidatePath("/store/cart");
  redirect("/store/cart");
}

export async function removeItemAction(formData: FormData): Promise<void> {
  const variantId = formText(formData, "variant_id").trim();

  if (!VARIANT_ID_PATTERN.test(variantId)) {
    redirectToCartError("That cart item could not be removed. Please try again.");
  }

  const db = await getDb();
  await removeCartItem(db, variantId);
  revalidatePath("/store/cart");
  redirect("/store/cart");
}

export async function applyDiscountAction(formData: FormData): Promise<void> {
  const submitted =
    formText(formData, "discount_code").trim() || formText(formData, "code").trim();

  const db = await getDb();
  const problem = await applyDiscountCode(db, submitted);

  if (problem) {
    redirectToCartError(problem);
  }

  revalidatePath("/store/cart");
  redirect(submitted ? "/store/cart?discount=applied" : "/store/cart?discount=removed");
}

type NotifyCode = "ok" | "invalid" | "error" | "blocked" | "rate";

export async function notifyAction(formData: FormData): Promise<void> {
  const handle = formText(formData, "handle").trim();
  const variantId = formText(formData, "variant_id").trim();
  const email = formText(formData, "email").trim().toLowerCase();
  const honeypot = formText(formData, "website").trim();
  const turnstileToken = formText(formData, "turnstile_token").trim();

  const productPath = HANDLE_PATTERN.test(handle) ? `/store/products/${handle}` : "/store";

  function notifyRedirect(code: NotifyCode): never {
    redirect(`${productPath}?notify=${code}`);
  }

  if (honeypot) {
    notifyRedirect("ok");
  }

  if (!HANDLE_PATTERN.test(handle)) {
    redirect("/store");
  }
  if (!isValidEmail(email)) {
    notifyRedirect("invalid");
  }
  if (!VARIANT_ID_PATTERN.test(variantId)) {
    notifyRedirect("error");
  }

  const db = await getDb();
  const ip = await requestIp();
  const bucket = await rateBucketForIp("notify", ip);
  const allowed = await consumeRateLimit(db, bucket, NOTIFY_LIMIT, NOTIFY_WINDOW_MS);
  if (!allowed) {
    notifyRedirect("rate");
  }

  const env = await getEnv();
  const turnstile = await verifyTurnstile(env.TURNSTILE_SECRET_KEY, turnstileToken, {
    remoteIp: ip === "local" ? undefined : ip,
  });
  if (!turnstile.ok) {
    notifyRedirect(turnstile.reason === "unavailable" ? "error" : "blocked");
  }

  const variant = await db
    .prepare("SELECT id FROM variants WHERE id = ? AND active = 1")
    .bind(variantId)
    .first<{ id: string }>();

  if (!variant) {
    notifyRedirect("error");
  }

  await db
    .prepare(
      `INSERT OR IGNORE INTO notify_requests (id, email, variant_id, created_at, notified_at)
       VALUES (?, ?, ?, ?, NULL)`,
    )
    .bind(crypto.randomUUID(), email, variantId, Date.now())
    .run();

  await recordServerEvent(db, "notify_submit", productPath);
  revalidatePath(productPath);
  notifyRedirect("ok");
}

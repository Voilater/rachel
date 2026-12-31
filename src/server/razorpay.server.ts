import { createHmac, timingSafeEqual } from "node:crypto";

import type { ConfirmedOrder } from "@/lib/order-confirmation";
import type { CreateOrderInput } from "@/server/orders";
import { createOrderImpl, getOrderByNumberImpl } from "@/server/orders.server";
import {
  parseOrderPayload,
  prepareOrderInput,
  toConfirmedOrder,
} from "@/server/payment.server";
import { execute, queryOne } from "@/server/db";
import { resolveSessionUser } from "@/server/session-resolve";

const RAZORPAY_API = "https://api.razorpay.com/v1";
export const RAZORPAY_PROVIDER = "Razorpay";

interface PaymentIntentRow {
  payment_id: string;
  order_number: string;
  amount: number;
  currency: string;
  order_payload: CreateOrderInput | string;
  completed_order_id: string | null;
}

interface RazorpayOrder {
  id: string;
  amount: number;
  currency: string;
  status: string;
}

interface RazorpayPayment {
  id: string;
  order_id: string | null;
  amount: number;
  currency: string;
  status: "created" | "authorized" | "captured" | "refunded" | "failed";
  method?: string;
}

function getKeys() {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) {
    throw new Error("Online payment is not configured yet.");
  }
  return { keyId, keySecret };
}

async function razorpayRequest<T>(
  path: string,
  init: { method?: "GET" | "POST"; body?: unknown } = {},
): Promise<T> {
  const { keyId, keySecret } = getKeys();
  const response = await fetch(`${RAZORPAY_API}${path}`, {
    method: init.method ?? "GET",
    headers: {
      Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(20_000),
  });
  const payload = (await response.json().catch(() => null)) as
    (T & { error?: { description?: string } }) | null;
  if (!response.ok || !payload) {
    console.error(
      "[razorpay] request failed",
      path,
      response.status,
      payload?.error?.description,
    );
    throw new Error("The payment service is unavailable. Please try again.");
  }
  return payload;
}

const toPaise = (amount: number) => Math.round(amount * 100);

export async function createRazorpayOrderImpl(data: CreateOrderInput) {
  const order = await prepareOrderInput(data);
  const { keyId } = getKeys();
  const amountPaise = toPaise(order.total);

  const razorpayOrder = await razorpayRequest<RazorpayOrder>("/orders", {
    method: "POST",
    body: {
      amount: amountPaise,
      currency: "INR",
      receipt: order.orderNumber,
      notes: { orderNumber: order.orderNumber },
    },
  });
  if (razorpayOrder.amount !== amountPaise) {
    throw new Error("The payment amount could not be confirmed.");
  }

  await execute(
    `INSERT INTO payment_intents
      (payment_id, order_number, amount, currency, order_payload)
     VALUES (?, ?, ?, 'INR', ?)`,
    [
      razorpayOrder.id,
      order.orderNumber,
      order.total.toFixed(2),
      JSON.stringify(order),
    ],
  );

  return {
    keyId,
    razorpayOrderId: razorpayOrder.id,
    amountPaise,
    currency: "INR",
    orderNumber: order.orderNumber,
    prefill: {
      name: order.customer.name,
      email: order.customer.email,
      contact: order.customer.phone,
    },
  };
}

function isValidSignature(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  signature: string,
) {
  const { keySecret } = getKeys();
  const expected = createHmac("sha256", keySecret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function verifyRazorpayPaymentImpl(data: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): Promise<ConfirmedOrder> {
  const razorpayOrderId = data.razorpayOrderId.trim();
  const razorpayPaymentId = data.razorpayPaymentId.trim();
  const signature = data.razorpaySignature.trim();
  if (
    !/^order_[A-Za-z0-9]{6,40}$/.test(razorpayOrderId) ||
    !/^pay_[A-Za-z0-9]{6,40}$/.test(razorpayPaymentId) ||
    !/^[a-f0-9]{64}$/i.test(signature)
  ) {
    throw new Error("Payment details are invalid.");
  }
  if (!isValidSignature(razorpayOrderId, razorpayPaymentId, signature)) {
    throw new Error("Payment could not be verified.");
  }

  const intent = await queryOne<PaymentIntentRow>(
    "SELECT * FROM payment_intents WHERE payment_id = ?",
    [razorpayOrderId],
  );
  if (!intent) {
    throw new Error("Payment request was not found. Please contact us.");
  }

  const orderData = parseOrderPayload(intent.order_payload);
  const session = await resolveSessionUser();
  if (
    !session ||
    session.id !== orderData.customer.userId ||
    session.email.trim().toLowerCase() !==
      orderData.customer.email.trim().toLowerCase()
  ) {
    throw new Error(
      "Sign in to the account used for this checkout to view the order.",
    );
  }

  // Already recorded (e.g. the customer refreshed): return the same order.
  if (intent.completed_order_id) {
    const existing = await getOrderByNumberImpl(intent.order_number);
    if (existing?.payment?.paymentId === razorpayPaymentId) {
      return toConfirmedOrder(existing);
    }
    throw new Error("This order has already been paid.");
  }

  // Confirm with Razorpay that the money was really received for this order.
  let payment = await razorpayRequest<RazorpayPayment>(
    `/payments/${encodeURIComponent(razorpayPaymentId)}`,
  );
  const expectedPaise = toPaise(Number(intent.amount));
  if (
    payment.order_id !== razorpayOrderId ||
    payment.amount !== expectedPaise ||
    payment.currency !== "INR"
  ) {
    throw new Error("Payment does not match this order. Please contact us.");
  }
  if (payment.status === "authorized") {
    payment = await razorpayRequest<RazorpayPayment>(
      `/payments/${encodeURIComponent(razorpayPaymentId)}/capture`,
      { method: "POST", body: { amount: expectedPaise, currency: "INR" } },
    );
  }
  if (payment.status !== "captured") {
    throw new Error(
      "Payment was not completed. If money was deducted, it will be refunded by your bank.",
    );
  }

  let createdOrder: Awaited<ReturnType<typeof createOrderImpl>>;
  try {
    createdOrder = await createOrderImpl({
      ...orderData,
      payment: {
        provider: RAZORPAY_PROVIDER,
        paymentId: razorpayPaymentId,
        transactionReference: razorpayPaymentId,
        status: "paid",
      },
    });
  } catch (error) {
    // A second verify call may have raced this one and created it already.
    const existing = await getOrderByNumberImpl(intent.order_number);
    if (existing?.payment?.paymentId !== razorpayPaymentId) throw error;
    createdOrder = existing;
  }

  await execute(
    "UPDATE payment_intents SET completed_order_id = ? WHERE payment_id = ?",
    [createdOrder.id, razorpayOrderId],
  );

  return toConfirmedOrder(createdOrder);
}

"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { activePlan, getSubscription, saveCustomer } from "@/lib/billing";
import { requireRestaurant, requireUser } from "@/lib/data";
import { MAX_COUPON, PRICE, PRO_TRIAL_DAYS } from "@/lib/plans";
import { siteUrl } from "@/lib/utils";

async function origin() {
  const h = await headers();
  return h.get("origin") ?? siteUrl();
}

/** Abre el pago de Stripe para el plan elegido. */
export async function startCheckout(formData: FormData) {
  const plan = formData.get("plan") === "max" ? "max" : "pro";
  const user = await requireUser();
  if (user.is_anonymous || !user.email) redirect("/panel/plan?error=cuenta");
  const r = await requireRestaurant();
  const sub = await getSubscription(r.id);
  const base = await origin();

  // Si ya paga un plan, el cambio de plan se hace en el portal de Stripe
  if (activePlan(sub) !== "free" && sub?.stripe_customer_id) return openPortal();

  let customer = sub?.stripe_customer_id ?? null;
  if (!customer) {
    const c = await stripe().customers.create({
      email: user.email,
      name: r.name,
      metadata: { restaurant_id: r.id, owner_id: user.id },
    });
    customer = c.id;
    await saveCustomer(r.id, user.id, customer);
  }

  const params: Stripe.Checkout.SessionCreateParams = {
    mode: "subscription",
    customer,
    client_reference_id: r.id,
    line_items: [{ price: PRICE[plan], quantity: 1 }],
    locale: "es-419",
    success_url: `${base}/panel/plan?pago=ok`,
    cancel_url: `${base}/panel/plan`,
    customer_update: { name: "auto", address: "auto" },
    subscription_data: {
      metadata: { restaurant_id: r.id, owner_id: user.id },
      ...(plan === "pro" && !sub?.used_trial ? { trial_period_days: PRO_TRIAL_DAYS } : {}),
    },
  };
  if (plan === "max" && !sub?.used_max_offer) params.discounts = [{ coupon: MAX_COUPON }];

  let session: Stripe.Checkout.Session;
  try {
    session = await stripe().checkout.sessions.create(params);
  } catch (e) {
    // Si el cupón no existe todavía, se cobra el precio normal en vez de fallar
    if (!params.discounts) throw e;
    delete params.discounts;
    session = await stripe().checkout.sessions.create(params);
  }
  redirect(session.url!);
}

/** Portal de Stripe: cambiar tarjeta, ver facturas, cambiar o cancelar plan. */
export async function openPortal() {
  await requireUser();
  const r = await requireRestaurant();
  const sub = await getSubscription(r.id);
  if (!sub?.stripe_customer_id) redirect("/panel/plan");
  const portal = await stripe().billingPortal.sessions.create({
    customer: sub.stripe_customer_id,
    return_url: `${await origin()}/panel/plan`,
    locale: "es-419",
  });
  redirect(portal.url);
}

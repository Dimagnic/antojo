import "server-only";
import type Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { ACTIVE_STATUSES, planFromPrice, type PlanId } from "@/lib/plans";

export type Subscription = {
  restaurant_id: string;
  plan: PlanId;
  status: string;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  current_period_end: string | null;
  trial_end: string | null;
  cancel_at_period_end: boolean;
  used_trial: boolean;
  used_max_offer: boolean;
};

const iso = (s: number | null | undefined) => (s ? new Date(s * 1000).toISOString() : null);

/** Plan del restaurante leído con la sesión del dueño (RLS). */
export async function getSubscription(restaurantId: string): Promise<Subscription | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("subscriptions").select("*").eq("restaurant_id", restaurantId).maybeSingle();
  return data as Subscription | null;
}

/** Plan vigente: si la suscripción no está activa, vuelve a "free". */
export function activePlan(sub: Subscription | null): PlanId {
  if (!sub || !ACTIVE_STATUSES.includes(sub.status)) return "free";
  return sub.plan;
}

/** Guarda en Supabase el estado de una suscripción de Stripe (lo llama el webhook). */
export async function syncSubscription(sub: Stripe.Subscription) {
  const restaurantId = sub.metadata.restaurant_id;
  const ownerId = sub.metadata.owner_id;
  if (!restaurantId || !ownerId) return;
  const item = sub.items.data[0];
  const plan = planFromPrice(item?.price.id);
  const db = createAdminClient();
  const { data: prev } = await db.from("subscriptions").select("used_trial, used_max_offer").eq("restaurant_id", restaurantId).maybeSingle();
  const { error } = await db.from("subscriptions").upsert({
    restaurant_id: restaurantId,
    owner_id: ownerId,
    plan,
    status: sub.status,
    stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
    stripe_subscription_id: sub.id,
    price_id: item?.price.id ?? null,
    current_period_end: iso(item?.current_period_end),
    trial_end: iso(sub.trial_end),
    cancel_at_period_end: sub.cancel_at_period_end,
    used_trial: Boolean(prev?.used_trial || sub.trial_end),
    used_max_offer: Boolean(prev?.used_max_offer || plan === "max"),
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}

/** Guarda el cliente de Stripe aunque todavía no haya suscripción. */
export async function saveCustomer(restaurantId: string, ownerId: string, customerId: string) {
  const db = createAdminClient();
  const { error } = await db
    .from("subscriptions")
    .upsert({ restaurant_id: restaurantId, owner_id: ownerId, stripe_customer_id: customerId, updated_at: new Date().toISOString() });
  if (error) throw error;
}

export type PlanId = "free" | "pro" | "max";

/** Los IDs de precio no son secretos; se pueden cambiar con variables de entorno. */
export const PRICE = {
  pro: process.env.STRIPE_PRICE_PRO ?? "price_1UhUAEPEFouYGgtg8qtr2WoS",
  max: process.env.STRIPE_PRICE_MAX ?? "price_1UhUCQPEFouYGgtgZUpxIklh",
};
export const MAX_COUPON = process.env.STRIPE_COUPON_MAX ?? "MAX_PRIMER_MES";
export const PRO_TRIAL_DAYS = 14;

export const PLAN_INFO: Record<Exclude<PlanId, "free">, { name: string; price: string; tagline: string; features: string[] }> = {
  pro: {
    name: "Pro",
    price: "$349",
    tagline: "Todo para hacer crecer tu negocio",
    features: [
      "Platillos ilimitados con fotos y video",
      "Tu logo y colores en la carta",
      "Carrito con pedidos por WhatsApp sin comisión",
      "Invitación a reseñas en Google Maps",
      "Métricas de tu negocio",
    ],
  },
  max: {
    name: "Max",
    price: "$599",
    tagline: "Fideliza a tus clientes con puntos y juegos",
    features: [
      "Todo lo del plan Pro",
      "Puntos por cada compra",
      "Premios y canjes personalizados",
      "Ruleta “Juega y gana” para que vuelvan",
      "Carta en español e inglés",
      "Acompañamiento personalizado",
    ],
  },
};

export function planFromPrice(priceId: string | null | undefined): PlanId {
  if (priceId === PRICE.max) return "max";
  if (priceId === PRICE.pro) return "pro";
  return "free";
}

/** Estados de Stripe que mantienen el plan activo. */
export const ACTIVE_STATUSES = ["trialing", "active", "past_due"];

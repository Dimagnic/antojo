import type Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { syncSubscription } from "@/lib/billing";

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");
  if (!secret || !signature) return new Response("Falta la firma", { status: 400 });

  let event: Stripe.Event;
  try {
    event = await stripe().webhooks.constructEventAsync(await request.text(), signature, secret);
  } catch {
    return new Response("Firma inválida", { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const s = event.data.object;
        if (s.mode === "subscription" && s.subscription) {
          const id = typeof s.subscription === "string" ? s.subscription : s.subscription.id;
          await syncSubscription(await stripe().subscriptions.retrieve(id));
        }
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
      case "customer.subscription.paused":
      case "customer.subscription.resumed":
        // Se vuelve a leer para no guardar un estado viejo si los eventos llegan desordenados
        await syncSubscription(await stripe().subscriptions.retrieve(event.data.object.id));
        break;
      case "invoice.paid":
      case "invoice.payment_failed": {
        const sub = event.data.object.parent?.subscription_details?.subscription;
        if (sub) await syncSubscription(await stripe().subscriptions.retrieve(typeof sub === "string" ? sub : sub.id));
        break;
      }
    }
  } catch (e) {
    console.error("Webhook de Stripe:", e);
    return new Response("Error al procesar", { status: 500 });
  }
  return Response.json({ received: true });
}

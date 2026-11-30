import { Check, CreditCard, Crown, PartyPopper } from "lucide-react";
import { activePlan, getSubscription } from "@/lib/billing";
import { requireRestaurant, requireUser } from "@/lib/data";
import { PLAN_INFO, PRO_TRIAL_DAYS } from "@/lib/plans";
import { openPortal, startCheckout } from "./actions";

export const metadata = { title: "Mi plan" };

const fecha = (d: string | null) =>
  d ? new Date(d).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" }) : "";

export default async function Page({ searchParams }: { searchParams: Promise<{ pago?: string; error?: string }> }) {
  const { pago, error } = await searchParams;
  const user = await requireUser();
  const r = await requireRestaurant();
  const sub = await getSubscription(r.id);
  const plan = activePlan(sub);

  let estado = "Estás en el plan gratuito. Activa un plan para desbloquear todo.";
  if (plan !== "free" && sub) {
    if (sub.status === "trialing") estado = `Prueba gratis hasta el ${fecha(sub.trial_end)}. Después se cobra automáticamente.`;
    else if (sub.status === "past_due") estado = "No pudimos cobrar tu último pago. Actualiza tu tarjeta para no perder tu plan.";
    else if (sub.cancel_at_period_end) estado = `Tu plan se cancelará el ${fecha(sub.current_period_end)}.`;
    else estado = `Se renueva el ${fecha(sub.current_period_end)}.`;
  }

  return (
    <div className="space-y-6">
      {pago === "ok" && (
        <div className="flex items-center gap-3 rounded-3xl bg-gradient-to-r from-rosa to-rosa-600 p-5 text-white">
          <PartyPopper className="h-6 w-6 shrink-0" />
          <p className="font-semibold">¡Gracias! Estamos activando tu plan; puede tardar unos segundos. Si no aparece, recarga la página.</p>
        </div>
      )}
      {(error === "cuenta" || user.is_anonymous) && (
        <div className="rounded-3xl bg-sol/15 p-5 text-[14px] font-medium text-amber-800">
          Para activar un plan primero guarda tu cuenta con tu correo o con Google.
        </div>
      )}

      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-rosa-100 bg-white p-6 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm text-tinta-70">Tu plan actual</p>
          <p className="mt-1 text-2xl font-extrabold">
            {plan === "free" ? "Gratuito" : PLAN_INFO[plan].name}
            {sub?.status === "trialing" && <span className="ml-2 rounded-full bg-sol/20 px-2 py-0.5 align-middle text-xs font-bold text-amber-700">Prueba</span>}
          </p>
          <p className="mt-1 text-sm text-tinta-70">{estado}</p>
        </div>
        {sub?.stripe_customer_id && plan !== "free" && (
          <form action={openPortal}>
            <button className="inline-flex items-center gap-2 rounded-full bg-tinta px-5 py-2.5 text-sm font-semibold text-white hover:bg-tinta/90">
              <CreditCard className="h-4 w-4" /> Administrar suscripción
            </button>
          </form>
        )}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {(["pro", "max"] as const).map((id) => {
          const p = PLAN_INFO[id];
          const actual = plan === id;
          const dark = id === "max";
          const nota =
            id === "pro"
              ? sub?.used_trial ? "$349 MXN al mes" : `${PRO_TRIAL_DAYS} días gratis, luego $349 MXN al mes`
              : sub?.used_max_offer ? "$599 MXN al mes" : "$49 MXN el primer mes, luego $599 al mes";
          return (
            <div key={id} className={`flex flex-col rounded-[28px] p-6 ring-1 ${dark ? "bg-[#0f0a18] text-white ring-rosa/60" : "bg-white ring-rosa-100"}`}>
              <div className="flex items-center gap-2">
                {dark && <Crown className="h-5 w-5 text-sol" />}
                <h2 className="text-[22px] font-bold">{p.name}</h2>
                {actual && <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[11px] font-bold text-white">Tu plan</span>}
              </div>
              <p className={`text-[13px] ${dark ? "text-sol" : "text-tinta-70"}`}>{p.tagline}</p>
              <p className={`mt-4 text-[40px] font-extrabold leading-none ${dark ? "text-sol" : "text-rosa"}`}>
                {p.price}
                <span className={`ml-1 text-[13px] font-medium ${dark ? "text-white/70" : "text-tinta-70"}`}>MXN al mes</span>
              </p>
              <p className={`mt-1 text-[13px] ${dark ? "text-white/70" : "text-tinta-70"}`}>{nota}</p>
              <ul className="mt-5 flex-1 space-y-2.5">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2.5 text-[13.5px]">
                    <Check className={`mt-0.5 h-4 w-4 shrink-0 rounded-full p-0.5 ${dark ? "bg-sol text-tinta" : "bg-emerald-500 text-white"}`} />
                    {f}
                  </li>
                ))}
              </ul>
              {!actual && (
                <form action={plan === "free" ? startCheckout : openPortal} className="mt-6">
                  <input type="hidden" name="plan" value={id} />
                  <button
                    disabled={user.is_anonymous}
                    className={`w-full rounded-xl py-3 text-[15px] font-bold transition disabled:opacity-50 ${
                      dark ? "bg-gradient-to-r from-sol to-[#ff8a00] text-tinta hover:brightness-105" : "btn-primary text-white"
                    }`}
                  >
                    {plan === "free" ? (id === "pro" && !sub?.used_trial ? "Probar gratis 14 días" : `Activar ${p.name}`) : `Cambiar a ${p.name}`}
                  </button>
                </form>
              )}
            </div>
          );
        })}
      </div>
      <p className="text-center text-[12.5px] text-tinta-70">Pagos seguros con Stripe. Cancela cuando quieras desde “Administrar suscripción”.</p>
    </div>
  );
}

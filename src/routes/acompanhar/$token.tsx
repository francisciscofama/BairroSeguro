import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  MapPin,
  Radio,
  Route as RouteIcon,
  ShieldCheck,
} from "lucide-react";

import { getAccompanimentShare, type AccompanimentShare } from "@/services/residentApi";

export const Route = createFileRoute("/acompanhar/$token")({
  head: () => ({
    meta: [
      { title: "Acompanhar percurso — Bairro Seguro" },
      { name: "robots", content: "noindex,nofollow" },
      { name: "referrer", content: "no-referrer" },
      {
        name: "description",
        content: "Acompanhe em tempo real um percurso partilhado no Bairro Seguro.",
      },
    ],
  }),
  component: SharedAccompanimentPage,
});

function SharedAccompanimentPage() {
  const { token } = Route.useParams();
  const [trip, setTrip] = useState<AccompanimentShare | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const latest = await getAccompanimentShare(token);
        if (active) {
          setTrip(latest);
          setError("");
        }
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Não foi possível consultar o percurso.",
          );
        }
      }
    }

    void refresh();
    const intervalId = window.setInterval(() => void refresh(), 10_000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [token]);

  const updatedAt = trip?.locationUpdatedAt
    ? new Date(trip.locationUpdatedAt).toLocaleTimeString("pt-PT", {
        timeZone: "Africa/Luanda",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : null;
  const mapUrl =
    trip?.latitude !== undefined && trip.longitude !== undefined
      ? `https://www.google.com/maps?q=${trip.latitude},${trip.longitude}`
      : null;

  return (
    <main className="min-h-svh bg-[radial-gradient(ellipse_at_top,_#e7f2f6_0%,_#f6f8fa_42%,_#f8f8f5_100%)] px-4 py-7 text-slate-900 sm:py-10">
      <section className="mx-auto max-w-lg space-y-4">
        <header className="relative overflow-hidden rounded-[1.8rem] bg-gradient-to-br from-[#102b4d] via-[#15486e] to-[#146b72] p-6 text-white shadow-[0_22px_48px_rgba(16,43,77,0.2)]">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-14 size-44 rounded-full border-[24px] border-white/[0.06]"
          />
          <div className="relative flex items-center justify-between gap-3">
            <p className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-cyan-100">
              <ShieldCheck className="size-4" aria-hidden="true" />
              Bairro Seguro · Acompanhamento
            </p>
            <span className="flex size-10 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15">
              <RouteIcon className="size-5 text-cyan-100" aria-hidden="true" />
            </span>
          </div>
          <h1 className="relative mt-5 font-heading text-2xl font-bold">
            {trip ? `Percurso de ${trip.residentName}` : "Percurso acompanhado"}
          </h1>
          {trip && (
            <div className="relative mt-4 inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm text-blue-50">
              <MapPin className="size-4 text-cyan-200" aria-hidden="true" />
              <span>
                Destino: <strong>{trip.destination}</strong>
              </span>
            </div>
          )}
        </header>

        {error && (
          <p
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            {error}
          </p>
        )}

        {!trip && !error && (
          <p role="status" className="rounded-2xl bg-white p-4 text-sm text-slate-600 shadow-sm">
            A carregar a localização partilhada...
          </p>
        )}

        {trip && (
          <>
            <div
              role="status"
              className={`flex items-start gap-3 rounded-2xl border p-4 ${
                trip.status === "completed"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                  : trip.status === "overdue"
                    ? "border-amber-200 bg-amber-50 text-amber-950"
                    : trip.dangerAlerted
                      ? "border-red-200 bg-red-50 text-red-950"
                      : "border-blue-100 bg-white text-slate-800 shadow-[0_8px_24px_rgba(15,23,42,0.04)]"
              }`}
            >
              {trip.status === "completed" ? (
                <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              ) : trip.status === "overdue" || trip.dangerAlerted ? (
                <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              ) : trip.status === "active" ? (
                <Radio className="mt-0.5 size-5 shrink-0 text-emerald-700" aria-hidden="true" />
              ) : (
                <Clock3 className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              )}
              <div>
                <p className="font-bold">
                  {trip.status === "completed"
                    ? "Percurso terminado em segurança"
                    : trip.dangerAlerted
                      ? "Foi acionado um alerta de perigo"
                      : trip.status === "overdue"
                        ? "O prazo de chegada passou"
                        : "Percurso em andamento"}
                </p>
                <p className="mt-1 text-sm">
                  {trip.status === "completed"
                    ? "A localização deixou de ser partilhada."
                    : `Acompanhamento previsto até às ${new Date(trip.expiresAt).toLocaleTimeString(
                        "pt-PT",
                        { timeZone: "Africa/Luanda", hour: "2-digit", minute: "2-digit" },
                      )}.`}
                </p>
              </div>
            </div>

            {trip.status !== "completed" && (
              <div className="rounded-[1.5rem] border border-slate-200/80 bg-white p-5 shadow-[0_12px_30px_rgba(15,23,42,0.06)]">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 font-bold">
                    <span className="flex size-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                      <MapPin className="size-4" aria-hidden="true" />
                    </span>
                    Última localização
                  </div>
                  {mapUrl && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-800">
                      <span className="size-1.5 rounded-full bg-emerald-500" />
                      Localizado
                    </span>
                  )}
                </div>
                {mapUrl ? (
                  <>
                    <a
                      href={mapUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#163d72] to-[#17677a] px-4 text-sm font-bold text-white shadow-[0_8px_18px_rgba(22,61,114,0.15)] transition hover:-translate-y-0.5 hover:shadow-[0_12px_22px_rgba(22,61,114,0.2)]"
                    >
                      <MapPin className="size-4" aria-hidden="true" />
                      Ver localização no mapa
                    </a>
                    <p className="mt-3 text-xs text-slate-500">
                      {updatedAt ? `Atualizado às ${updatedAt} · ` : ""}A página atualiza
                      automaticamente a cada 10 segundos.
                    </p>
                  </>
                ) : (
                  <p className="mt-2 text-sm text-slate-600">
                    Ainda não foi recebida uma localização.
                  </p>
                )}
              </div>
            )}

            <p className="flex gap-2 rounded-2xl border border-blue-100 bg-blue-50/70 p-4 text-xs leading-relaxed text-blue-950">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-blue-700" aria-hidden="true" />
              Este link privado dá acesso à localização enquanto o percurso estiver ativo.
              Partilhe-o apenas com pessoas de confiança.
            </p>
          </>
        )}
      </section>
    </main>
  );
}

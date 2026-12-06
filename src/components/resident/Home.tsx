import { useEffect, useState, type ComponentType } from "react";
import {
  ArrowUpRight,
  CarFront,
  CircleAlert,
  HeartPulse,
  MapPin,
  PersonStanding,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import type { EmergencyContactGroup } from "./types";

function ClientLocationMap() {
  const [Map, setMap] = useState<ComponentType | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    let active = true;
    import("@/components/LocationMap")
      .then((module) => {
        if (active) setMap(() => module.default);
      })
      .catch((error: unknown) => {
        console.error("Não foi possível carregar o mapa.", error);
        if (active) setLoadFailed(true);
      });

    return () => {
      active = false;
    };
  }, []);

  if (loadFailed) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Não foi possível carregar o mapa neste momento.
      </p>
    );
  }

  return Map ? (
    <Map />
  ) : (
    <div className="h-[360px] w-full animate-pulse rounded-2xl bg-muted sm:h-[420px]" />
  );
}

export default function Home({
  onRequest,
  onAccompany,
}: {
  onRequest: (group: EmergencyContactGroup) => void;
  onAccompany: () => void;
}) {
  return (
    <section className="screen-arrive" aria-label="Início">
      <section className="mb-6" aria-label="Pedidos de emergência">
        <h3 className="mb-3 font-heading text-sm font-bold text-foreground">Acesso rápido</h3>
        <div className="grid grid-cols-2 gap-3">
          <Button
            type="button"
            onClick={() => onRequest("SOS")}
            className="h-32 flex-col gap-2 rounded-2xl border-0 bg-[#be1919] px-3 text-white shadow-[0_8px_18px_rgba(190,25,25,0.12)] hover:bg-[#aa1717]"
          >
            <CircleAlert className="size-7" strokeWidth={2.2} aria-hidden="true" />
            <span className="text-lg font-bold">SOS</span>
            <span className="text-xs font-medium opacity-90">Emergência imediata</span>
          </Button>

          <Button
            type="button"
            onClick={() => onRequest("Acidente")}
            className="h-32 flex-col gap-2 rounded-2xl border-0 bg-[#2463d4] px-3 text-white shadow-[0_8px_18px_rgba(36,99,212,0.12)] hover:bg-[#1f57be]"
          >
            <CarFront className="size-7" strokeWidth={2.2} aria-hidden="true" />
            <span className="text-lg font-bold">Acidente</span>
            <span className="text-xs font-medium opacity-90">Comunicar acidente</span>
          </Button>

          <Button
            type="button"
            onClick={() => onRequest("Saúde")}
            className="h-32 flex-col gap-2 rounded-2xl border-0 bg-[#16805a] px-3 text-white shadow-[0_8px_18px_rgba(22,128,90,0.12)] hover:bg-[#12734f]"
          >
            <HeartPulse className="size-7" strokeWidth={2.2} aria-hidden="true" />
            <span className="text-lg font-bold">Saúde</span>
            <span className="text-xs font-medium opacity-90">Pedir assistência médica</span>
          </Button>

          <Button
            type="button"
            onClick={() => onRequest("Ajuda")}
            className="h-32 flex-col gap-2 rounded-2xl border-0 bg-[#52627c] px-3 text-white shadow-[0_8px_18px_rgba(82,98,124,0.12)] hover:bg-[#46546a]"
          >
            <MapPin className="size-7" strokeWidth={2.2} aria-hidden="true" />
            <span className="text-lg font-bold">Ajuda</span>
            <span className="text-xs font-medium opacity-90">Pedir Ajuda</span>
          </Button>
        </div>
      </section>

      <section className="mb-6" aria-label="Acompanhamento de percurso">
        <Button
          type="button"
          onClick={onAccompany}
          className="group relative h-auto min-h-24 w-full justify-start gap-4 overflow-hidden rounded-[1.4rem] border border-white/10 bg-gradient-to-br from-[#163d72] via-[#174c79] to-[#146b72] px-4 py-4 text-left text-white shadow-[0_16px_34px_rgba(22,61,114,0.2)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_20px_40px_rgba(22,61,114,0.26)]"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-7 -top-10 size-32 rounded-full border-[18px] border-white/[0.07]"
          />
          <span className="relative flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/20">
            <PersonStanding className="size-6" strokeWidth={1.8} aria-hidden="true" />
          </span>
          <span className="relative min-w-0 flex-1">
            <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-cyan-100">
              Viaje com tranquilidade
            </span>
            <span className="mt-1 block text-[15px] font-bold leading-snug">
              Acompanhe-me até chegar
            </span>
            <span className="mt-1 block text-xs font-medium text-blue-100">
              Partilhe o percurso com quem confia
            </span>
          </span>
          <span className="relative flex size-9 shrink-0 items-center justify-center rounded-full bg-white/10 transition group-hover:bg-white/20">
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </span>
        </Button>
      </section>

      <section className="border-t border-border py-5" aria-label="Mapa da sua localização">
        <div className="mb-3">
          <h3 className="font-heading text-base font-bold">À sua volta</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Veja a sua localização, ruas e edifícios próximos.
          </p>
        </div>
        <ClientLocationMap />
      </section>
    </section>
  );
}

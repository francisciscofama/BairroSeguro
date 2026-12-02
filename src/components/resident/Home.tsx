import { useEffect, useState, type ComponentType } from "react";
import { CarFront, CircleAlert, HeartPulse, MapPin } from "lucide-react";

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

export default function Home({ onRequest }: { onRequest: (group: EmergencyContactGroup) => void }) {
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

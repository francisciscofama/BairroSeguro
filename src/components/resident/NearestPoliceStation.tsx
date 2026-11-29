import { useState } from "react";
import { ExternalLink, LocateFixed, Shield } from "lucide-react";

import { Button } from "@/components/ui/button";

type SearchState = {
  message: string;
  mapUrl: string | null;
};

export default function NearestPoliceStation() {
  const [searchState, setSearchState] = useState<SearchState | null>(null);
  const [isLocating, setIsLocating] = useState(false);

  function findNearbyStations() {
    if (!navigator.geolocation) {
      setSearchState({
        message:
          "Este dispositivo não disponibiliza localização. Pode abrir o mapa e pesquisar esquadras manualmente.",
        mapUrl: "https://www.google.com/maps/search/?api=1&query=esquadra+de+pol%C3%ADcia",
      });
      return;
    }

    setIsLocating(true);
    setSearchState(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const query = encodeURIComponent(
          `esquadra de polícia perto de ${coords.latitude},${coords.longitude}`,
        );
        setSearchState({
          message: "Localização obtida. Abra o mapa para ver as esquadras próximas.",
          mapUrl: `https://www.google.com/maps/search/?api=1&query=${query}`,
        });
        setIsLocating(false);
      },
      (error) => {
        const message =
          error.code === error.PERMISSION_DENIED
            ? "Permita o acesso à localização no navegador para procurar esquadras próximas."
            : error.code === error.TIMEOUT
              ? "A localização demorou demasiado. Tente novamente."
              : "Não foi possível obter a localização. Verifique o GPS e tente novamente.";
        setSearchState({ message, mapUrl: null });
        setIsLocating(false);
      },
      { enableHighAccuracy: false, timeout: 20000, maximumAge: 120000 },
    );
  }

  return (
    <section
      className="mt-6 overflow-hidden rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 to-white p-4"
      aria-labelledby="nearest-station-title"
    >
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
          <Shield className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="nearest-station-title" className="font-heading text-base font-bold text-slate-900">
            Esquadra mais próxima
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Encontre esquadras perto da sua localização. A pesquisa abre no Google Maps.
          </p>
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        onClick={findNearbyStations}
        disabled={isLocating}
        className="mt-4 h-11 w-full rounded-xl border-blue-200 bg-white font-semibold text-blue-700 hover:bg-blue-50"
      >
        <LocateFixed className={`size-4 ${isLocating ? "animate-pulse" : ""}`} aria-hidden="true" />
        {isLocating ? "A obter localização..." : "Encontrar esquadra"}
      </Button>
      {searchState && (
        <div className="mt-3" aria-live="polite">
          <p className="text-xs leading-relaxed text-slate-600">{searchState.message}</p>
          {searchState.mapUrl && (
            <a
              href={searchState.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-blue-700 underline-offset-4 hover:underline"
            >
              Abrir Google Maps <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      )}
    </section>
  );
}

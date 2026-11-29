import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/LocationMap")({
  component: RouteComponent,
});

function RouteComponent() {
  return <div>Hello "/LocationMap"!</div>;
}

import { useCallback, useEffect, useState } from "react";
import { Crosshair, MapPin } from "lucide-react";
import { Circle, CircleMarker, MapContainer, Popup, TileLayer, ZoomControl, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";

const DEFAULT_POSITION: [number, number] = [-8.8383, 13.2344];

type LocationState =
  | { status: "loading"; message: string }
  | { status: "located"; message: string; accuracy: number }
  | { status: "fallback"; message: string };

function MapViewport({
  position,
  accuracy,
  locationLabel,
}: {
  position: [number, number];
  accuracy: number | null;
  locationLabel: string;
}) {
  const map = useMap();

  useEffect(() => {
    map.setView(position, 18, { animate: true });
  }, [map, position]);

  return (
    <>
      {accuracy !== null && (
        <Circle
          center={position}
          radius={accuracy}
          pathOptions={{
            color: "#2563eb",
            fillColor: "#3b82f6",
            fillOpacity: 0.12,
            weight: 1,
          }}
        />
      )}
      <CircleMarker
        center={position}
        radius={8}
        pathOptions={{
          color: "#ffffff",
          fillColor: "#2563eb",
          fillOpacity: 1,
          weight: 3,
        }}
      >
        <Popup>{locationLabel}</Popup>
      </CircleMarker>
    </>
  );
}

export default function LocationMap() {
  const [position, setPosition] = useState<[number, number]>(DEFAULT_POSITION);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [locationState, setLocationState] = useState<LocationState>({
    status: "loading",
    message: "A obter a sua localização precisa…",
  });

  const locateUser = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationState({
        status: "fallback",
        message:
          "A localização deste dispositivo não está disponível. O mapa continua centrado no Bairro Mundial.",
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPosition([coords.latitude, coords.longitude]);
        setAccuracy(coords.accuracy);
        setLocationState({
          status: "located",
          accuracy: coords.accuracy,
          message: `Localização atual · precisão aproximada de ${Math.round(coords.accuracy)} m`,
        });
      },
      (error) => {
        const message =
          error.code === error.PERMISSION_DENIED
            ? "Sem permissão de localização. O mapa continua centrado no Bairro Mundial; pode ativar a permissão nas definições do navegador."
            : error.code === error.POSITION_UNAVAILABLE
              ? "Não foi possível confirmar a posição do dispositivo. O mapa continua centrado no Bairro Mundial."
              : "A localização está a demorar. O mapa continua disponível no Bairro Mundial; pode tentar localizar novamente.";
        setAccuracy(null);
        setPosition(DEFAULT_POSITION);
        setLocationState({ status: "fallback", message });
      },
      {
        enableHighAccuracy: false,
        timeout: 30000,
        maximumAge: 120000,
      },
    );
  }, []);

  useEffect(() => {
    locateUser();
  }, [locateUser]);

  return (
    <div>
      <div className="relative h-[360px] w-full overflow-hidden rounded-2xl border border-border shadow-sm sm:h-[420px]">
      <MapContainer
        center={position}
        zoom={18}
        minZoom={3}
        maxZoom={20}
        zoomControl={false}
        scrollWheelZoom={true}
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />

        <ZoomControl position="topright" />
        <MapViewport
          position={position}
          accuracy={accuracy}
          locationLabel={
            locationState.status === "located"
              ? "A sua localização atual"
              : "Centro do Bairro Mundial · localização aproximada"
          }
        />
      </MapContainer>
        <button
          type="button"
          onClick={locateUser}
          disabled={locationState.status === "loading"}
          aria-label="Atualizar e centrar na minha localização"
          title="A minha localização"
          className="absolute bottom-3 right-3 z-[1000] flex size-11 items-center justify-center rounded-xl border border-border bg-white text-blue-700 shadow-lg transition hover:bg-blue-50 disabled:cursor-wait disabled:opacity-70"
        >
          {locationState.status === "loading" ? (
            <MapPin className="size-5 animate-pulse" aria-hidden="true" />
          ) : (
            <Crosshair className="size-5" aria-hidden="true" />
          )}
        </button>
      </div>
      <p
        role={locationState.status === "fallback" ? "status" : undefined}
        className={`mt-2 text-xs leading-relaxed ${
          locationState.status === "fallback" ? "text-amber-800" : "text-muted-foreground"
        }`}
      >
        {locationState.message}
      </p>
    </div>
  );
}

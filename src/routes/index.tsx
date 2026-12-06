import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";

import AssaultStatusToast from "@/components/resident/AssaultStatusToast";
import BSeguroTV from "@/components/resident/BSeguroTV";
import BottomNavigation from "@/components/resident/BottomNavigation";
import Home from "@/components/resident/Home";
import JourneyCompanion from "@/components/resident/JourneyCompanion";
import NeighborhoodNotices from "@/components/resident/NeighborhoodNotices";
import Profile from "@/components/resident/Profile";
import RequestForm from "@/components/resident/RequestForm";
import RequestSent from "@/components/resident/RequestSent";
import ResidentHeader from "@/components/resident/ResidentHeader";
import Tracking from "@/components/resident/Tracking";
import type { AlertStatus, EmergencyContactGroup, RequestKind } from "@/components/resident/types";
import {
  dispatchEmergencyAlert,
  loginResident,
  type ActiveAccompaniment,
  SESSION_STORAGE_KEY,
  type ResidentSession,
} from "@/services/residentApi";
import Login from "./login";

type View =
  "entry" | "home" | "form" | "sent" | "tracking" | "notices" | "tv" | "profile" | "escort";
type Location = { latitude: number; longitude: number };
const ACTIVE_ACCOMPANIMENT_STORAGE_KEY = "bairro-seguro:active-accompaniment";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "B.Seguro — Apoio comunitário" },
      {
        name: "description",
        content: "Interfaces móveis de segurança, saúde e assistência comunitária, Luanda.",
      },
      { property: "og:title", content: "B.Seguro — Apoio comunitário" },
      {
        property: "og:description",
        content:
          "Interfaces móveis de segurança, saúde e assistência comunitária no Bairro Mundial, Luanda.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BairroSeguro,
});

function BairroSeguro() {
  const [session, setSession] = useState<ResidentSession | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [view, setView] = useState<View>("entry");
  const [activeAccompaniment, setActiveAccompaniment] = useState<ActiveAccompaniment | null>(null);
  const [kind, setKind] = useState<RequestKind>("Segurança");
  const [description, setDescription] = useState("");
  const [shareLocation, setShareLocation] = useState(false);
  const [requestNumber, setRequestNumber] = useState<string | null>(null);
  const [alertStatus, setAlertStatus] = useState<AlertStatus>({ type: null, message: "" });

  useEffect(() => {
    try {
      const savedSession = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (savedSession) {
        const parsed: unknown = JSON.parse(savedSession);
        if (isResidentSession(parsed)) {
          setSession(parsed);
          try {
            const savedAccompaniment = window.sessionStorage.getItem(
              ACTIVE_ACCOMPANIMENT_STORAGE_KEY,
            );
            if (savedAccompaniment) {
              const parsedAccompaniment: unknown = JSON.parse(savedAccompaniment);
              if (isActiveAccompaniment(parsedAccompaniment)) {
                setActiveAccompaniment(parsedAccompaniment);
                setView("escort");
              } else {
                window.sessionStorage.removeItem(ACTIVE_ACCOMPANIMENT_STORAGE_KEY);
                setView("home");
              }
            } else {
              setView("home");
            }
          } catch (error) {
            console.error("Não foi possível restaurar o percurso guardado.", error);
            window.sessionStorage.removeItem(ACTIVE_ACCOMPANIMENT_STORAGE_KEY);
            setView("home");
          }
        } else {
          window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
          window.sessionStorage.removeItem(ACTIVE_ACCOMPANIMENT_STORAGE_KEY);
        }
      }
    } catch (error) {
      console.error("Não foi possível restaurar a sessão do morador.", error);
      setView("home");
    } finally {
      setSessionLoaded(true);
    }
  }, []);

  async function signIn(credentials: { telefone: string; password: string }) {
    const newSession = await loginResident(credentials.telefone, credentials.password);
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(newSession));
    setSession(newSession);
    setView("home");
  }

  function signOut() {
    try {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
      window.sessionStorage.removeItem(ACTIVE_ACCOMPANIMENT_STORAGE_KEY);
    } catch (error) {
      console.error("Não foi possível remover a sessão guardada.", error);
    }
    setSession(null);
    setActiveAccompaniment(null);
    setAlertStatus({ type: null, message: "" });
    setView("entry");
  }

  async function startRequest(group: EmergencyContactGroup) {
    if (!session) {
      setView("entry");
      return;
    }

    setAlertStatus({
      type: "loading",
      message: "A obter localização (opcional) e a contactar os cinco contactos de emergência...",
    });

    try {
      const location = await getOptionalLocation();
      const result = await dispatchEmergencyAlert(session.token, group, location);
      const locationNote = location ? "" : " A localização não foi partilhada.";
      const deliveryErrors = [
        result.smsError ? `SMS: ${result.smsError}` : "",
        result.callsError ? `Chamadas: ${result.callsError}` : "",
        result.whatsappError ? `WhatsApp: ${result.whatsappError}` : "",
      ].filter(Boolean);
      const deliveryNote = deliveryErrors.length ? ` ${deliveryErrors.join(" ")}` : "";
      const message =
        `SMS aceites: ${result.smsAccepted}/${result.totalContacts}. ` +
        `Chamadas iniciadas: ${result.callsAccepted}/${result.totalContacts}. ` +
        `WhatsApp aceite: ${result.whatsappAccepted}/${result.totalContacts}.` +
        `${deliveryNote}${locationNote}`;

      if (result.smsAccepted === 5 && result.callsAccepted === 5 && result.whatsappAccepted === 5) {
        setAlertStatus({ type: "success", message });
      } else if (
        result.smsAccepted > 0 ||
        result.callsAccepted > 0 ||
        result.whatsappAccepted > 0
      ) {
        setAlertStatus({ type: "partial", message });
      } else {
        setAlertStatus({
          type: "error",
          message: `Nenhum SMS, chamada ou WhatsApp foi aceite pelo fornecedor.${deliveryNote}${locationNote}`,
        });
      }
    } catch (error) {
      setAlertStatus({
        type: "error",
        message: error instanceof Error ? error.message : "Não foi possível enviar o alerta.",
      });
    }
  }

  function onAccompanimentStarted(trip: ActiveAccompaniment) {
    try {
      window.sessionStorage.setItem(ACTIVE_ACCOMPANIMENT_STORAGE_KEY, JSON.stringify(trip));
    } catch (error) {
      console.error("Não foi possível guardar a sessão do percurso neste dispositivo.", error);
    }
    setActiveAccompaniment(trip);
  }

  function onAccompanimentEnded(message: string, allNotified: boolean, someNotified: boolean) {
    try {
      window.sessionStorage.removeItem(ACTIVE_ACCOMPANIMENT_STORAGE_KEY);
    } catch (error) {
      console.error("Não foi possível remover a sessão do percurso guardada.", error);
    }
    setActiveAccompaniment(null);
    setView("home");
    setAlertStatus({
      type: allNotified ? "success" : someNotified ? "partial" : "error",
      title: "Chegada confirmada",
      message,
    });
  }

  function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRequestNumber(`BS-${Math.floor(1000 + Math.random() * 9000)}`);
    setView("sent");
  }

  const back = () => setView("home");

  if (!sessionLoaded) {
    return <main className="min-h-svh bg-entry-background" aria-busy="true" />;
  }

  if (!session) {
    return <Login onSubmit={signIn} />;
  }

  return (
    <main className="resident-app mx-auto min-h-screen w-full max-w-[520px] bg-background pb-28 text-foreground shadow-[0_0_40px_rgba(15,23,42,0.06)]">
      <div className="px-5 pt-4 sm:px-7">
        {view !== "escort" && <ResidentHeader onProfile={() => setView("profile")} />}

        {view === "home" && <Home onRequest={startRequest} onAccompany={() => setView("escort")} />}
        {view === "escort" && (
          <JourneyCompanion
            token={session.token}
            residentName={session.resident.name}
            trip={activeAccompaniment}
            onStarted={onAccompanimentStarted}
            onEnded={onAccompanimentEnded}
            onBack={back}
          />
        )}
        {view === "form" && (
          <RequestForm
            kind={kind}
            description={description}
            shareLocation={shareLocation}
            onDescriptionChange={setDescription}
            onShareLocationChange={setShareLocation}
            onBack={back}
            onSubmit={submitRequest}
          />
        )}
        {view === "sent" && (
          <RequestSent
            kind={kind}
            number={requestNumber}
            onHome={back}
            onTrack={() => setView("tracking")}
          />
        )}
        {view === "tracking" && (
          <Tracking number={requestNumber} kind={kind} onBack={() => setView("notices")} />
        )}
        {view === "notices" && <NeighborhoodNotices token={session.token} />}
        {view === "tv" && <BSeguroTV />}
        {view === "profile" && (
          <Profile
            token={session.token}
            residentName={session.resident.name}
            residentPhone={session.resident.phone}
            onBack={back}
            onLogout={signOut}
          />
        )}
      </div>

      {view !== "escort" && (
        <BottomNavigation
          active={
            view === "notices" || view === "tracking" || view === "sent"
              ? "notices"
              : view === "tv"
                ? "tv"
                : view === "profile"
                  ? "profile"
                  : "home"
          }
          onHome={back}
          onNotices={() => setView("notices")}
          onTv={() => setView("tv")}
          onProfile={() => setView("profile")}
        />
      )}
      <AssaultStatusToast
        status={alertStatus}
        onDismiss={() => setAlertStatus({ type: null, message: "" })}
      />
    </main>
  );
}

function isActiveAccompaniment(value: unknown): value is ActiveAccompaniment {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<ActiveAccompaniment>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.shareToken === "string" &&
    typeof candidate.shareUrl === "string" &&
    typeof candidate.destination === "string" &&
    typeof candidate.expiresAt === "string" &&
    typeof candidate.totalContacts === "number" &&
    typeof candidate.smsAccepted === "number" &&
    typeof candidate.whatsappAccepted === "number"
  );
}

function isResidentSession(value: unknown): value is ResidentSession {
  if (!value || typeof value !== "object") {
    return false;
  }
  const candidate = value as Partial<ResidentSession>;
  return (
    typeof candidate.token === "string" &&
    typeof candidate.resident?.id === "number" &&
    typeof candidate.resident.name === "string" &&
    typeof candidate.resident.phone === "string"
  );
}

function getOptionalLocation(): Promise<Location | undefined> {
  if (!navigator.geolocation) {
    return Promise.resolve(undefined);
  }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude }),
      () => resolve(undefined),
      { enableHighAccuracy: false, maximumAge: 60_000, timeout: 2_500 },
    );
  });
}

import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { handleAssault } from "@/services/assaultService";
import AssaultStatusToast from "@/components/resident/AssaultStatusToast";
import BottomNavigation from "@/components/resident/BottomNavigation";
import Home from "@/components/resident/Home";
import NeighborhoodNotices from "@/components/resident/NeighborhoodNotices";
import Profile from "@/components/resident/Profile";
import RequestForm from "@/components/resident/RequestForm";
import RequestSent from "@/components/resident/RequestSent";
import ResidentHeader from "@/components/resident/ResidentHeader";
import Tracking from "@/components/resident/Tracking";
import type { AssaultStatus, RequestKind } from "@/components/resident/types";
import Login from "./login";

type View = "entry" | "home" | "form" | "sent" | "tracking" | "notices" | "profile";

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
  const [view, setView] = useState<View>("entry");
  const [kind, setKind] = useState<RequestKind>("Segurança");
  const [description, setDescription] = useState("");
  const [shareLocation, setShareLocation] = useState(false);
  const [requestNumber, setRequestNumber] = useState<string | null>(null);
  const [assaultStatus, setAssaultStatus] = useState<AssaultStatus>({
    type: null,
    message: "",
  });

  async function startRequest(nextKind: RequestKind) {
    if (nextKind === "Assaltos") {
      setAssaultStatus({
        type: "loading",
        message: "A obter localização e a enviar alerta...",
      });

      try {
        const resultado = await handleAssault({
          usuario_id: 1,
        });

        setAssaultStatus({
          type: "success",
          message: resultado?.message || "Alerta de socorro enviado com sucesso!",
        });
      } catch (error) {
        setAssaultStatus({
          type: "error",
          message: error instanceof Error ? error.message : "Não foi possível enviar o alerta.",
        });
      }

      return;
    }

    setAssaultStatus({ type: null, message: "" });
    setKind(nextKind);
    setDescription("");
    setShareLocation(false);
    setView("form");
  }

  function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRequestNumber(`BS-${Math.floor(1000 + Math.random() * 9000)}`);
    setView("sent");
  }

  const back = () => setView("home");

  if (view === "entry") {
    return (
      <Login
        onSubmit={(event) => {
          event.preventDefault();
          setView("home");
        }}
      />
    );
  }

  return (
    <main className="resident-app mx-auto min-h-screen w-full max-w-[520px] bg-background pb-28 text-foreground shadow-[0_0_40px_rgba(15,23,42,0.06)]">
      <div className="px-5 pt-4 sm:px-7">
        <ResidentHeader onProfile={() => setView("profile")} />

        {view === "home" && <Home onRequest={startRequest} />}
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
        {view === "notices" && <NeighborhoodNotices />}
        {view === "profile" && (
          <Profile onBack={back} />
        )}
      </div>

      <BottomNavigation
        active={
          view === "notices" || view === "tracking" || view === "sent"
            ? "notices"
            : view === "profile"
              ? "profile"
              : "home"
        }
        onHome={back}
        onNotices={() => setView("notices")}
        onProfile={() => setView("profile")}
      />
      <AssaultStatusToast
        status={assaultStatus}
        onDismiss={() => setAssaultStatus({ type: null, message: "" })}
      />
    </main>
  );
}

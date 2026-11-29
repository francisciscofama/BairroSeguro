import { ArrowRight, Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { RequestKind } from "./types";

type RequestSentProps = {
  kind: RequestKind;
  number: string | null;
  onHome: () => void;
  onTrack: () => void;
};

export default function RequestSent({ kind, number, onHome, onTrack }: RequestSentProps) {
  return (
    <section
      className="screen-arrive flex min-h-[70vh] flex-col items-center justify-center text-center"
      aria-label="Pedido registado"
    >
      <div className="mb-5 flex size-16 items-center justify-center rounded-full bg-status-soft text-status">
        <Check className="size-8" />
      </div>
      <h1 className="font-heading text-2xl font-bold">
        {kind === "Segurança" ? "Pedido de ajuda registado" : "Pedido registado"}
      </h1>
      <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground">
        {kind === "Segurança"
          ? "O envio de alertas aos contactos ainda não está ligado."
          : `O pedido de ${kind.toLowerCase()} foi registado apenas neste protótipo. Não foi enviado a uma central.`}
      </p>
      {kind !== "Segurança" && number && (
        <p className="mt-5 rounded-md bg-muted px-4 py-2 font-mono text-sm font-semibold">
          Referência {number}
        </p>
      )}
      {kind !== "Segurança" && (
        <Button onClick={onTrack} className="mt-7 h-12 w-full max-w-xs">
          Ver acompanhamento <ArrowRight />
        </Button>
      )}
      <Button onClick={onHome} variant="ghost" className="mt-2">
        Voltar ao início
      </Button>
    </section>
  );
}

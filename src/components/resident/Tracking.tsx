import { Check } from "lucide-react";

import PageHeading from "./PageHeading";
import type { RequestKind } from "./types";

type TrackingProps = {
  number: string | null;
  kind: RequestKind;
  onBack: () => void;
};

export default function Tracking({ number, kind, onBack }: TrackingProps) {
  return (
    <section className="screen-arrive" aria-label="Acompanhamento do pedido">
      <PageHeading
        title="Acompanhamento"
        subtitle="Estado do pedido neste protótipo"
        onBack={onBack}
      />
      <div className="mb-6 rounded-md border border-border bg-card p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs text-muted-foreground">Pedido de</p>
            <p className="mt-1 font-semibold">{kind}</p>
          </div>
          {number && <span className="font-mono text-xs text-muted-foreground">{number}</span>}
        </div>
        <span className="mt-4 inline-flex items-center gap-2 rounded-full bg-status-soft px-3 py-1.5 text-xs font-bold text-status">
          <span className="size-2 rounded-full bg-status" /> Registado no protótipo
        </span>
      </div>
      <ol className="space-y-0" aria-label="Etapas do pedido">
        <TimelineItem title="Pedido registado" detail="Apenas neste protótipo visual" active />
        <TimelineItem title="Em verificação" detail="Etapa ilustrativa · não iniciada" />
        <TimelineItem title="Encaminhado" detail="Depende de protocolos locais confirmados" />
        <TimelineItem title="Resolvido" detail="Etapa ilustrativa" last />
      </ol>
      <div className="mt-6 rounded-md bg-muted p-4 text-xs leading-relaxed text-muted-foreground">
        Nenhum operador está a acompanhar este pedido. Os canais de resposta serão definidos com os
        parceiros do projecto-piloto.
      </div>
    </section>
  );
}

function TimelineItem({
  title,
  detail,
  active = false,
  last = false,
}: {
  title: string;
  detail: string;
  active?: boolean;
  last?: boolean;
}) {
  return (
    <li className="flex min-h-20 gap-3">
      <div className="flex w-5 shrink-0 flex-col items-center">
        <span
          className={`mt-1 flex size-5 items-center justify-center rounded-full ${active ? "bg-primary text-primary-foreground" : "border-2 border-border bg-background"}`}
        >
          {active && <Check className="size-3" />}
        </span>
        {!last && <span className="min-h-8 w-px flex-1 bg-border" />}
      </div>
      <div className="pb-4">
        <p
          className={`text-sm font-semibold ${active ? "text-foreground" : "text-muted-foreground"}`}
        >
          {title}
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{detail}</p>
      </div>
    </li>
  );
}

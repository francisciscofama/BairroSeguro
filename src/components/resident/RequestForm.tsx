import type { FormEvent } from "react";
import {
  ArrowRight,
  CarFront,
  HeartPulse,
  MapPin,
  Shield,
  ShieldAlert,
  UsersRound,
  Wrench,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import PageHeading from "./PageHeading";
import type { RequestKind } from "./types";

const requestOptions = [
  { title: "Segurança", detail: "Perigo ou situação urgente", icon: ShieldAlert },
  { title: "Saúde", detail: "Precisa de assistência médica", icon: HeartPulse },
  { title: "Incêndio", detail: "Apoio a um morador", icon: UsersRound },
  { title: "Assaltos", detail: "Roubo ou agressão", icon: Shield },
  { title: "Acidente", detail: "Acidente ou colisão na via", icon: CarFront },
  { title: "Ocorrência no bairro", detail: "Iluminação, buracos ou inundação", icon: Wrench },
] as const satisfies readonly {
  title: RequestKind;
  detail: string;
  icon: LucideIcon;
}[];

type RequestFormProps = {
  kind: RequestKind;
  description: string;
  shareLocation: boolean;
  onDescriptionChange: (value: string) => void;
  onShareLocationChange: (value: boolean) => void;
  onBack: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

export default function RequestForm({
  kind,
  description,
  shareLocation,
  onDescriptionChange,
  onShareLocationChange,
  onBack,
  onSubmit,
}: RequestFormProps) {
  const selected = requestOptions.find((item) => item.title === kind);
  if (!selected) {
    return null;
  }
  const Icon = selected.icon;

  return (
    <section className="screen-arrive" aria-label={`Pedido de ${kind}`}>
      <PageHeading title={kind} subtitle={selected.detail} onBack={onBack} />
      <div className="mb-6 flex items-center gap-3 rounded-md bg-surface-green p-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-card text-primary">
          <Icon className="size-5" />
        </span>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Descreva brevemente o que está a acontecer. Não inclua dados sensíveis desnecessários.
        </p>
      </div>
      <form onSubmit={onSubmit} className="space-y-5">
        <label className="block text-sm font-semibold" htmlFor="request-description">
          O que aconteceu?
          <textarea
            id="request-description"
            required
            minLength={5}
            maxLength={500}
            value={description}
            onChange={(event) => onDescriptionChange(event.target.value)}
            placeholder="Escreva aqui os detalhes principais…"
            className="mt-2 min-h-32 w-full resize-y rounded-md border border-input bg-card px-3 py-3 text-sm font-normal text-foreground outline-none transition focus-visible:ring-2 focus-visible:ring-ring"
          />
          <span className="mt-1 block text-right text-xs font-normal text-muted-foreground">
            {description.length}/500
          </span>
        </label>
        <label className="flex cursor-pointer items-start gap-3 rounded-md border border-border bg-card p-4">
          <input
            type="checkbox"
            checked={shareLocation}
            onChange={(event) => onShareLocationChange(event.target.checked)}
            className="mt-0.5 size-4 accent-primary"
          />
          <span>
            <span className="flex items-center gap-2 text-sm font-semibold">
              <MapPin className="size-4 text-primary" /> Partilhar a minha localização
            </span>
            <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
              Opcional. A localização só deve ser partilhada com a sua autorização.
            </span>
          </span>
        </label>
        <Button type="submit" className="h-12 w-full text-base font-bold">
          Registar pedido <ArrowRight className="size-4" />
        </Button>
        <p className="text-center text-xs leading-relaxed text-muted-foreground">
          Demonstração: este botão não contacta serviços de emergência nem uma central.
        </p>
      </form>
    </section>
  );
}

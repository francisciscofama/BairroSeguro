import { ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";

type PageHeadingProps = {
  title: string;
  subtitle: string;
  onBack: () => void;
};

export default function PageHeading({ title, subtitle, onBack }: PageHeadingProps) {
  return (
    <header className="mb-7">
      <Button
        variant="ghost"
        size="sm"
        onClick={onBack}
        className="-ml-3 mb-4 px-3 text-muted-foreground"
      >
        <ArrowLeft className="size-4" /> Voltar
      </Button>
      <h1 className="font-heading text-2xl font-bold">{title}</h1>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{subtitle}</p>
    </header>
  );
}

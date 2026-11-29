import { UserRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import logo from "@/assets/logo.png";

export default function ResidentHeader({ onProfile }: { onProfile: () => void }) {
  return (
    <header className="mb-5 flex items-center justify-between pb-4">
      <div className="flex items-center gap-3">
        <img
          src={logo}
          alt="Logótipo Bairro Seguro"
          className="size-11 shrink-0 rounded-2xl bg-white object-contain p-1 shadow-sm ring-1 ring-border"
        />
        <div>
          <p className="font-heading text-[15px] font-bold leading-tight">Bairro Seguro</p>
          <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Segurança comunitária
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-700">
          Sistema ativo
        </span>
        <Button
          variant="ghost"
          size="icon"
          onClick={onProfile}
          aria-label="Abrir perfil"
        >
          <UserRound className="size-5" />
        </Button>
      </div>
    </header>
  );
}

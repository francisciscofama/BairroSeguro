import { House, Megaphone, Tv, UserRound } from "lucide-react";

import { Button } from "@/components/ui/button";

type BottomNavigationProps = {
  active: "home" | "notices" | "tv" | "profile";
  onHome: () => void;
  onNotices: () => void;
  onTv: () => void;
  onProfile: () => void;
};

export default function BottomNavigation({
  active,
  onHome,
  onNotices,
  onTv,
  onProfile,
}: BottomNavigationProps) {
  const links = [
    { id: "home" as const, label: "Início", icon: House, onClick: onHome },
    { id: "notices" as const, label: "Avisos", icon: Megaphone, onClick: onNotices },
    { id: "tv" as const, label: "TV", icon: Tv, onClick: onTv },
    { id: "profile" as const, label: "Perfil", icon: UserRound, onClick: onProfile },
  ];

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-10 mx-auto grid w-full max-w-[520px] grid-cols-4 border-t border-border/80 bg-white/95 px-3 pb-[max(env(safe-area-inset-bottom),0.5rem)] pt-2 shadow-[0_-8px_24px_rgba(15,23,42,0.06)] backdrop-blur-xl"
    >
      {links.map(({ id, label, icon: Icon, onClick }) => (
        <Button
          key={id}
          variant="ghost"
          onClick={onClick}
          aria-current={active === id ? "page" : undefined}
          className={`h-14 flex-col gap-1 rounded-md text-xs ${active === id ? "text-primary" : "text-muted-foreground"}`}
        >
          <Icon className="size-5" aria-hidden="true" />
          <span>{label}</span>
        </Button>
      ))}
    </nav>
  );
}

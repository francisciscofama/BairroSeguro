import { House, ClipboardList, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";

type BottomNavigationProps = {
  active: "home" | "requests" | "profile";
  onHome: () => void;
  onRequests: () => void;
  onProfile: () => void;
};

export default function BottomNavigation({
  active,
  onHome,
  onRequests,
  onProfile,
}: BottomNavigationProps) {
  const links = [
    { id: "home" as const, label: "Início", icon: House, onClick: onHome },
    { id: "requests" as const, label: "Pedidos", icon: ClipboardList, onClick: onRequests },
    { id: "profile" as const, label: "Perfil", icon: UserRound, onClick: onProfile },
  ];

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-10 mx-auto grid w-full max-w-[520px] grid-cols-3 border-t border-border bg-card/95 px-3 pb-[max(env(safe-area-inset-bottom),0.5rem)] pt-2 backdrop-blur"
    >
      {links.map(({ id, label, icon: Icon, onClick }) => (
        <Button
          key={id}
          variant="ghost"
          onClick={onClick}
          aria-current={active === id ? "page" : undefined}
          className={`h-14 flex-col gap-1 rounded-md text-xs ${
            active === id ? "text-primary" : "text-muted-foreground"
          }`}
        >
          <Icon className="size-5" aria-hidden="true" />
          <span>{label}</span>
        </Button>
      ))}
    </nav>
  );
}

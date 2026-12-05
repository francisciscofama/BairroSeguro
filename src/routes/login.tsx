import { useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight, LockKeyhole, MessageCircle, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import logo from "@/assets/logo.png";
import { loginResident, SESSION_STORAGE_KEY } from "@/services/residentApi";

export const Route = createFileRoute("/login")({
  component: LoginRoute,
});

type LoginProps = {
  onSubmit: (credentials: { telefone: string; password: string }) => Promise<void>;
};

export default function Login({ onSubmit }: LoginProps) {
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await onSubmit({ telefone: phone, password });
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Não foi possível iniciar sessão.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="relative flex min-h-svh items-center justify-center overflow-hidden bg-entry-background px-5 py-10 text-entry-foreground">
      <div className="pointer-events-none absolute -left-24 top-[-8rem] size-72 rounded-full bg-entry-accent/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-24 size-80 rounded-full bg-blue-500/10 blur-3xl" />
      <div className="relative w-full max-w-96">
        {/* Cabeçalho */}
        <header className="mb-6 flex items-center gap-3">
          <img
            src={logo}
            alt="Logótipo Bairro Seguro"
            className="size-14 shrink-0 rounded-2xl bg-white/95 object-contain p-1.5 shadow-lg"
          />

          <div>
            <p className="text-sm font-bold leading-tight">Bairro Seguro</p>
            <p className="mt-1 text-[10px] font-semibold uppercase text-entry-muted">
              Segurança comunitária
            </p>
          </div>
        </header>

        {/* Caixa de Login */}
        <section className="rounded-[28px] border border-white/10 bg-entry-surface/95 px-6 py-7 shadow-[0_24px_60px_rgba(0,0,0,0.28)] backdrop-blur sm:px-7">
          <div className="mb-5 size-11 rounded-2xl bg-entry-accent/10 p-3 text-entry-accent">
            <Smartphone className="size-5" />
          </div>
          <h1 className="font-heading text-2xl font-bold tracking-tight">Entrar na sua conta</h1>

          <form onSubmit={submit} className="mt-6 space-y-4">
            <label
              className="block text-[10px] font-bold uppercase text-entry-muted"
              htmlFor="phone-number"
            >
              Número de telemóvel
              <span className="mt-2 flex h-12 items-center rounded-xl border border-entry-border bg-entry-field px-3 text-sm font-normal normal-case text-entry-muted">
                <span className="shrink-0">+244</span>

                <span className="mx-3 h-5 border-l border-entry-border" />

                <Smartphone className="mr-2 size-4 shrink-0" />

                <input
                  id="phone-number"
                  type="tel"
                  autoComplete="tel-national"
                  placeholder="923 456 789"
                  aria-label="Número de telemóvel"
                  required
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  className="min-w-0 flex-1 bg-transparent text-entry-foreground outline-none placeholder:text-entry-muted/70"
                />
              </span>
            </label>

            <label
              className="block text-[10px] font-bold uppercase text-entry-muted"
              htmlFor="resident-password"
            >
              Palavra-passe
              <span className="mt-2 flex h-12 items-center rounded-xl border border-entry-border bg-entry-field px-3 text-sm font-normal normal-case text-entry-muted">
                <LockKeyhole className="mr-3 size-4 shrink-0" />
                <input
                  id="resident-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  minLength={12}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="min-w-0 flex-1 bg-transparent text-entry-foreground outline-none placeholder:text-entry-muted/70"
                  placeholder="Mínimo de 12 caracteres"
                />
              </span>
            </label>

            {errorMessage && (
              <p role="alert" className="rounded-xl bg-red-500/10 p-3 text-xs text-red-200">
                {errorMessage}
              </p>
            )}

            <Button
              type="submit"
              disabled={isSubmitting}
              className="h-11 w-full bg-entry-accent font-semibold text-entry-accent-foreground hover:bg-entry-accent/90"
            >
              {isSubmitting ? "A verificar..." : "Entrar"}
              <ArrowRight className="size-4" />
            </Button>
          </form>

          <div className="mt-5 border-t border-entry-border pt-4 text-center">
            <p className="text-xs leading-relaxed text-entry-muted">
              Ainda não tem conta? Fale connosco pelo WhatsApp para pedir a criação.
            </p>
            <a
              href={`https://wa.me/244952336572?text=${encodeURIComponent("Olá, gostaria de criar uma conta no Bairro Seguro.")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-green-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-green-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-400 focus-visible:ring-offset-2 focus-visible:ring-offset-entry-surface"
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              Criar conta pelo WhatsApp
            </a>
          </div>
        </section>
      </div>
    </main>
  );
}

function LoginRoute() {
  const navigate = useNavigate();

  async function signIn(credentials: { telefone: string; password: string }) {
    const session = await loginResident(credentials.telefone, credentials.password);
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    await navigate({ to: "/" });
  }

  return <Login onSubmit={signIn} />;
}

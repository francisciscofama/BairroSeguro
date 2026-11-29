import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Building2,
  Check,
  Clock3,
  Droplet,
  MapPin,
  Megaphone,
  Plus,
  Search,
  ShieldAlert,
  UserRound,
} from "lucide-react";

import { Button } from "@/components/ui/button";

const STORAGE_KEY = "bairro-seguro:avisos";

const noticeCategories = [
  { name: "Água ou energia", icon: Droplet },
  { name: "Cortes de estrada", icon: MapPin },
  { name: "Objectos perdidos", icon: Search },
  { name: "Pessoas desaparecidas", icon: UserRound },
  { name: "Situações suspeitas", icon: ShieldAlert },
  { name: "Comunicados da administração", icon: Building2 },
] as const;

type NoticeCategory = (typeof noticeCategories)[number]["name"];
type NoticeFilter = "Todos" | NoticeCategory;

type NeighborhoodNotice = {
  id: string;
  title: string;
  category: NoticeCategory;
  description: string;
  location: string;
  createdAt: string;
  status: "pending";
};

function isNeighborhoodNotice(value: unknown): value is NeighborhoodNotice {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const notice = value as Partial<NeighborhoodNotice>;
  return (
    typeof notice.id === "string" &&
    typeof notice.title === "string" &&
    noticeCategories.some(({ name }) => name === notice.category) &&
    typeof notice.description === "string" &&
    typeof notice.location === "string" &&
    typeof notice.createdAt === "string" &&
    notice.status === "pending"
  );
}

export default function NeighborhoodNotices() {
  const [notices, setNotices] = useState<NeighborhoodNotice[]>([]);
  const [isStorageReady, setIsStorageReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [filter, setFilter] = useState<NoticeFilter>("Todos");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<NoticeCategory>(noticeCategories[0].name);
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [confirmation, setConfirmation] = useState(false);
  const [submittedMessage, setSubmittedMessage] = useState("");

  useEffect(() => {
    try {
      const savedNotices = window.localStorage.getItem(STORAGE_KEY);
      if (savedNotices) {
        const parsed: unknown = JSON.parse(savedNotices);
        if (!Array.isArray(parsed) || !parsed.every(isNeighborhoodNotice)) {
          throw new Error("Os avisos guardados têm um formato inválido.");
        }
        setNotices(parsed);
      }
    } catch (error) {
      console.error("Não foi possível carregar os avisos guardados.", error);
      setStorageError("Não foi possível carregar os avisos guardados neste navegador.");
    } finally {
      setIsStorageReady(true);
    }
  }, []);

  useEffect(() => {
    if (!isStorageReady) {
      return;
    }

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(notices));
    } catch (error) {
      console.error("Não foi possível guardar os avisos neste navegador.", error);
      setStorageError("Não foi possível guardar os avisos neste navegador.");
    }
  }, [isStorageReady, notices]);

  const filteredNotices = useMemo(
    () => notices.filter((notice) => filter === "Todos" || notice.category === filter),
    [filter, notices],
  );

  function submitNotice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();
    if (!trimmedTitle || !trimmedDescription || !confirmation) {
      return;
    }

    setNotices((current) => [
      {
        id: crypto.randomUUID(),
        title: trimmedTitle,
        category,
        description: trimmedDescription,
        location: location.trim(),
        createdAt: new Date().toISOString(),
        status: "pending",
      },
      ...current,
    ]);
    setTitle("");
    setDescription("");
    setLocation("");
    setConfirmation(false);
    setIsFormOpen(false);
    setSubmittedMessage("Aviso enviado para revisão da administração.");
  }

  return (
    <section className="screen-arrive" aria-label="Avisos do bairro">
      <header className="mb-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-primary">
              <Megaphone className="size-4" aria-hidden="true" />
              Comunidade
            </p>
            <h1 className="mt-2 font-heading text-2xl font-bold tracking-tight">
              Avisos do bairro
            </h1>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Informações úteis partilhadas pelos moradores.
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold text-amber-800">
            Com revisão
          </span>
        </div>
      </header>

      <div className="mb-5 flex items-start gap-3 rounded-2xl border border-blue-100 bg-blue-50/80 p-4 text-blue-950">
        <Megaphone className="mt-0.5 size-5 shrink-0 text-blue-700" aria-hidden="true" />
        <p className="text-xs leading-relaxed">
          Protótipo: os avisos ficam guardados apenas neste navegador e não são partilhados com
          outros moradores. Cada publicação aguarda revisão antes de ser apresentada como pública.
        </p>
      </div>

      {storageError && (
        <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">
          {storageError}
        </p>
      )}
      {submittedMessage && (
        <p
          role="status"
          className="mb-4 flex items-center gap-2 rounded-xl bg-green-50 p-3 text-sm font-medium text-green-800"
        >
          <Check className="size-4 shrink-0" aria-hidden="true" />
          {submittedMessage}
        </p>
      )}

      <Button
        type="button"
        onClick={() => {
          setIsFormOpen((open) => !open);
          setSubmittedMessage("");
        }}
        className="mb-5 h-12 w-full rounded-xl font-bold"
        aria-expanded={isFormOpen}
        aria-controls="notice-form"
      >
        <Plus className="size-4" aria-hidden="true" />
        {isFormOpen ? "Fechar formulário" : "Publicar um aviso"}
      </Button>

      {isFormOpen && (
        <form
          id="notice-form"
          onSubmit={submitNotice}
          className="mb-6 space-y-4 rounded-2xl border border-border bg-card p-4 shadow-sm"
        >
          <h2 className="font-heading text-lg font-bold">Novo aviso</h2>
          <label className="block text-sm font-semibold" htmlFor="notice-title">
            Título
            <input
              id="notice-title"
              required
              maxLength={90}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Ex.: Falta de água na rua..."
              className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>

          <label className="block text-sm font-semibold" htmlFor="notice-category">
            Categoria
            <select
              id="notice-category"
              value={category}
              onChange={(event) => setCategory(event.target.value as NoticeCategory)}
              className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {noticeCategories.map(({ name }) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm font-semibold" htmlFor="notice-location">
            Local (opcional)
            <input
              id="notice-location"
              maxLength={100}
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              placeholder="Rua ou zona, sem morada particular"
              className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>

          <label className="block text-sm font-semibold" htmlFor="notice-description">
            Detalhes
            <textarea
              id="notice-description"
              required
              minLength={10}
              maxLength={500}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Partilhe informação útil e confirmada..."
              className="mt-1.5 min-h-28 w-full resize-y rounded-xl border border-input bg-background px-3 py-3 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <span className="mt-1 block text-right text-xs font-normal text-muted-foreground">
              {description.length}/500
            </span>
          </label>

          <div className="rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-950">
            Não inclua números de telefone, moradas particulares, fotografias ou acusações não
            confirmadas. Em perigo imediato, use o botão SOS.
          </div>

          <label className="flex cursor-pointer items-start gap-2 text-xs leading-relaxed text-muted-foreground">
            <input
              type="checkbox"
              required
              checked={confirmation}
              onChange={(event) => setConfirmation(event.target.checked)}
              className="mt-0.5 size-4 accent-primary"
            />
            <span>Confirmo que o aviso respeita estas orientações e contém informação útil.</span>
          </label>

          <Button type="submit" className="h-11 w-full rounded-xl font-bold">
            Enviar para revisão
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            O aviso só fica público após revisão da administração.
          </p>
        </form>
      )}

      <div className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-2">
        {(["Todos", ...noticeCategories.map(({ name }) => name)] as NoticeFilter[]).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setFilter(item)}
            aria-pressed={filter === item}
            className={`shrink-0 rounded-full border px-3 py-2 text-xs font-semibold transition-colors ${
              filter === item
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:bg-muted"
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      <section aria-labelledby="published-notices-title">
        <h2 id="published-notices-title" className="font-heading text-base font-bold">
          Avisos publicados
        </h2>
        <div className="mt-3 flex min-h-36 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/70 px-5 py-6 text-center">
          <Megaphone className="mb-2 size-6 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm font-semibold">Ainda não há avisos públicos</p>
          <p className="mt-1 max-w-xs text-xs leading-relaxed text-muted-foreground">
            Os avisos aparecem aqui depois de serem revistos pela administração.
          </p>
        </div>
      </section>

      {filteredNotices.length > 0 && (
        <section className="mt-6" aria-labelledby="pending-notices-title">
          <h2 id="pending-notices-title" className="font-heading text-base font-bold">
            A aguardar revisão
          </h2>
          <ul className="mt-3 space-y-3">
            {filteredNotices.map((notice) => {
              const Icon =
                noticeCategories.find(({ name }) => name === notice.category)?.icon ?? Megaphone;

              return (
                <li key={notice.id}>
                  <article className="rounded-2xl border border-amber-200 bg-card p-4 shadow-sm">
                    <div className="flex items-start gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-800">
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-semibold text-primary">
                            {notice.category}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                            <Clock3 className="size-3" aria-hidden="true" />
                            Em revisão
                          </span>
                        </div>
                        <h3 className="mt-1 break-words font-heading text-sm font-bold">
                          {notice.title}
                        </h3>
                        {notice.location && (
                          <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                            <MapPin className="size-3 shrink-0" aria-hidden="true" />
                            {notice.location}
                          </p>
                        )}
                        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">
                          {notice.description}
                        </p>
                        <time
                          className="mt-3 block text-[11px] text-muted-foreground"
                          dateTime={notice.createdAt}
                        >
                          Enviado{" "}
                          {new Intl.DateTimeFormat("pt-PT", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          }).format(new Date(notice.createdAt))}
                        </time>
                      </div>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </section>
  );
}

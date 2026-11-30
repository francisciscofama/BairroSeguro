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
import {
  createNeighborhoodNotice,
  getNeighborhoodNotices,
  type NeighborhoodNoticeRecord,
} from "@/services/residentApi";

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
  clientId: string;
  title: string;
  category: NoticeCategory;
  description: string;
  location: string;
  createdAt: string;
  status: "pending" | "approved" | "rejected";
  author?: string;
};

const categoryToSlug: Record<NoticeCategory, string> = {
  "Água ou energia": "agua_energia",
  "Cortes de estrada": "cortes_estrada",
  "Objectos perdidos": "objetos_perdidos",
  "Pessoas desaparecidas": "pessoas_desaparecidas",
  "Situações suspeitas": "situacoes_suspeitas",
  "Comunicados da administração": "comunicados",
};

const slugToCategory = Object.fromEntries(
  Object.entries(categoryToSlug).map(([category, slug]) => [slug, category]),
) as Record<string, NoticeCategory>;

function isLegacyNotice(value: unknown): value is Omit<NeighborhoodNotice, "clientId"> {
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

function fromApiNotice(notice: NeighborhoodNoticeRecord): NeighborhoodNotice {
  const category = slugToCategory[notice.category];
  if (!category) {
    throw new Error("O servidor devolveu uma categoria de aviso desconhecida.");
  }
  return {
    ...notice,
    clientId: notice.clientId ?? notice.id,
    category,
  };
}

export default function NeighborhoodNotices({ token }: { token: string }) {
  const [notices, setNotices] = useState<NeighborhoodNotice[]>([]);
  const [isLoadingNotices, setIsLoadingNotices] = useState(true);
  const [noticeError, setNoticeError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [filter, setFilter] = useState<NoticeFilter>("Todos");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<NoticeCategory>(noticeCategories[0].name);
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [confirmation, setConfirmation] = useState(false);
  const [submittedMessage, setSubmittedMessage] = useState("");

  useEffect(() => {
    let isCurrent = true;

    async function loadNotices() {
      setIsLoadingNotices(true);
      setNoticeError(null);
      try {
        const remoteNotices = await getNeighborhoodNotices(token);
        if (isCurrent) {
          setNotices(remoteNotices.map(fromApiNotice));
        }

        let legacyNotices: Array<Omit<NeighborhoodNotice, "clientId">> = [];
        try {
          const savedNotices = window.localStorage.getItem(STORAGE_KEY);
          if (savedNotices) {
            const parsed: unknown = JSON.parse(savedNotices);
            if (!Array.isArray(parsed) || !parsed.every(isLegacyNotice)) {
              throw new Error("Os avisos guardados têm um formato inválido.");
            }
            legacyNotices = parsed;
          }
        } catch (error) {
          console.error("Não foi possível ler os avisos locais antigos.", error);
          if (isCurrent) {
            setNoticeError(
              "Não foi possível importar os avisos guardados anteriormente neste dispositivo.",
            );
          }
        }

        if (legacyNotices.length > 0) {
          try {
            for (const notice of legacyNotices) {
              await createNeighborhoodNotice(token, {
                clientId: notice.id,
                category: categoryToSlug[notice.category],
                title: notice.title,
                description: notice.description,
                location: notice.location,
              });
            }
            window.localStorage.removeItem(STORAGE_KEY);
            const refreshedNotices = await getNeighborhoodNotices(token);
            if (isCurrent) {
              setNotices(refreshedNotices.map(fromApiNotice));
              setNoticeError(null);
            }
          } catch (error) {
            console.error("Não foi possível importar os avisos locais para a conta.", error);
            if (isCurrent) {
              setNoticeError(
                error instanceof Error
                  ? `Os avisos antigos continuam neste dispositivo, mas não foram todos enviados: ${error.message}`
                  : "Os avisos antigos continuam neste dispositivo, mas não foram todos enviados.",
              );
            }
          }
        }
      } catch (error) {
        console.error("Não foi possível carregar os avisos do servidor.", error);
        if (isCurrent) {
          setNoticeError(
            error instanceof Error ? error.message : "Não foi possível carregar os avisos.",
          );
        }
      } finally {
        if (isCurrent) {
          setIsLoadingNotices(false);
        }
      }
    }

    void loadNotices();
    return () => {
      isCurrent = false;
    };
  }, [token]);

  const filteredNotices = useMemo(
    () => notices.filter((notice) => filter === "Todos" || notice.category === filter),
    [filter, notices],
  );
  const approvedNotices = filteredNotices.filter((notice) => notice.status === "approved");
  const pendingNotices = filteredNotices.filter((notice) => notice.status === "pending");
  const rejectedNotices = filteredNotices.filter((notice) => notice.status === "rejected");

  async function submitNotice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();
    if (!trimmedTitle || !trimmedDescription || !confirmation) {
      return;
    }

    setIsSubmitting(true);
    setNoticeError(null);
    setSubmittedMessage("");
    const clientId = crypto.randomUUID();
    try {
      const createdNotice = await createNeighborhoodNotice(token, {
        clientId,
        category: categoryToSlug[category],
        title: trimmedTitle,
        description: trimmedDescription,
        location: location.trim(),
      });
      setNotices((current) => [fromApiNotice(createdNotice), ...current]);
      setTitle("");
      setDescription("");
      setLocation("");
      setConfirmation(false);
      setIsFormOpen(false);
      setSubmittedMessage("Aviso enviado para revisão da administração.");
    } catch (error) {
      setNoticeError(error instanceof Error ? error.message : "Não foi possível enviar o aviso.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="resident-notices screen-arrive" aria-label="Avisos do bairro">
      <header className="relative mb-5 overflow-hidden rounded-3xl bg-gradient-to-br from-blue-700 via-blue-600 to-indigo-700 p-5 text-white shadow-[0_14px_32px_rgba(37,99,235,0.2)]">
        <div className="absolute -right-7 -top-10 size-36 rounded-full border-[18px] border-white/10" />
        <div className="relative flex items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-blue-100">
              <Megaphone className="size-4" aria-hidden="true" /> Comunidade
            </p>
            <h1 className="mt-3 font-heading text-2xl font-bold tracking-tight">
              Avisos do bairro
            </h1>
            <p className="mt-1 text-sm leading-relaxed text-blue-100">
              Informações úteis partilhadas pelos moradores.
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-bold text-white ring-1 ring-white/20">
            Com revisão
          </span>
        </div>
      </header>

      <div className="mb-5 flex items-start gap-3 rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 to-white p-4 text-blue-950">
        <Megaphone className="mt-0.5 size-5 shrink-0 text-blue-700" aria-hidden="true" />
        <p className="text-xs leading-relaxed">
          Os avisos são enviados para revisão da administração. Só os avisos aprovados ficam
          visíveis aos moradores.
        </p>
      </div>

      {noticeError && (
        <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">
          {noticeError}
        </p>
      )}
      {isLoadingNotices && (
        <p role="status" className="mb-4 rounded-xl bg-blue-50 p-3 text-sm text-blue-800">
          A carregar avisos...
        </p>
      )}
      {submittedMessage && (
        <p
          role="status"
          className="mb-4 flex items-center gap-2 rounded-xl border border-blue-100 bg-blue-50 p-3 text-sm font-medium text-blue-800"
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
          className="mb-6 space-y-4 rounded-2xl border border-blue-100 bg-white p-4 shadow-[0_8px_24px_rgba(30,64,175,0.07)]"
        >
          <h2 className="font-heading text-lg font-bold text-slate-900">Novo aviso</h2>
          <label className="block text-sm font-semibold" htmlFor="notice-title">
            Título
            <input
              id="notice-title"
              required
              maxLength={90}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Ex.: Falta de água na rua..."
              className="mt-1.5 h-11 w-full rounded-xl border border-blue-100 bg-slate-50/70 px-3 text-sm font-normal outline-none transition focus-visible:border-blue-400 focus-visible:ring-2 focus-visible:ring-blue-200"
            />
          </label>

          <label className="block text-sm font-semibold" htmlFor="notice-category">
            Categoria
            <select
              id="notice-category"
              value={category}
              onChange={(event) => setCategory(event.target.value as NoticeCategory)}
              className="mt-1.5 h-11 w-full rounded-xl border border-blue-100 bg-slate-50/70 px-3 text-sm font-normal outline-none transition focus-visible:border-blue-400 focus-visible:ring-2 focus-visible:ring-blue-200"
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
              className="mt-1.5 h-11 w-full rounded-xl border border-blue-100 bg-slate-50/70 px-3 text-sm font-normal outline-none transition focus-visible:border-blue-400 focus-visible:ring-2 focus-visible:ring-blue-200"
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
              className="mt-1.5 min-h-28 w-full resize-y rounded-xl border border-blue-100 bg-slate-50/70 px-3 py-3 text-sm font-normal outline-none transition focus-visible:border-blue-400 focus-visible:ring-2 focus-visible:ring-blue-200"
            />
            <span className="mt-1 block text-right text-xs font-normal text-muted-foreground">
              {description.length}/500
            </span>
          </label>

          <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3 text-xs leading-relaxed text-blue-950">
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

          <Button
            type="submit"
            className="h-11 w-full rounded-xl font-bold"
            disabled={isSubmitting}
          >
            {isSubmitting ? "A enviar..." : "Enviar para revisão"}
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
        {approvedNotices.length > 0 ? (
          <NoticeList
            notices={approvedNotices}
            statusLabel="Publicado"
            statusClass="bg-green-50 text-green-800"
          />
        ) : (
          !isLoadingNotices && (
            <div className="mt-3 flex min-h-36 flex-col items-center justify-center rounded-2xl border border-dashed border-blue-200 bg-gradient-to-br from-blue-50/80 to-white px-5 py-6 text-center">
              <span className="mb-3 flex size-11 items-center justify-center rounded-2xl bg-blue-100 text-blue-700">
                <Megaphone className="size-5" aria-hidden="true" />
              </span>
              <p className="text-sm font-semibold">Ainda não há avisos públicos</p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-muted-foreground">
                Os avisos aparecem aqui depois de serem aprovados pela administração.
              </p>
            </div>
          )
        )}
      </section>

      {pendingNotices.length > 0 && (
        <section className="mt-6" aria-labelledby="pending-notices-title">
          <h2 id="pending-notices-title" className="font-heading text-base font-bold">
            A aguardar revisão
          </h2>
          <NoticeList
            notices={pendingNotices}
            statusLabel="Em revisão"
            statusClass="bg-blue-50 text-blue-800"
          />
        </section>
      )}

      {rejectedNotices.length > 0 && (
        <section className="mt-6" aria-labelledby="rejected-notices-title">
          <h2 id="rejected-notices-title" className="font-heading text-base font-bold">
            Não aprovados
          </h2>
          <NoticeList
            notices={rejectedNotices}
            statusLabel="Não aprovado"
            statusClass="bg-red-50 text-red-800"
          />
        </section>
      )}
    </section>
  );
}

function NoticeList({
  notices,
  statusLabel,
  statusClass,
}: {
  notices: NeighborhoodNotice[];
  statusLabel: string;
  statusClass: string;
}) {
  return (
    <ul className="mt-3 space-y-3">
      {notices.map((notice) => {
        const Icon =
          noticeCategories.find(({ name }) => name === notice.category)?.icon ?? Megaphone;

        return (
          <li key={notice.id}>
            <article className="rounded-2xl border border-blue-100 bg-white p-4 shadow-[0_4px_18px_rgba(30,64,175,0.05)]">
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 ring-1 ring-blue-100">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold text-primary">
                      {notice.category}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${statusClass}`}
                    >
                      <Clock3 className="size-3" aria-hidden="true" />
                      {statusLabel}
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
  );
}

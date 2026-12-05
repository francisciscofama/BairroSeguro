import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  Check,
  Clock3,
  Megaphone,
  MessageCircle,
  MoreVertical,
  Pencil,
  Plus,
  ThumbsUp,
  Trash2,
  MapPin,
} from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  createNeighborhoodNotice,
  deleteNeighborhoodNotice,
  getNeighborhoodNotices,
  reactToNeighborhoodNotice,
  type NeighborhoodNoticeRecord,
  updateNeighborhoodNotice,
} from "@/services/residentApi";

const STORAGE_KEY = "bairro-seguro:avisos";

const noticeCategories = [
  { name: "Avisos", icon: Megaphone },
  { name: "Diversos", icon: MapPin },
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
  whatsapp?: string;
  createdAt: string;
  status: "pending" | "approved" | "rejected";
  author?: string;
  isOwner?: boolean;
  reactions: { util: number; interessado: number; confirmar: number };
  myReaction: "util" | "interessado" | "confirmar" | null;
};

const categoryToSlug: Record<NoticeCategory, string> = {
  Avisos: "avisos",
  Diversos: "diversos",
};

const slugToCategory = Object.fromEntries(
  Object.entries(categoryToSlug).map(([category, slug]) => [slug, category]),
) as Record<string, NoticeCategory>;

function isLegacyNotice(value: unknown): value is Omit<NeighborhoodNotice, "clientId"> {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const notice = value as Partial<NeighborhoodNotice>;
  const legacyCategories = [
    ...noticeCategories.map(({ name }) => name),
    "Água ou energia",
    "Cortes de estrada",
    "Objectos perdidos",
    "Pessoas desaparecidas",
    "Situações suspeitas",
    "Comunicados da administração",
    "Oportunidades",
    "Negócios",
    "Emprego",
  ];
  return (
    typeof notice.id === "string" &&
    typeof notice.title === "string" &&
    legacyCategories.some((name) => name === notice.category) &&
    typeof notice.description === "string" &&
    typeof notice.location === "string" &&
    typeof notice.createdAt === "string" &&
    notice.status === "pending"
  );
}

function fromApiNotice(notice: NeighborhoodNoticeRecord): NeighborhoodNotice {
  const diverseSlugs = ["oportunidades", "negocios", "emprego"];
  const category =
    slugToCategory[notice.category] ??
    (diverseSlugs.includes(notice.category) ? "Diversos" : "Avisos");
  if (!category) {
    throw new Error("O servidor devolveu uma categoria de aviso desconhecida.");
  }
  return {
    ...notice,
    clientId: notice.clientId ?? notice.id,
    category,
    reactions: notice.reactions ?? { util: 0, interessado: 0, confirmar: 0 },
    myReaction: notice.myReaction ?? null,
  };
}

export default function NeighborhoodNotices({ token }: { token: string }) {
  const [notices, setNotices] = useState<NeighborhoodNotice[]>([]);
  const [isLoadingNotices, setIsLoadingNotices] = useState(true);
  const [noticeError, setNoticeError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingNoticeId, setEditingNoticeId] = useState<string | null>(null);
  const [noticeToDelete, setNoticeToDelete] = useState<NeighborhoodNotice | null>(null);
  const [isDeletingNotice, setIsDeletingNotice] = useState(false);
  const [filter, setFilter] = useState<NoticeFilter>("Todos");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<NoticeCategory>(noticeCategories[0].name);
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [confirmation, setConfirmation] = useState(false);
  const [submittedMessage, setSubmittedMessage] = useState("");
  const noticeFormRef = useRef<HTMLFormElement | null>(null);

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
              const legacyDiverseCategories = ["Oportunidades", "Negócios", "Emprego"];
              const migratedCategory: NoticeCategory = legacyDiverseCategories.includes(
                notice.category,
              )
                ? "Diversos"
                : "Avisos";
              await createNeighborhoodNotice(token, {
                clientId: notice.id,
                category: categoryToSlug[migratedCategory],
                title: notice.title,
                description: notice.description,
                location: notice.location,
                whatsapp: "",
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

  useEffect(() => {
    if (isFormOpen) {
      noticeFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [isFormOpen]);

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
    const noticeFields = {
      category: categoryToSlug[category],
      title: trimmedTitle,
      description: trimmedDescription,
      location: location.trim(),
      whatsapp: whatsapp.trim(),
    };
    try {
      if (editingNoticeId) {
        const updatedNotice = await updateNeighborhoodNotice(token, editingNoticeId, noticeFields);
        const normalizedNotice = fromApiNotice(updatedNotice);
        setNotices((current) =>
          current.map((notice) => (notice.id === editingNoticeId ? normalizedNotice : notice)),
        );
        setSubmittedMessage("Publicação editada e enviada para revisão.");
      } else {
        const createdNotice = await createNeighborhoodNotice(token, {
          ...noticeFields,
          clientId: crypto.randomUUID(),
        });
        setNotices((current) => [fromApiNotice(createdNotice), ...current]);
        setSubmittedMessage("Aviso enviado para revisão da administração.");
      }

      setTitle("");
      setDescription("");
      setLocation("");
      setWhatsapp("");
      setConfirmation(false);
      setEditingNoticeId(null);
      setIsFormOpen(false);
    } catch (error) {
      setNoticeError(
        error instanceof Error
          ? error.message
          : editingNoticeId
            ? "Não foi possível editar a publicação."
            : "Não foi possível enviar o aviso.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function reactNotice(noticeId: string, reaction: "util" | "interessado" | "confirmar") {
    try {
      const result = await reactToNeighborhoodNotice(token, noticeId, reaction);
      setNotices((current) =>
        current.map((notice) =>
          notice.id === noticeId
            ? { ...notice, reactions: result.reactions, myReaction: result.myReaction }
            : notice,
        ),
      );
    } catch (error) {
      setNoticeError(error instanceof Error ? error.message : "Não foi possível reagir.");
    }
  }

  function editNotice(notice: NeighborhoodNotice) {
    setEditingNoticeId(notice.id);
    setTitle(notice.title);
    setCategory(notice.category);
    setDescription(notice.description);
    setLocation(notice.location);
    setWhatsapp(notice.whatsapp ?? "");
    setConfirmation(false);
    setNoticeError(null);
    setSubmittedMessage("");
    setIsFormOpen(true);
  }

  async function confirmRemoveNotice() {
    const noticeBeingRemoved = noticeToDelete;
    if (!noticeBeingRemoved) {
      return;
    }

    setIsDeletingNotice(true);
    setNoticeError(null);
    try {
      await deleteNeighborhoodNotice(token, noticeBeingRemoved.id);
      setNotices((current) => current.filter((notice) => notice.id !== noticeBeingRemoved.id));
      setNoticeToDelete(null);
      setSubmittedMessage("Publicação removida.");
    } catch (error) {
      setNoticeToDelete(null);
      setNoticeError(
        error instanceof Error ? error.message : "Não foi possível remover a publicação.",
      );
    } finally {
      setIsDeletingNotice(false);
    }
  }

  return (
    <section className="resident-notices screen-arrive" aria-label="Avisos do bairro">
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

      <button
        type="button"
        onClick={() => {
          setIsFormOpen((open) => !open);
          setSubmittedMessage("");
        }}
        className="fixed bottom-24 z-20 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200"
        style={{ right: "max(calc((100vw - 520px) / 2 + 1.25rem), 1.25rem)" }}
        aria-label={isFormOpen ? "Fechar formulário de publicação" : "Publicar um aviso"}
        aria-expanded={isFormOpen}
        aria-controls="notice-form"
      >
        <Plus className="size-6" aria-hidden="true" />
      </button>

      {isFormOpen && (
        <form
          ref={noticeFormRef}
          id="notice-form"
          onSubmit={submitNotice}
          className="mb-6 scroll-mt-4 space-y-4 rounded-2xl border border-blue-100 bg-white p-4 shadow-[0_8px_24px_rgba(30,64,175,0.07)]"
        >
          <h2 className="font-heading text-lg font-bold text-slate-900">
            {editingNoticeId ? "Editar publicação" : "Novo aviso"}
          </h2>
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

          <label className="block text-sm font-semibold" htmlFor="notice-whatsapp">
            WhatsApp (opcional)
            <input
              id="notice-whatsapp"
              type="tel"
              inputMode="tel"
              maxLength={30}
              value={whatsapp}
              onChange={(event) => setWhatsapp(event.target.value)}
              placeholder="923 456 789 ou +244 923 456 789"
              className="mt-1.5 h-11 w-full rounded-xl border border-blue-100 bg-slate-50/70 px-3 text-sm font-normal outline-none transition focus-visible:border-blue-400 focus-visible:ring-2 focus-visible:ring-blue-200"
            />
            <span className="mt-1 block text-xs font-normal text-muted-foreground">
              Se preencher, o número ficará visível para os moradores nesta publicação.
            </span>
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
            Não inclua números de telefone nos detalhes, moradas particulares, fotografias ou
            acusações não confirmadas. Em perigo imediato, use o botão SOS.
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
            {isSubmitting
              ? editingNoticeId
                ? "A guardar..."
                : "A enviar..."
              : editingNoticeId
                ? "Guardar alterações"
                : "Enviar para revisão"}
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            {editingNoticeId
              ? "A publicação editada voltará para revisão da administração."
              : "O aviso só fica público após revisão da administração."}
          </p>
        </form>
      )}

      <div
        className="notice-feed-scroll max-h-[70vh] overflow-y-auto overscroll-contain pr-1"
        tabIndex={0}
        aria-label="Feed de publicações"
      >
        <div className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-2">
          {(["Todos", ...noticeCategories.map(({ name }) => name)] as NoticeFilter[]).map(
            (item) => (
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
            ),
          )}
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
              onReact={reactNotice}
              onEdit={editNotice}
              onDelete={setNoticeToDelete}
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
              onReact={reactNotice}
              onEdit={editNotice}
              onDelete={setNoticeToDelete}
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
              onReact={reactNotice}
              onEdit={editNotice}
              onDelete={setNoticeToDelete}
            />
          </section>
        )}
      </div>

      <AlertDialog
        open={noticeToDelete !== null}
        onOpenChange={(open) => {
          if (!open && !isDeletingNotice) {
            setNoticeToDelete(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover publicação?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação remove permanentemente a publicação
              {noticeToDelete ? ` “${noticeToDelete.title}”` : ""}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeletingNotice}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={isDeletingNotice}
              onClick={(event) => {
                event.preventDefault();
                void confirmRemoveNotice();
              }}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {isDeletingNotice ? "A remover..." : "Remover"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

function NoticeList({
  notices,
  statusLabel,
  statusClass,
  onReact,
  onEdit,
  onDelete,
}: {
  notices: NeighborhoodNotice[];
  statusLabel: string;
  statusClass: string;
  onReact: (noticeId: string, reaction: "util" | "interessado" | "confirmar") => void;
  onEdit: (notice: NeighborhoodNotice) => void;
  onDelete: (notice: NeighborhoodNotice) => void;
}) {
  return (
    <ul className="mt-3 space-y-3">
      {notices.map((notice) => {
        const Icon =
          noticeCategories.find(({ name }) => name === notice.category)?.icon ?? Megaphone;
        const isAviso = notice.category === "Avisos";

        return (
          <li key={notice.id}>
            <article className="rounded-2xl border border-blue-200 bg-blue-50/80 p-4 shadow-[0_4px_18px_rgba(30,64,175,0.05)]">
              <div className="flex items-start gap-3">
                <span
                  className={`flex size-10 shrink-0 items-center justify-center rounded-xl ring-1 ${
                    isAviso
                      ? "bg-red-100 text-red-800 ring-red-200"
                      : "bg-blue-100 text-blue-700 ring-blue-200"
                  }`}
                >
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-800">
                        {(notice.author?.trim().charAt(0) || "M").toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-slate-900">
                          {notice.author?.trim() || "Morador"}
                        </p>
                        <time
                          className="block text-[10px] text-muted-foreground"
                          dateTime={notice.createdAt}
                        >
                          {new Intl.DateTimeFormat("pt-PT", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          }).format(new Date(notice.createdAt))}
                        </time>
                      </div>
                    </div>
                    {notice.whatsapp && (
                      <a
                        href={`https://wa.me/${notice.whatsapp.replace(/\D/g, "")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-green-600 px-2.5 text-[11px] font-bold text-white transition-colors hover:bg-green-700"
                        aria-label={`Contactar ${notice.author?.trim() || "morador"} pelo WhatsApp`}
                      >
                        <MessageCircle className="size-3.5" aria-hidden="true" />
                        WhatsApp
                      </a>
                    )}
                    {notice.isOwner && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            aria-label={`Opções da publicação de ${notice.author?.trim() || "morador"}`}
                            className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          >
                            <MoreVertical className="size-5" aria-hidden="true" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => onEdit(notice)}>
                            <Pencil aria-hidden="true" />
                            Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() => onDelete(notice)}
                            className="text-red-600 focus:text-red-600"
                          >
                            <Trash2 aria-hidden="true" />
                            Remover
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold text-blue-800">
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
                  {statusLabel === "Publicado" && (
                    <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
                      {(
                        [
                          ["util", "Útil"],
                          ["interessado", "Interessado"],
                          ["confirmar", "Confirmar"],
                        ] as const
                      ).map(([reaction, label]) => {
                        const isActive = notice.myReaction === reaction;
                        return (
                          <button
                            key={reaction}
                            type="button"
                            onClick={() => onReact(notice.id, reaction)}
                            aria-pressed={isActive}
                            className={`flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors ${
                              isActive
                                ? "border-primary bg-blue-50 text-primary"
                                : "border-slate-200 bg-white text-muted-foreground hover:bg-slate-50"
                            }`}
                          >
                            {reaction === "util" ? (
                              <ThumbsUp className="size-3.5" aria-hidden="true" />
                            ) : (
                              <Check className="size-3.5" aria-hidden="true" />
                            )}
                            {label}
                            <span aria-label={`${notice.reactions[reaction]} pessoas`}>
                              {notice.reactions[reaction]}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </article>
          </li>
        );
      })}
    </ul>
  );
}

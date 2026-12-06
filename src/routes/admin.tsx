import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, LockKeyhole, LogOut, Save, ShieldCheck, UserPlus, Users, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  ADMIN_SESSION_STORAGE_KEY,
  createResident,
  getAlertMessages,
  getPendingNotices,
  getResidents,
  loginAdmin,
  reviewNeighborhoodNotice,
  saveAlertMessages,
  setResidentAlertBalance,
  type AlertBalance,
  type AlertMessageCategory,
  type AlertMessages,
  type AdminSession,
  type NeighborhoodNoticeRecord,
  type ResidentAccount,
} from "@/services/residentApi";

export const Route = createFileRoute("/admin")({
  component: AdminPage,
});

function AdminPage() {
  const [session, setSession] = useState<AdminSession | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [residents, setResidents] = useState<ResidentAccount[]>([]);
  const [pendingNotices, setPendingNotices] = useState<NeighborhoodNoticeRecord[]>([]);
  const [alertMessages, setAlertMessages] = useState<AlertMessages>({
    sos: "",
    acidente: "",
    saude: "",
    ajuda: "",
  });
  const [residentName, setResidentName] = useState("");
  const [residentPhone, setResidentPhone] = useState("");
  const [residentPassword, setResidentPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingResidents, setIsLoadingResidents] = useState(false);
  const [isLoadingNotices, setIsLoadingNotices] = useState(false);
  const [isLoadingAlertMessages, setIsLoadingAlertMessages] = useState(false);
  const [isSavingAlertMessages, setIsSavingAlertMessages] = useState(false);
  const [alertMessagesError, setAlertMessagesError] = useState<string | null>(null);
  const [reviewingNoticeId, setReviewingNoticeId] = useState<string | null>(null);
  const [savingBalanceResidentId, setSavingBalanceResidentId] = useState<number | null>(null);

  useEffect(() => {
    try {
      const savedSession = window.sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
      if (savedSession) {
        const parsed: unknown = JSON.parse(savedSession);
        if (isAdminSession(parsed)) {
          setSession(parsed);
        } else {
          window.sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
        }
      }
    } catch (error) {
      console.error("Não foi possível restaurar a sessão administrativa.", error);
    } finally {
      setSessionLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!session) {
      return;
    }

    let isCurrent = true;
    setIsLoadingResidents(true);
    setIsLoadingNotices(true);
    setErrorMessage(null);
    Promise.all([getResidents(session.token), getPendingNotices(session.token)])
      .then(([loadedResidents, loadedNotices]) => {
        if (isCurrent) {
          setResidents(loadedResidents);
          setPendingNotices(loadedNotices);
        }
      })
      .catch((error: unknown) => {
        console.error("Não foi possível carregar os dados de administração.", error);
        if (isCurrent) {
          setErrorMessage(
            error instanceof Error ? error.message : "Não foi possível carregar os dados.",
          );
        }
      })
      .finally(() => {
        if (isCurrent) {
          setIsLoadingResidents(false);
          setIsLoadingNotices(false);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [session]);

  useEffect(() => {
    if (!session) {
      return;
    }

    let isCurrent = true;
    setIsLoadingAlertMessages(true);
    setAlertMessagesError(null);
    getAlertMessages(session.token)
      .then((messages) => {
        if (isCurrent) setAlertMessages(messages);
      })
      .catch((error: unknown) => {
        console.error("Não foi possível carregar as mensagens de alerta.", error);
        if (isCurrent) {
          setAlertMessagesError(
            error instanceof Error ? error.message : "Não foi possível carregar as mensagens.",
          );
        }
      })
      .finally(() => {
        if (isCurrent) setIsLoadingAlertMessages(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [session]);

  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const adminSession = await loginAdmin(username, password);
      window.sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify(adminSession));
      setSession(adminSession);
      setPassword("");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Não foi possível iniciar sessão.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function submitResident(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) {
      return;
    }

    setIsSubmitting(true);
    setMessage(null);
    setErrorMessage(null);
    try {
      const createdResident = await createResident(session.token, {
        name: residentName,
        phone: residentPhone,
        password: residentPassword,
      });
      setResidentName("");
      setResidentPhone("");
      setResidentPassword("");
      setMessage(`Conta criada para ${createdResident.name}.`);
      setIsLoadingResidents(true);
      try {
        setResidents(await getResidents(session.token));
      } catch (error) {
        setErrorMessage(
          `A conta foi criada, mas a lista não foi atualizada: ${
            error instanceof Error ? error.message : "erro ao carregar moradores."
          }`,
        );
      } finally {
        setIsLoadingResidents(false);
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Não foi possível criar a conta.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function updateResidentBalance(residentId: number, channel: keyof AlertBalance, value: string) {
    const quantity = value === "" ? 0 : Number(value);
    if (!Number.isSafeInteger(quantity) || quantity < 0 || quantity > 1_000_000) {
      return;
    }
    setResidents((current) =>
      current.map((resident) =>
        resident.id === residentId
          ? { ...resident, balance: { ...resident.balance, [channel]: quantity } }
          : resident,
      ),
    );
  }

  async function saveResidentBalance(residentId: number) {
    if (!session) return;
    const resident = residents.find((candidate) => candidate.id === residentId);
    if (!resident) return;

    setSavingBalanceResidentId(residentId);
    setMessage(null);
    setErrorMessage(null);
    try {
      const balance = await setResidentAlertBalance(session.token, residentId, resident.balance);
      setResidents((current) =>
        current.map((candidate) =>
          candidate.id === residentId ? { ...candidate, balance } : candidate,
        ),
      );
      setMessage(`Saldo de ${resident.name} atualizado.`);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Não foi possível guardar o saldo do morador.",
      );
    } finally {
      setSavingBalanceResidentId(null);
    }
  }

  async function reviewNotice(noticeId: string, status: "approved" | "rejected") {
    if (!session) {
      return;
    }

    setReviewingNoticeId(noticeId);
    setMessage(null);
    setErrorMessage(null);
    try {
      await reviewNeighborhoodNotice(session.token, noticeId, status);
      setPendingNotices((current) => current.filter((notice) => notice.id !== noticeId));
      setMessage(status === "approved" ? "Aviso aprovado e publicado." : "Aviso rejeitado.");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Não foi possível rever o aviso.");
    } finally {
      setReviewingNoticeId(null);
    }
  }

  async function submitAlertMessages(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) {
      return;
    }

    setIsSavingAlertMessages(true);
    setMessage(null);
    setAlertMessagesError(null);
    try {
      await saveAlertMessages(session.token, alertMessages);
      setMessage("Mensagens dos alertas atualizadas.");
    } catch (error) {
      setAlertMessagesError(
        error instanceof Error ? error.message : "Não foi possível guardar as mensagens.",
      );
    } finally {
      setIsSavingAlertMessages(false);
    }
  }

  function signOut() {
    try {
      window.sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
    } catch (error) {
      console.error("Não foi possível remover a sessão administrativa.", error);
    }
    setSession(null);
    setResidents([]);
    setPendingNotices([]);
    setMessage(null);
    setErrorMessage(null);
  }

  if (!sessionLoaded) {
    return <main className="min-h-svh bg-slate-50" aria-busy="true" />;
  }

  return (
    <main className="min-h-svh bg-slate-50 px-4 py-8 text-slate-900 sm:px-6">
      <div className="mx-auto w-full max-w-3xl">
        <header className="mb-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-blue-700 text-white shadow-sm">
              <ShieldCheck className="size-6" aria-hidden="true" />
            </span>
            <div>
              <p className="font-heading text-lg font-bold">Bairro Seguro</p>
              <p className="text-xs text-slate-500">Painel de administração</p>
            </div>
          </div>
          {session && (
            <Button type="button" variant="outline" onClick={signOut}>
              <LogOut className="size-4" aria-hidden="true" />
              Sair
            </Button>
          )}
        </header>

        {!session ? (
          <section className="mx-auto max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="mb-5 flex size-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
              <LockKeyhole className="size-5" aria-hidden="true" />
            </div>
            <h1 className="font-heading text-2xl font-bold">Acesso de administração</h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              As contas de administrador são criadas apenas pelo comando seguro no servidor.
            </p>
            <form onSubmit={submitLogin} className="mt-6 space-y-4">
              <label className="block text-sm font-semibold" htmlFor="admin-username">
                Utilizador
                <input
                  id="admin-username"
                  autoComplete="username"
                  required
                  minLength={3}
                  maxLength={40}
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 font-normal outline-none focus-visible:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-200"
                />
              </label>
              <label className="block text-sm font-semibold" htmlFor="admin-password">
                Palavra-passe
                <input
                  id="admin-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 font-normal outline-none focus-visible:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-200"
                />
              </label>
              {errorMessage && (
                <p role="alert" className="text-sm text-red-700">
                  {errorMessage}
                </p>
              )}
              <Button type="submit" className="h-11 w-full rounded-xl" disabled={isSubmitting}>
                {isSubmitting ? "A verificar..." : "Entrar"}
              </Button>
            </form>
          </section>
        ) : (
          <>
            <section className="mb-5 rounded-3xl bg-gradient-to-br from-blue-700 to-indigo-700 p-6 text-white shadow-lg">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-100">
                Sessão administrativa
              </p>
              <h1 className="mt-1 font-heading text-2xl font-bold">{session.admin.name}</h1>
              <p className="mt-1 text-sm text-blue-100">@{session.admin.username}</p>
            </section>

            <div className="grid gap-5 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
              <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center gap-2">
                  <UserPlus className="size-5 text-blue-700" aria-hidden="true" />
                  <h2 className="font-heading text-lg font-bold">Criar conta de morador</h2>
                </div>
                <form onSubmit={submitResident} className="space-y-3">
                  <label className="block text-sm font-semibold" htmlFor="resident-name">
                    Nome
                    <input
                      id="resident-name"
                      required
                      maxLength={80}
                      value={residentName}
                      onChange={(event) => setResidentName(event.target.value)}
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 font-normal outline-none focus-visible:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-200"
                    />
                  </label>
                  <label className="block text-sm font-semibold" htmlFor="resident-phone">
                    Telefone
                    <input
                      id="resident-phone"
                      type="tel"
                      autoComplete="tel"
                      required
                      maxLength={30}
                      placeholder="+244 923 456 789"
                      value={residentPhone}
                      onChange={(event) => setResidentPhone(event.target.value)}
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 font-normal outline-none focus-visible:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-200"
                    />
                  </label>
                  <label className="block text-sm font-semibold" htmlFor="resident-password">
                    Palavra-passe inicial
                    <input
                      id="resident-password"
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={12}
                      maxLength={128}
                      value={residentPassword}
                      onChange={(event) => setResidentPassword(event.target.value)}
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 font-normal outline-none focus-visible:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-200"
                    />
                  </label>
                  <Button type="submit" className="h-11 w-full rounded-xl" disabled={isSubmitting}>
                    {isSubmitting ? "A criar..." : "Criar conta"}
                  </Button>
                </form>
              </section>

              <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Users className="size-5 text-blue-700" aria-hidden="true" />
                    <div>
                      <h2 className="font-heading text-lg font-bold">Moradores e saldos</h2>
                      <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500">
                        Defina as unidades disponíveis por canal. Cada envio aceite desconta uma
                        unidade.
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800">
                    {residents.length}
                  </span>
                </div>
                {isLoadingResidents ? (
                  <p role="status" className="text-sm text-slate-500">
                    A carregar moradores...
                  </p>
                ) : residents.length ? (
                  <ul className="divide-y divide-slate-100">
                    {residents.map((resident) => (
                      <li key={resident.id} className="py-4 first:pt-0 last:pb-0">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-semibold">{resident.name}</p>
                            <p className="mt-0.5 text-sm text-slate-500">{resident.phone}</p>
                          </div>
                          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-500">
                            ID {resident.id}
                          </span>
                        </div>
                        <div className="mt-3 grid grid-cols-3 gap-2">
                          {(
                            [
                              ["sms", "SMS"],
                              ["whatsapp", "WhatsApp"],
                              ["calls", "Chamadas"],
                            ] as const
                          ).map(([channel, label]) => (
                            <label
                              key={channel}
                              className="min-w-0 text-[10px] font-bold uppercase tracking-wide text-slate-500"
                              htmlFor={`balance-${resident.id}-${channel}`}
                            >
                              {label}
                              <input
                                id={`balance-${resident.id}-${channel}`}
                                type="number"
                                min={0}
                                max={1_000_000}
                                step={1}
                                inputMode="numeric"
                                value={resident.balance[channel]}
                                onChange={(event) =>
                                  updateResidentBalance(
                                    resident.id,
                                    channel,
                                    event.currentTarget.value,
                                  )
                                }
                                className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 text-sm font-semibold normal-case tracking-normal text-slate-900 outline-none focus-visible:border-blue-500 focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-blue-100"
                              />
                            </label>
                          ))}
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          className="mt-2 h-9 w-full rounded-lg text-xs"
                          disabled={savingBalanceResidentId === resident.id}
                          onClick={() => void saveResidentBalance(resident.id)}
                        >
                          <Save className="size-3.5" aria-hidden="true" />
                          {savingBalanceResidentId === resident.id
                            ? "A guardar saldo..."
                            : "Guardar saldo"}
                        </Button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-slate-500">Ainda não existem contas de moradores.</p>
                )}
              </section>
            </div>

            <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center gap-2">
                <ShieldCheck className="size-5 text-blue-700" aria-hidden="true" />
                <div>
                  <h2 className="font-heading text-lg font-bold">Mensagens dos alertas</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Personalize o texto enviado por SMS e dito nas chamadas de cada tipo de alerta.
                    O nome, telefone e localização são acrescentados automaticamente.
                  </p>
                </div>
              </div>
              {isLoadingAlertMessages ? (
                <p role="status" className="text-sm text-slate-500">
                  A carregar mensagens...
                </p>
              ) : (
                <form onSubmit={submitAlertMessages} className="space-y-4">
                  {alertMessageFields.map(({ category, label }) => (
                    <label
                      key={category}
                      className="block text-sm font-semibold"
                      htmlFor={`alert-message-${category}`}
                    >
                      {label}
                      <textarea
                        id={`alert-message-${category}`}
                        required
                        minLength={1}
                        maxLength={500}
                        rows={3}
                        value={alertMessages[category]}
                        onChange={(event) =>
                          setAlertMessages((current) => ({
                            ...current,
                            [category]: event.target.value,
                          }))
                        }
                        className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 p-3 font-normal outline-none focus-visible:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-200"
                      />
                    </label>
                  ))}
                  {alertMessagesError && (
                    <p role="alert" className="text-sm text-red-700">
                      {alertMessagesError}
                    </p>
                  )}
                  <Button
                    type="submit"
                    className="rounded-xl"
                    disabled={isSavingAlertMessages || isLoadingAlertMessages}
                  >
                    <Save className="size-4" aria-hidden="true" />
                    {isSavingAlertMessages ? "A guardar..." : "Guardar mensagens"}
                  </Button>
                </form>
              )}
            </section>

            <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-heading text-lg font-bold">Avisos para aprovação</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Os avisos aprovados ficam visíveis aos moradores.
                  </p>
                </div>
                <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
                  {pendingNotices.length} pendentes
                </span>
              </div>
              {isLoadingNotices ? (
                <p role="status" className="text-sm text-slate-500">
                  A carregar avisos...
                </p>
              ) : pendingNotices.length ? (
                <ul className="space-y-3">
                  {pendingNotices.map((notice) => (
                    <li
                      key={notice.id}
                      className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase text-blue-800">
                          {noticeCategoryLabels[notice.category] || notice.category}
                        </span>
                        <time className="text-xs text-slate-500" dateTime={notice.createdAt}>
                          {new Intl.DateTimeFormat("pt-PT", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          }).format(new Date(notice.createdAt))}
                        </time>
                      </div>
                      <h3 className="mt-2 font-semibold">{notice.title}</h3>
                      <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                        {notice.description}
                      </p>
                      {notice.location && (
                        <p className="mt-2 text-sm text-slate-600">Local: {notice.location}</p>
                      )}
                      <p className="mt-2 text-xs text-slate-500">Enviado por {notice.author}</p>
                      <div className="mt-4 flex gap-2">
                        <Button
                          type="button"
                          className="flex-1 rounded-xl"
                          disabled={reviewingNoticeId !== null}
                          onClick={() => reviewNotice(notice.id, "approved")}
                        >
                          <Check className="size-4" aria-hidden="true" />
                          {reviewingNoticeId === notice.id ? "A guardar..." : "Aprovar"}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          className="flex-1 rounded-xl border-red-200 text-red-700 hover:bg-red-50"
                          disabled={reviewingNoticeId !== null}
                          onClick={() => reviewNotice(notice.id, "rejected")}
                        >
                          <X className="size-4" aria-hidden="true" />
                          Rejeitar
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                  Não há avisos pendentes de revisão.
                </p>
              )}
            </section>

            {message && (
              <p role="status" className="mt-4 rounded-xl bg-green-50 p-3 text-sm text-green-800">
                {message}
              </p>
            )}
            {errorMessage && (
              <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">
                {errorMessage}
              </p>
            )}
          </>
        )}

        <p className="mt-6 text-center text-sm text-slate-500">
          <Link to="/" className="font-semibold text-blue-700 hover:underline">
            Voltar ao acesso dos moradores
          </Link>
        </p>
      </div>
    </main>
  );
}

const noticeCategoryLabels: Record<string, string> = {
  agua_energia: "Água ou energia",
  cortes_estrada: "Cortes de estrada",
  objetos_perdidos: "Objectos perdidos",
  pessoas_desaparecidas: "Pessoas desaparecidas",
  situacoes_suspeitas: "Situações suspeitas",
  comunicados: "Comunicados da administração",
};

const alertMessageFields: Array<{ category: AlertMessageCategory; label: string }> = [
  { category: "sos", label: "SOS" },
  { category: "acidente", label: "Acidente" },
  { category: "saude", label: "Saúde" },
  { category: "ajuda", label: "Ajuda" },
];

function isAdminSession(value: unknown): value is AdminSession {
  if (!value || typeof value !== "object") {
    return false;
  }
  const candidate = value as Partial<AdminSession>;
  return (
    typeof candidate.token === "string" &&
    typeof candidate.admin?.id === "number" &&
    typeof candidate.admin.name === "string" &&
    typeof candidate.admin.username === "string"
  );
}

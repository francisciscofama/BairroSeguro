import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Clock3,
  Copy,
  MapPin,
  Radio,
  Route,
  ShieldAlert,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  alertAccompanimentDanger,
  completeAccompaniment,
  getEmergencyContacts,
  startAccompaniment,
  updateAccompanimentLocation,
  type ActiveAccompaniment,
} from "@/services/residentApi";
import type {
  EmergencyContactGroup,
  EmergencyContacts,
  TrustedContact,
} from "@/components/resident/types";

type JourneyCompanionProps = {
  token: string;
  residentName: string;
  trip: ActiveAccompaniment | null;
  onStarted: (trip: ActiveAccompaniment) => void;
  onEnded: (message: string, allNotified: boolean, someNotified: boolean) => void;
  onBack: () => void;
};

type ContactOption = TrustedContact & { group: EmergencyContactGroup };

const groups: EmergencyContactGroup[] = ["SOS", "Acidente", "Saúde", "Ajuda"];

function localDateTimeValue(date: Date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 16);
}

function getCurrentLocation(): Promise<{ latitude: number; longitude: number }> {
  if (!navigator.geolocation) {
    return Promise.reject(new Error("Este dispositivo não disponibiliza localização GPS."));
  }
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude }),
      () => reject(new Error("Permita o acesso à localização para iniciar o acompanhamento.")),
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 15_000 },
    );
  });
}

export default function JourneyCompanion({
  token,
  residentName,
  trip,
  onStarted,
  onEnded,
  onBack,
}: JourneyCompanionProps) {
  const [contacts, setContacts] = useState<ContactOption[]>([]);
  const [contactsLoading, setContactsLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [destination, setDestination] = useState("");
  const [expiresAt, setExpiresAt] = useState(() =>
    localDateTimeValue(new Date(Date.now() + 60 * 60_000)),
  );
  const [loading, setLoading] = useState(false);
  const [ending, setEnding] = useState(false);
  const [dangerLoading, setDangerLoading] = useState(false);
  const [error, setError] = useState("");
  const [dangerStatus, setDangerStatus] = useState("");
  const [locationStatus, setLocationStatus] = useState("A obter localização...");
  const [lastLocationAt, setLastLocationAt] = useState<string | null>(null);
  const [deadlinePassed, setDeadlinePassed] = useState(false);
  const [copied, setCopied] = useState(false);
  const lastSentAt = useRef(0);

  useEffect(() => {
    let active = true;
    getEmergencyContacts(token)
      .then((allContacts: EmergencyContacts) => {
        if (!active) return;
        setContacts(
          groups.flatMap((group) => allContacts[group].map((contact) => ({ ...contact, group }))),
        );
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Não foi possível carregar os contactos.",
          );
        }
      })
      .finally(() => {
        if (active) setContactsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    if (!trip || deadlinePassed) return;
    if (!navigator.geolocation) {
      setLocationStatus("Este dispositivo não disponibiliza localização GPS.");
      return;
    }

    lastSentAt.current = Date.now();
    const watchId = navigator.geolocation.watchPosition(
      ({ coords }) => {
        const now = Date.now();
        if (now - lastSentAt.current < 10_000) return;
        lastSentAt.current = now;
        void updateAccompanimentLocation(token, trip.id, {
          latitude: coords.latitude,
          longitude: coords.longitude,
        })
          .then(() => {
            const updatedAt = new Date().toISOString();
            setLastLocationAt(updatedAt);
            setLocationStatus("A partilhar a localização em tempo real.");
            setError("");
          })
          .catch((locationError: unknown) => {
            setLocationStatus("Não foi possível atualizar a localização.");
            setError(
              locationError instanceof Error
                ? locationError.message
                : "Falha na atualização da localização.",
            );
          });
      },
      () => setLocationStatus("Sem acesso ao GPS. Verifique a permissão de localização."),
      { enableHighAccuracy: true, maximumAge: 5_000, timeout: 20_000 },
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [token, trip, deadlinePassed]);

  useEffect(() => {
    if (!trip) return;
    const delay = new Date(trip.expiresAt).getTime() - Date.now();
    if (delay <= 0) {
      setDeadlinePassed(true);
      setLocationStatus("Prazo terminado; a localização deixou de ser atualizada.");
      return;
    }
    const timeoutId = window.setTimeout(() => {
      setDeadlinePassed(true);
      setLocationStatus("Prazo terminado; a localização deixou de ser atualizada.");
    }, delay);
    return () => window.clearTimeout(timeoutId);
  }, [trip]);

  async function beginJourney(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (selectedIds.length === 0) {
      setError("Escolha pelo menos um contacto para acompanhar o percurso.");
      return;
    }
    const deadline = new Date(expiresAt);
    if (!Number.isFinite(deadline.getTime()) || deadline.getTime() <= Date.now()) {
      setError("Escolha uma hora futura para confirmar a chegada.");
      return;
    }

    setLoading(true);
    try {
      const location = await getCurrentLocation();
      const activeTrip = await startAccompaniment(token, {
        destination: destination.trim(),
        contactIds: selectedIds.map(Number),
        expiresAt: deadline.toISOString(),
        ...location,
      });
      onStarted(activeTrip);
    } catch (startError) {
      setError(startError instanceof Error ? startError.message : "Não foi possível iniciar.");
    } finally {
      setLoading(false);
    }
  }

  async function finishJourney() {
    if (!trip) return;
    setEnding(true);
    setError("");
    try {
      const results = await completeAccompaniment(token, trip.id);
      const message = results.alreadyCompleted
        ? "O percurso já estava terminado. A localização deixou de ser partilhada."
        : `Chegada confirmada. ${results.smsAccepted}/${results.totalContacts} SMS e ` +
          `${results.whatsappAccepted}/${results.totalContacts} WhatsApp aceites.` +
          [
            results.smsError ? ` SMS: ${results.smsError}` : "",
            results.whatsappError ? ` WhatsApp: ${results.whatsappError}` : "",
          ].join("");
      onEnded(
        message,
        results.alreadyCompleted ||
          (results.smsAccepted === results.totalContacts &&
            results.whatsappAccepted === results.totalContacts),
        results.alreadyCompleted || results.smsAccepted > 0 || results.whatsappAccepted > 0,
      );
    } catch (finishError) {
      setError(finishError instanceof Error ? finishError.message : "Não foi possível terminar.");
    } finally {
      setEnding(false);
    }
  }

  async function reportDanger() {
    if (!trip) return;
    setDangerLoading(true);
    setError("");
    try {
      const results = await alertAccompanimentDanger(token, trip.id);
      setDangerStatus(
        `Pedidos aceites: ${results.smsAccepted} SMS, ${results.callsAccepted} chamadas e ` +
          `${results.whatsappAccepted} WhatsApp.` +
          [
            results.smsError ? ` SMS: ${results.smsError}` : "",
            results.callsError ? ` Chamadas: ${results.callsError}` : "",
            results.whatsappError ? ` WhatsApp: ${results.whatsappError}` : "",
          ].join(""),
      );
    } catch (dangerError) {
      setError(dangerError instanceof Error ? dangerError.message : "Não foi possível alertar.");
    } finally {
      setDangerLoading(false);
    }
  }

  async function copyShareLink() {
    if (!trip) return;
    try {
      await navigator.clipboard.writeText(trip.shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2_000);
    } catch (copyError) {
      setError(copyError instanceof Error ? copyError.message : "Não foi possível copiar o link.");
    }
  }

  if (trip) {
    return (
      <section className="screen-arrive space-y-4 pb-8" aria-labelledby="journey-active-title">
        <div className="overflow-hidden rounded-[1.7rem] bg-gradient-to-br from-[#102b4d] via-[#15486e] to-[#146b72] p-5 text-white shadow-[0_20px_44px_rgba(16,43,77,0.2)]">
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-cyan-50">
              <span className="relative flex size-2">
                {!deadlinePassed && (
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-300 opacity-60" />
                )}
                <span
                  className={`relative inline-flex size-2 rounded-full ${
                    deadlinePassed ? "bg-amber-300" : "bg-emerald-300"
                  }`}
                />
              </span>
              {deadlinePassed ? "Prazo ultrapassado" : "Acompanhamento ativo"}
            </span>
            <span className="flex size-10 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15">
              <Route className="size-5 text-cyan-100" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-5 text-xs font-medium text-blue-100">O seu destino</p>
          <h1
            id="journey-active-title"
            className="mt-1 break-words font-heading text-2xl font-bold"
          >
            {trip.destination}
          </h1>
          <div className="mt-4 flex items-center gap-2 text-sm text-blue-50">
            <Clock3 className="size-4 text-cyan-200" aria-hidden="true" />
            <span>
              Confirmar chegada até às{" "}
              <strong>
                {new Date(trip.expiresAt).toLocaleTimeString("pt-PT", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </strong>
            </span>
          </div>
        </div>

        <div className="rounded-[1.4rem] border border-slate-200/80 bg-white p-4 shadow-[0_8px_24px_rgba(15,23,42,0.045)]">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Radio className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-bold text-slate-900">{locationStatus}</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                {lastLocationAt
                  ? `Última atualização GPS às ${new Date(lastLocationAt).toLocaleTimeString("pt-PT")}`
                  : "A sua localização será enviada aos contactos selecionados."}
              </p>
            </div>
            {!deadlinePassed && (
              <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-800">
                GPS ativo
              </span>
            )}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                SMS aceite
              </p>
              <p className="mt-1 text-sm font-bold text-slate-800">
                {trip.smsAccepted}/{trip.totalContacts} contactos
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                WhatsApp aceite
              </p>
              <p className="mt-1 text-sm font-bold text-slate-800">
                {trip.whatsappAccepted}/{trip.totalContacts} contactos
              </p>
            </div>
          </div>
          {(trip.smsError || trip.whatsappError) && (
            <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
              {[trip.smsError, trip.whatsappError].filter(Boolean).join(" ")}
            </p>
          )}
          {deadlinePassed && (
            <p role="alert" className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              O prazo passou. Os contactos serão alertados automaticamente. Se já chegou, confirme
              abaixo para encerrar o acompanhamento.
            </p>
          )}
        </div>

        <div className="rounded-[1.4rem] border border-blue-100 bg-gradient-to-br from-blue-50/80 to-white p-4">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-white text-blue-700 shadow-sm ring-1 ring-blue-100">
              <ShieldCheck className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900">Partilha privada</p>
              <p className="mt-0.5 text-xs text-slate-500">
                Apenas quem tem o link pode acompanhar
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            className="mt-3 h-11 w-full rounded-xl border-blue-200 bg-white font-semibold text-blue-800 hover:bg-blue-50"
            onClick={copyShareLink}
          >
            {copied ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}
            {copied ? "Link copiado" : "Copiar link de acompanhamento"}
          </Button>
        </div>

        {dangerStatus && (
          <p role="status" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-800">
            {dangerStatus}
          </p>
        )}
        {error && (
          <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            {error}
          </p>
        )}

        <Button
          type="button"
          className="h-14 w-full rounded-2xl bg-gradient-to-r from-[#c52b36] to-[#a91f32] text-base font-bold text-white shadow-[0_10px_24px_rgba(169,31,50,0.2)] hover:from-[#b52230] hover:to-[#941b2c]"
          disabled={dangerLoading || Boolean(dangerStatus)}
          onClick={reportDanger}
        >
          <ShieldAlert className="size-5" aria-hidden="true" />
          {dangerLoading ? "A alertar os contactos..." : "Estou em perigo"}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-12 w-full rounded-2xl border-emerald-200 bg-emerald-50/70 font-bold text-emerald-900 hover:bg-emerald-100"
          disabled={ending}
          onClick={finishJourney}
        >
          {ending ? "A terminar..." : "Cheguei em segurança"}
        </Button>
      </section>
    );
  }

  const maxDeadline = localDateTimeValue(new Date(Date.now() + 24 * 60 * 60_000));
  const minDeadline = localDateTimeValue(new Date(Date.now() + 60_000));

  return (
    <section className="screen-arrive space-y-4 pb-8" aria-labelledby="journey-title">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 rounded-full py-2 pr-3 text-sm font-semibold text-slate-600 transition hover:text-slate-900"
      >
        <span className="flex size-8 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-slate-200">
          <ArrowLeft className="size-4" aria-hidden="true" />
        </span>
        Voltar ao início
      </button>
      <div className="relative overflow-hidden rounded-[1.7rem] bg-gradient-to-br from-[#102b4d] via-[#15486e] to-[#146b72] p-5 text-white shadow-[0_20px_44px_rgba(16,43,77,0.18)]">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-12 size-40 rounded-full border-[22px] border-white/[0.06]"
        />
        <div className="relative flex items-center justify-between">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-cyan-50">
            <ShieldCheck className="size-3.5" aria-hidden="true" />A sua segurança em primeiro lugar
          </span>
          <span className="flex size-10 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15">
            <Route className="size-5 text-cyan-100" aria-hidden="true" />
          </span>
        </div>
        <h1
          id="journey-title"
          className="relative mt-5 font-heading text-[1.65rem] font-bold leading-tight"
        >
          Acompanhe-me até chegar
        </h1>
        <p className="relative mt-2 max-w-sm text-sm leading-relaxed text-blue-100">
          Viaje com mais tranquilidade. As pessoas que escolher receberão o seu percurso em tempo
          real.
        </p>
        <div className="relative mt-5 flex items-center gap-2 text-xs font-semibold text-cyan-50">
          <span className="flex size-6 items-center justify-center rounded-full bg-white/15 text-[10px]">
            1
          </span>
          <span>Defina o percurso</span>
          <span className="h-px flex-1 bg-white/20" />
          <span className="flex size-6 items-center justify-center rounded-full bg-white/15 text-[10px]">
            2
          </span>
          <span>Partilhe em segurança</span>
        </div>
      </div>

      <form onSubmit={beginJourney} className="space-y-4">
        <section className="space-y-4 rounded-[1.4rem] border border-slate-200/80 bg-white p-4 shadow-[0_8px_24px_rgba(15,23,42,0.045)]">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <MapPin className="size-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900">O seu percurso</p>
              <p className="text-xs text-slate-500">Para onde vai e até quando?</p>
            </div>
          </div>
          <label
            className="block text-xs font-bold uppercase tracking-wider text-slate-500"
            htmlFor="journey-destination"
          >
            Destino
            <span className="relative mt-1.5 block">
              <MapPin
                className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-blue-600"
                aria-hidden="true"
              />
              <input
                id="journey-destination"
                required
                maxLength={120}
                value={destination}
                onChange={(event) => setDestination(event.target.value)}
                placeholder="Ex.: casa, trabalho..."
                className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm font-medium normal-case tracking-normal text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus-visible:border-blue-400 focus-visible:bg-white focus-visible:ring-4 focus-visible:ring-blue-100"
              />
            </span>
          </label>
          <label
            className="block text-xs font-bold uppercase tracking-wider text-slate-500"
            htmlFor="journey-deadline"
          >
            Hora prevista de chegada
            <span className="relative mt-1.5 block">
              <Clock3
                className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-blue-600"
                aria-hidden="true"
              />
              <input
                id="journey-deadline"
                type="datetime-local"
                required
                min={minDeadline}
                max={maxDeadline}
                value={expiresAt}
                onChange={(event) => setExpiresAt(event.target.value)}
                className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm font-medium text-slate-900 outline-none transition focus-visible:border-blue-400 focus-visible:bg-white focus-visible:ring-4 focus-visible:ring-blue-100"
              />
            </span>
          </label>
        </section>

        <fieldset className="rounded-[1.4rem] border border-slate-200/80 bg-white p-4 shadow-[0_8px_24px_rgba(15,23,42,0.045)]">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
                <UserRound className="size-4" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-bold text-slate-900">Pessoas de confiança</span>
                <span className="block text-xs text-slate-500">Escolha até 5 acompanhantes</span>
              </span>
            </div>
            <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">
              {selectedIds.length}/5
            </span>
          </div>
          {contactsLoading ? (
            <div
              role="status"
              className="mt-4 flex items-center gap-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-600"
            >
              <span className="size-4 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
              A carregar os seus contactos...
            </div>
          ) : contacts.length === 0 ? (
            <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              Adicione contactos no seu perfil antes de iniciar um percurso.
            </p>
          ) : (
            <div className="mt-4 space-y-2">
              {contacts.map((contact) => {
                const checked = selectedIds.includes(contact.id);
                const disabled = !checked && selectedIds.length >= 5;
                return (
                  <label
                    key={`${contact.id}-${contact.group}`}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition ${
                      checked
                        ? "border-blue-300 bg-blue-50/70 shadow-[0_0_0_1px_rgba(59,130,246,0.08)]"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                    } ${disabled ? "cursor-not-allowed opacity-45" : ""}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={disabled}
                      onChange={() =>
                        setSelectedIds((current) =>
                          checked
                            ? current.filter((id) => id !== contact.id)
                            : [...current, contact.id],
                        )
                      }
                      className="size-4 rounded accent-blue-700"
                    />
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-sm font-bold text-blue-800 shadow-sm">
                      {contact.name.trim().charAt(0).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-slate-800">
                        {contact.name}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-slate-500">
                        {contact.phone}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-full bg-white/80 px-2 py-1 text-[10px] font-semibold text-slate-500">
                      {contact.group}
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </fieldset>

        <div className="flex gap-3 rounded-2xl border border-blue-100 bg-blue-50/70 p-4">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-blue-700" aria-hidden="true" />
          <div className="text-xs leading-relaxed text-blue-950">
            <p>
              O link privado será enviado por SMS e WhatsApp. Só as pessoas com o link poderão
              acompanhar <strong>{residentName}</strong>.
            </p>
            <p className="mt-1.5 text-blue-800">
              Pode terminar a partilha quando chegar. Prazo máximo: 24 horas.
            </p>
          </div>
        </div>

        {error && (
          <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
            {error}
          </p>
        )}

        <Button
          type="submit"
          className="h-13 w-full rounded-2xl bg-gradient-to-r from-[#163d72] to-[#17677a] text-sm font-bold text-white shadow-[0_12px_26px_rgba(22,61,114,0.2)] transition hover:-translate-y-0.5 hover:shadow-[0_16px_30px_rgba(22,61,114,0.24)]"
          disabled={loading || contactsLoading || contacts.length === 0}
        >
          {loading ? (
            <>
              <span className="size-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              A iniciar percurso...
            </>
          ) : (
            <>
              <MapPin className="size-4" aria-hidden="true" />
              Iniciar o meu percurso
              <ArrowRight className="ml-1 size-4" aria-hidden="true" />
            </>
          )}
        </Button>
        <p className="flex items-start justify-center gap-2 px-2 text-center text-[11px] leading-relaxed text-slate-500">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          Mantenha esta página aberta para continuar a atualizar a localização.
        </p>
      </form>
    </section>
  );
}

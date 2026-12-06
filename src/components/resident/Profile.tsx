import { useEffect, useState, type FormEvent } from "react";
import {
  CarFront,
  CircleAlert,
  HeartPulse,
  MapPin,
  MessageCircle,
  PhoneCall,
  Plus,
  Trash2,
  UserRound,
  WalletCards,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  addEmergencyContact,
  deleteEmergencyContact,
  getEmergencyContacts,
  getResidentAlertBalance,
  type AlertBalance,
} from "@/services/residentApi";
import PageHeading from "./PageHeading";
import NearestPoliceStation from "./NearestPoliceStation";
import type { EmergencyContactGroup, EmergencyContacts, TrustedContact } from "./types";

const CONTACT_STORAGE_KEY = "bairro-seguro:emergency-contacts";

const contactGroups: {
  name: EmergencyContactGroup;
  description: string;
  icon: typeof CircleAlert;
}[] = [
  { name: "SOS", description: "Emergência imediata", icon: CircleAlert },
  { name: "Acidente", description: "Acidentes e colisões", icon: CarFront },
  { name: "Saúde", description: "Assistência médica", icon: HeartPulse },
  { name: "Ajuda", description: "Outros pedidos de assistência", icon: MapPin },
];

const emptyContacts = (): EmergencyContacts => ({
  SOS: [],
  Acidente: [],
  Saúde: [],
  Ajuda: [],
});

function isTrustedContact(value: unknown): value is TrustedContact {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const contact = value as Partial<TrustedContact>;
  return (
    typeof contact.id === "string" &&
    typeof contact.name === "string" &&
    typeof contact.phone === "string"
  );
}

function isEmergencyContacts(value: unknown): value is EmergencyContacts {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const groups = value as Partial<EmergencyContacts>;
  return contactGroups.every(
    ({ name }) => Array.isArray(groups[name]) && groups[name].every(isTrustedContact),
  );
}

type ProfileProps = {
  token: string;
  residentName: string;
  residentPhone: string;
  onBack: () => void;
  onLogout: () => void;
};

export default function Profile({
  token,
  residentName,
  residentPhone,
  onBack,
  onLogout,
}: ProfileProps) {
  const [contactsByGroup, setContactsByGroup] = useState<EmergencyContacts>(emptyContacts);
  const [isLoadingContacts, setIsLoadingContacts] = useState(true);
  const [isSavingContact, setIsSavingContact] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [alertBalance, setAlertBalance] = useState<AlertBalance | null>(null);
  const [isLoadingBalance, setIsLoadingBalance] = useState(true);
  const [balanceError, setBalanceError] = useState<string | null>(null);
  const [contactName, setContactName] = useState<Record<EmergencyContactGroup, string>>({
    SOS: "",
    Acidente: "",
    Saúde: "",
    Ajuda: "",
  });
  const [contactPhone, setContactPhone] = useState<Record<EmergencyContactGroup, string>>({
    SOS: "",
    Acidente: "",
    Saúde: "",
    Ajuda: "",
  });

  useEffect(() => {
    let isCurrent = true;

    async function loadContacts() {
      setIsLoadingContacts(true);
      setContactError(null);
      try {
        const remoteContacts = await getEmergencyContacts(token);
        let legacyContacts: EmergencyContacts | null = null;
        try {
          const savedContacts = window.localStorage.getItem(CONTACT_STORAGE_KEY);
          if (savedContacts) {
            const parsed: unknown = JSON.parse(savedContacts);
            if (isEmergencyContacts(parsed)) {
              legacyContacts = parsed;
            } else {
              throw new Error("Os contactos locais têm um formato inválido.");
            }
          }
        } catch (error) {
          console.error("Não foi possível ler a lista de contactos local antiga.", error);
          if (isCurrent) {
            setContactError(
              "Não foi possível importar automaticamente alguns contactos guardados neste dispositivo.",
            );
          }
        }

        if (legacyContacts) {
          for (const { name } of contactGroups) {
            const knownPhones = new Set(
              remoteContacts[name].map((contact) => normalizarTelefoneLocal(contact.phone)),
            );
            for (const contact of legacyContacts[name]) {
              const normalizedPhone = normalizarTelefoneLocal(contact.phone);
              if (knownPhones.has(normalizedPhone)) {
                continue;
              }
              try {
                await addEmergencyContact(token, name, contact);
                knownPhones.add(normalizedPhone);
              } catch (error) {
                if (!(error instanceof Error) || !error.message.includes("já está nesta lista")) {
                  throw error;
                }
                knownPhones.add(normalizedPhone);
              }
            }
          }
          window.localStorage.removeItem(CONTACT_STORAGE_KEY);
        }

        const refreshedContacts = await getEmergencyContacts(token);
        if (isCurrent) {
          setContactsByGroup(refreshedContacts);
        }
      } catch (error) {
        console.error("Não foi possível carregar contactos de emergência.", error);
        if (isCurrent) {
          setContactError(
            error instanceof Error ? error.message : "Não foi possível carregar os contactos.",
          );
        }
      } finally {
        if (isCurrent) {
          setIsLoadingContacts(false);
        }
      }
    }

    void loadContacts();
    return () => {
      isCurrent = false;
    };
  }, [token]);

  useEffect(() => {
    let isCurrent = true;
    getResidentAlertBalance(token)
      .then((balance) => {
        if (isCurrent) setAlertBalance(balance);
      })
      .catch((error: unknown) => {
        console.error("Não foi possível carregar o saldo de alertas.", error);
        if (isCurrent) {
          setBalanceError(
            error instanceof Error ? error.message : "Não foi possível carregar o saldo.",
          );
        }
      })
      .finally(() => {
        if (isCurrent) setIsLoadingBalance(false);
      });
    return () => {
      isCurrent = false;
    };
  }, [token]);

  async function addContact(event: FormEvent<HTMLFormElement>, group: EmergencyContactGroup) {
    event.preventDefault();
    const name = contactName[group].trim();
    const phone = contactPhone[group].trim();
    if (!name || !phone) {
      return;
    }

    setIsSavingContact(true);
    setContactError(null);
    try {
      await addEmergencyContact(token, group, { name, phone });
      setContactsByGroup(await getEmergencyContacts(token));
      setContactName((current) => ({ ...current, [group]: "" }));
      setContactPhone((current) => ({ ...current, [group]: "" }));
    } catch (error) {
      setContactError(
        error instanceof Error ? error.message : "Não foi possível guardar o contacto.",
      );
    } finally {
      setIsSavingContact(false);
    }
  }

  async function removeContact(group: EmergencyContactGroup, contactId: string) {
    setContactError(null);
    try {
      await deleteEmergencyContact(token, contactId);
      setContactsByGroup((current) => ({
        ...current,
        [group]: current[group].filter((contact) => contact.id !== contactId),
      }));
    } catch (error) {
      setContactError(
        error instanceof Error ? error.message : "Não foi possível remover o contacto.",
      );
    }
  }

  return (
    <section className="resident-profile screen-arrive" aria-label="Perfil">
      <PageHeading
        title="O meu perfil"
        subtitle="Informações de contacto e pessoas de confiança"
        onBack={onBack}
      />
      <div className="relative mb-5 overflow-hidden rounded-3xl bg-gradient-to-br from-blue-700 via-blue-600 to-indigo-700 p-5 text-white shadow-[0_14px_32px_rgba(37,99,235,0.22)]">
        <div className="absolute -right-7 -top-10 size-36 rounded-full border-[18px] border-white/10" />
        <div className="relative flex items-center gap-4">
          <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25">
            <UserRound className="size-7" />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue-100">
              Perfil do morador
            </p>
            <h2 className="mt-1 font-heading text-lg font-bold">{residentName}</h2>
            <p className="mt-1 text-xs text-blue-100">Bairro Mundial · Luanda</p>
          </div>
        </div>
      </div>
      <div className="mb-6 divide-y divide-blue-100 overflow-hidden rounded-2xl border border-blue-100 bg-white px-4">
        <ProfileRow label="Telefone" value={residentPhone} />
        <ProfileRow label="Localização" value="Partilha apenas com autorização" />
      </div>

      <section className="mt-6" aria-labelledby="emergency-contacts-title">
        <h2
          id="emergency-contacts-title"
          className="font-heading text-lg font-bold tracking-tight text-slate-900"
        >
          Contactos por tipo de ajuda
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          Adicione pelo menos cinco contactos por emergência. As listas ficam guardadas na sua
          conta.
        </p>

        {isLoadingContacts && (
          <p role="status" className="mt-3 rounded-xl bg-blue-50 p-3 text-sm text-blue-800">
            A carregar os contactos da sua conta...
          </p>
        )}
        {contactError && (
          <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">
            {contactError}
          </p>
        )}

        <div className="mt-4 space-y-3">
          {contactGroups.map(({ name, description, icon: Icon }) => {
            const groupContacts = contactsByGroup[name];
            const inputId = name.toLowerCase().replaceAll(" ", "-");

            return (
              <details
                key={name}
                className="group rounded-2xl border border-blue-100 bg-white p-4 shadow-[0_4px_18px_rgba(30,64,175,0.045)] transition-colors open:border-blue-200"
              >
                <summary className="flex cursor-pointer list-none items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 ring-1 ring-blue-100">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold">{name}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {description}
                    </span>
                  </span>
                  <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700">
                    {groupContacts.length} contactos
                  </span>
                </summary>

                <div className="mt-4 border-t border-blue-100 pt-4">
                  <p className="mb-3 text-xs leading-relaxed text-slate-600">
                    {groupContacts.length < 5
                      ? `Adicione mais ${5 - groupContacts.length} contacto${5 - groupContacts.length === 1 ? "" : "s"} para atingir o mínimo recomendado de cinco.`
                      : "Mínimo recomendado atingido. Pode continuar a adicionar contactos."}
                  </p>

                  <form onSubmit={(event) => addContact(event, name)} className="space-y-3">
                    <label
                      className="block text-sm font-semibold"
                      htmlFor={`${inputId}-contact-name`}
                    >
                      Nome
                      <input
                        id={`${inputId}-contact-name`}
                        required
                        maxLength={80}
                        value={contactName[name]}
                        onChange={(event) =>
                          setContactName((current) => ({ ...current, [name]: event.target.value }))
                        }
                        placeholder="Nome do contacto"
                        className="mt-1.5 h-11 w-full rounded-xl border border-blue-100 bg-slate-50/70 px-3 text-sm font-normal outline-none transition focus-visible:border-blue-400 focus-visible:ring-2 focus-visible:ring-blue-200"
                      />
                    </label>
                    <label
                      className="block text-sm font-semibold"
                      htmlFor={`${inputId}-contact-phone`}
                    >
                      Telefone
                      <input
                        id={`${inputId}-contact-phone`}
                        required
                        type="tel"
                        autoComplete="tel"
                        maxLength={30}
                        value={contactPhone[name]}
                        onChange={(event) =>
                          setContactPhone((current) => ({
                            ...current,
                            [name]: event.target.value,
                          }))
                        }
                        placeholder="Número de telemóvel"
                        className="mt-1.5 h-11 w-full rounded-xl border border-blue-100 bg-slate-50/70 px-3 text-sm font-normal outline-none transition focus-visible:border-blue-400 focus-visible:ring-2 focus-visible:ring-blue-200"
                      />
                    </label>
                    <Button type="submit" className="w-full rounded-xl" disabled={isSavingContact}>
                      <Plus className="size-4" aria-hidden="true" />
                      {isSavingContact ? "A guardar..." : `Adicionar contacto a ${name}`}
                    </Button>
                  </form>

                  {groupContacts.length > 0 ? (
                    <ul className="mt-4 divide-y divide-blue-100 border-y border-blue-100">
                      {groupContacts.map((contact) => (
                        <li
                          key={contact.id}
                          className="flex items-center justify-between gap-3 py-3"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold">
                              {contact.name}
                            </span>
                            <span className="mt-0.5 block text-sm text-slate-500">
                              {contact.phone}
                            </span>
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Remover ${contact.name} da lista ${name}`}
                            onClick={() => removeContact(name, contact.id)}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-4 text-sm text-slate-500">
                      Ainda não adicionou contactos para {name}.
                    </p>
                  )}
                </div>
              </details>
            );
          })}
        </div>
        <p className="mt-3 rounded-xl border border-blue-100 bg-blue-50/70 p-3 text-xs leading-relaxed text-blue-900">
          Ao acionar uma emergência, os cinco primeiros contactos dessa lista recebem SMS, chamada
          automática e WhatsApp. Também pode escolher contactos para acompanhar um percurso.
        </p>
      </section>

      <section
        className="mt-6 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-[0_8px_24px_rgba(15,23,42,0.045)]"
        aria-labelledby="alert-balance-title"
      >
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
            <WalletCards className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="alert-balance-title"
              className="font-heading text-base font-bold text-slate-900"
            >
              Saldo de alertas
            </h2>
            <p className="text-xs text-slate-500">Envios disponíveis na sua conta</p>
          </div>
        </div>

        {isLoadingBalance ? (
          <p role="status" className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-500">
            A consultar o saldo...
          </p>
        ) : balanceError ? (
          <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">
            {balanceError}
          </p>
        ) : alertBalance ? (
          <>
            <div className="mt-4 grid grid-cols-3 gap-2">
              <BalanceCard
                label="SMS"
                value={alertBalance.sms}
                icon={MessageCircle}
                accent="bg-blue-50 text-blue-700"
              />
              <BalanceCard
                label="WhatsApp"
                value={alertBalance.whatsapp}
                icon={MessageCircle}
                accent="bg-emerald-50 text-emerald-700"
              />
              <BalanceCard
                label="Chamadas"
                value={alertBalance.calls}
                icon={PhoneCall}
                accent="bg-violet-50 text-violet-700"
              />
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              O saldo é atualizado quando o fornecedor aceita um envio. O administrador pode ajustar
              as quantidades da sua conta.
            </p>
          </>
        ) : null}
      </section>

      <NearestPoliceStation />

      <div className="mt-5 rounded-2xl border border-blue-100 bg-blue-50/60 p-4 text-xs leading-relaxed text-blue-950">
        Os seus dados e contactos de emergência são guardados na conta e só podem ser consultados
        com uma sessão autenticada.
      </div>
      <Button
        variant="outline"
        className="mt-4 h-11 w-full rounded-xl border-blue-200 text-blue-700 hover:bg-blue-50"
        onClick={onLogout}
      >
        Terminar sessão
      </Button>
    </section>
  );
}

function normalizarTelefoneLocal(phone: string) {
  return phone.replace(/\D/g, "").replace(/^244/, "");
}

function ProfileRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 py-4">
      <span className="text-sm text-slate-500">{label}</span>
      <span className="max-w-56 text-right text-sm font-semibold text-slate-800">{value}</span>
    </div>
  );
}

function BalanceCard({
  label,
  value,
  icon: Icon,
  accent,
}: {
  label: string;
  value: number;
  icon: typeof MessageCircle;
  accent: string;
}) {
  return (
    <div className="min-w-0 rounded-2xl border border-slate-100 bg-slate-50/80 p-3">
      <span className={`flex size-8 items-center justify-center rounded-lg ${accent}`}>
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <p className="mt-3 truncate text-2xl font-extrabold tracking-tight text-slate-900">
        {value.toLocaleString("pt-PT")}
      </p>
      <p className="mt-0.5 truncate text-[10px] font-bold uppercase tracking-wider text-slate-500">
        {label}
      </p>
    </div>
  );
}

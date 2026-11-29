import { useEffect, useState, type FormEvent } from "react";
import { CarFront, CircleAlert, HeartPulse, MapPin, Plus, Trash2, UserRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import PageHeading from "./PageHeading";
import NearestPoliceStation from "./NearestPoliceStation";
import type {
  EmergencyContactGroup,
  EmergencyContacts,
  TrustedContact,
} from "./types";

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
  onBack: () => void;
};

export default function Profile({ onBack }: ProfileProps) {
  const [contactsByGroup, setContactsByGroup] = useState<EmergencyContacts>(emptyContacts);
  const [isStorageReady, setIsStorageReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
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
    try {
      const savedContacts = window.localStorage.getItem(CONTACT_STORAGE_KEY);
      if (savedContacts) {
        const parsed: unknown = JSON.parse(savedContacts);
        if (!isEmergencyContacts(parsed)) {
          throw new Error("Os contactos guardados têm um formato inválido.");
        }
        setContactsByGroup(parsed);
      }
    } catch (error) {
      console.error("Não foi possível carregar os contactos guardados.", error);
      setStorageError("Não foi possível carregar os contactos guardados neste navegador.");
    } finally {
      setIsStorageReady(true);
    }
  }, []);

  useEffect(() => {
    if (!isStorageReady) {
      return;
    }

    try {
      window.localStorage.setItem(CONTACT_STORAGE_KEY, JSON.stringify(contactsByGroup));
    } catch (error) {
      console.error("Não foi possível guardar os contactos.", error);
      setStorageError("Não foi possível guardar os contactos neste navegador.");
    }
  }, [contactsByGroup, isStorageReady]);

  function addContact(event: FormEvent<HTMLFormElement>, group: EmergencyContactGroup) {
    event.preventDefault();
    const name = contactName[group].trim();
    const phone = contactPhone[group].trim();
    if (!name || !phone) {
      return;
    }

    setContactsByGroup((current) => ({
      ...current,
      [group]: [...current[group], { id: crypto.randomUUID(), name, phone }],
    }));
    setContactName((current) => ({ ...current, [group]: "" }));
    setContactPhone((current) => ({ ...current, [group]: "" }));
    setStorageError(null);
  }

  function removeContact(group: EmergencyContactGroup, contactId: string) {
    setContactsByGroup((current) => ({
      ...current,
      [group]: current[group].filter((contact) => contact.id !== contactId),
    }));
    setStorageError(null);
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
            <h2 className="mt-1 font-heading text-lg font-bold">Francisco Afonso</h2>
            <p className="mt-1 text-xs text-blue-100">Bairro Mundial · Luanda</p>
          </div>
        </div>
      </div>
      <div className="mb-6 divide-y divide-blue-100 overflow-hidden rounded-2xl border border-blue-100 bg-white px-4">
        <ProfileRow label="Telefone" value="Não definido" />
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
          Adicione cinco ou mais contactos para cada botão. Cada lista é independente.
        </p>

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
                    <span className="mt-0.5 block text-xs text-muted-foreground">{description}</span>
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
                    <Button type="submit" className="w-full rounded-xl">
                      <Plus className="size-4" aria-hidden="true" />
                      Adicionar contacto a {name}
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
          Os contactos ficam guardados apenas neste dispositivo e ainda não são usados para enviar
          alertas por SMS.
        </p>
        {storageError && (
          <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-xs text-red-800">
            {storageError}
          </p>
        )}
      </section>

      <NearestPoliceStation />

      <div className="mt-5 rounded-2xl border border-blue-100 bg-blue-50/60 p-4 text-xs leading-relaxed text-blue-950">
        Os dados pessoais e de saúde exigem protecção e acesso restrito. Este perfil é apenas
        ilustrativo.
      </div>
      <Button variant="outline" className="mt-4 h-11 w-full rounded-xl border-blue-200 text-blue-700 hover:bg-blue-50" disabled>
        Editar perfil
      </Button>
    </section>
  );
}

function ProfileRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 py-4">
      <span className="text-sm text-slate-500">{label}</span>
      <span className="max-w-56 text-right text-sm font-semibold text-slate-800">{value}</span>
    </div>
  );
}

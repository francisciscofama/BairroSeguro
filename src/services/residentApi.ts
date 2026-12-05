import type {
  EmergencyContactGroup,
  EmergencyContacts,
  TrustedContact,
} from "@/components/resident/types";

const API_URL = import.meta.env["VITE_API_URL"] || "http://localhost:3000";
export const SESSION_STORAGE_KEY = "bairro-seguro:resident-session";
export const ADMIN_SESSION_STORAGE_KEY = "bairro-seguro:admin-session";

export type ResidentSession = {
  token: string;
  resident: {
    id: number;
    name: string;
    phone: string;
  };
};

export type AdminSession = {
  token: string;
  admin: {
    id: number;
    name: string;
    username: string;
  };
};

export type AlertMessageCategory = "sos" | "acidente" | "saude" | "ajuda";
export type AlertMessages = Record<AlertMessageCategory, string>;

export type ResidentAccount = {
  id: number;
  name: string;
  phone: string;
  createdAt?: string;
};

export type NeighborhoodNoticeRecord = {
  id: string;
  clientId?: string;
  category: string;
  title: string;
  description: string;
  location: string;
  whatsapp?: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  author?: string;
  reactions?: {
    util: number;
    interessado: number;
    confirmar: number;
  };
  myReaction?: "util" | "interessado" | "confirmar" | null;
  isOwner?: boolean;
};

export type EmergencyAlertResult = {
  totalContacts: number;
  smsAccepted: number;
  callsAccepted: number;
  smsError?: string;
  callsError?: string;
};

type ApiPayload = {
  mensagem?: string;
  token?: string;
  morador?: { id: number; nome: string; telefone: string };
  administrador?: { id: number; nome: string; utilizador: string };
  moradores?: Array<{
    id: number;
    nome: string;
    telefone: string;
    created_at: string;
  }>;
  aviso?: {
    id: string;
    clientId: string;
    category: string;
    title: string;
    description: string;
    location: string;
    whatsapp?: string;
    status: "pending" | "approved" | "rejected";
    createdAt: string;
    isOwner?: boolean;
  };
  avisos?: NeighborhoodNoticeRecord[];
  contactos?: Record<string, Array<{ id: string | number; name: string; phone: string }>>;
  totalContacts?: number;
  smsAccepted?: number;
  callsAccepted?: number;
  accepted?: number;
  error?: string;
  mensagens?: Partial<AlertMessages>;
};

const categoryByGroup: Record<EmergencyContactGroup, string> = {
  SOS: "sos",
  Acidente: "acidente",
  Saúde: "saude",
  Ajuda: "ajuda",
};

async function request<T extends ApiPayload>(
  path: string,
  token: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...init.headers,
    },
  });
  const payload = (await response.json().catch(() => null)) as T | null;
  if (!response.ok) {
    throw new Error(payload?.mensagem || "Não foi possível concluir o pedido.");
  }
  if (!payload) {
    throw new Error("O servidor devolveu uma resposta inválida.");
  }
  return payload;
}

export async function loginResident(telefone: string, password: string): Promise<ResidentSession> {
  const response = await fetch(`${API_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ telefone, password }),
  });
  const payload = (await response.json().catch(() => null)) as ApiPayload | null;
  if (!response.ok || !payload?.token || !payload.morador) {
    throw new Error(payload?.mensagem || "Não foi possível iniciar sessão.");
  }
  return {
    token: payload.token,
    resident: {
      id: payload.morador.id,
      name: payload.morador.nome,
      phone: payload.morador.telefone,
    },
  };
}

export async function loginAdmin(utilizador: string, password: string): Promise<AdminSession> {
  const response = await fetch(`${API_URL}/api/admin/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ utilizador, password }),
  });
  const payload = (await response.json().catch(() => null)) as ApiPayload | null;
  if (!response.ok || !payload?.token || !payload.administrador) {
    throw new Error(payload?.mensagem || "Não foi possível iniciar sessão de administrador.");
  }
  return {
    token: payload.token,
    admin: {
      id: payload.administrador.id,
      name: payload.administrador.nome,
      username: payload.administrador.utilizador,
    },
  };
}

export async function getResidents(token: string): Promise<ResidentAccount[]> {
  const payload = await request<ApiPayload>("/api/admin/residents", token);
  if (!Array.isArray(payload.moradores)) {
    throw new Error("A resposta do servidor não contém a lista de moradores.");
  }
  return payload.moradores.map((resident) => ({
    id: resident.id,
    name: resident.nome,
    phone: resident.telefone,
    createdAt: resident.created_at,
  }));
}

export async function createResident(
  token: string,
  resident: { name: string; phone: string; password: string },
): Promise<ResidentAccount> {
  const payload = await request<ApiPayload>("/api/admin/residents", token, {
    method: "POST",
    body: JSON.stringify({
      nome: resident.name,
      telefone: resident.phone,
      password: resident.password,
    }),
  });
  if (!payload.morador) {
    throw new Error("A resposta do servidor não contém a conta criada.");
  }
  return {
    id: payload.morador.id,
    name: payload.morador.nome,
    phone: payload.morador.telefone,
  };
}

export async function getNeighborhoodNotices(token: string): Promise<NeighborhoodNoticeRecord[]> {
  const payload = await request<ApiPayload>("/api/notices", token);
  if (!Array.isArray(payload.avisos)) {
    throw new Error("A resposta do servidor não contém a lista de avisos.");
  }
  return payload.avisos;
}

export async function createNeighborhoodNotice(
  token: string,
  notice: {
    clientId: string;
    category: string;
    title: string;
    description: string;
    location: string;
    whatsapp?: string;
  },
): Promise<NeighborhoodNoticeRecord> {
  const payload = await request<ApiPayload>("/api/notices", token, {
    method: "POST",
    body: JSON.stringify(notice),
  });
  if (!payload.aviso) {
    throw new Error("A resposta do servidor não contém o aviso guardado.");
  }
  return payload.aviso;
}

export async function updateNeighborhoodNotice(
  token: string,
  noticeId: string,
  notice: {
    category: string;
    title: string;
    description: string;
    location: string;
    whatsapp?: string;
  },
): Promise<NeighborhoodNoticeRecord> {
  const payload = await request<ApiPayload>(`/api/notices/${encodeURIComponent(noticeId)}`, token, {
    method: "PATCH",
    body: JSON.stringify(notice),
  });
  if (!payload.aviso) {
    throw new Error("A resposta do servidor não contém o aviso atualizado.");
  }
  return payload.aviso;
}

export async function deleteNeighborhoodNotice(token: string, noticeId: string): Promise<void> {
  await request(`/api/notices/${encodeURIComponent(noticeId)}`, token, {
    method: "DELETE",
  });
}

export async function reactToNeighborhoodNotice(
  token: string,
  noticeId: string,
  reaction: "util" | "interessado" | "confirmar",
): Promise<{
  reactions: { util: number; interessado: number; confirmar: number };
  myReaction: "util" | "interessado" | "confirmar" | null;
}> {
  type ReactionPayload = ApiPayload & {
    reactions?: { util: number; interessado: number; confirmar: number };
    myReaction?: "util" | "interessado" | "confirmar" | null;
  };
  const payload = await request<ReactionPayload>(
    `/api/notices/${encodeURIComponent(noticeId)}/reaction`,
    token,
    {
      method: "POST",
      body: JSON.stringify({ reaction }),
    },
  );
  if (!payload.reactions) {
    throw new Error("A resposta do servidor não contém as reações do aviso.");
  }
  return { reactions: payload.reactions, myReaction: payload.myReaction ?? null };
}

export async function getPendingNotices(token: string): Promise<NeighborhoodNoticeRecord[]> {
  const payload = await request<ApiPayload>("/api/admin/notices", token);
  if (!Array.isArray(payload.avisos)) {
    throw new Error("A resposta do servidor não contém os avisos pendentes.");
  }
  return payload.avisos;
}

export async function reviewNeighborhoodNotice(
  token: string,
  noticeId: string,
  status: "approved" | "rejected",
): Promise<void> {
  await request(`/api/admin/notices/${encodeURIComponent(noticeId)}/review`, token, {
    method: "PATCH",
    body: JSON.stringify({ estado: status }),
  });
}

export async function getAlertMessages(token: string): Promise<AlertMessages> {
  const payload = await request<ApiPayload>("/api/admin/alert-messages", token);
  const messages = payload.mensagens;
  if (
    !messages ||
    typeof messages.sos !== "string" ||
    typeof messages.acidente !== "string" ||
    typeof messages.saude !== "string" ||
    typeof messages.ajuda !== "string"
  ) {
    throw new Error("A resposta do servidor não contém todas as mensagens de alerta.");
  }
  return {
    sos: messages.sos,
    acidente: messages.acidente,
    saude: messages.saude,
    ajuda: messages.ajuda,
  };
}

export async function saveAlertMessages(token: string, messages: AlertMessages): Promise<void> {
  await request("/api/admin/alert-messages", token, {
    method: "PUT",
    body: JSON.stringify({ mensagens: messages }),
  });
}

export async function getEmergencyContacts(token: string): Promise<EmergencyContacts> {
  const payload = await request<ApiPayload>("/api/contactos/emergencia", token);
  const contacts = payload.contactos;
  if (!contacts) {
    throw new Error("A resposta do servidor não contém listas de contactos.");
  }

  const getGroup = (group: EmergencyContactGroup): TrustedContact[] =>
    (contacts[categoryByGroup[group]] || []).map((contact) => ({
      id: String(contact.id),
      name: contact.name,
      phone: contact.phone,
    }));

  return {
    SOS: getGroup("SOS"),
    Acidente: getGroup("Acidente"),
    Saúde: getGroup("Saúde"),
    Ajuda: getGroup("Ajuda"),
  };
}

export async function addEmergencyContact(
  token: string,
  group: EmergencyContactGroup,
  contact: Pick<TrustedContact, "name" | "phone">,
): Promise<void> {
  await request("/api/contactos/emergencia", token, {
    method: "POST",
    body: JSON.stringify({
      categoria: categoryByGroup[group],
      nome: contact.name,
      telefone: contact.phone,
    }),
  });
}

export async function deleteEmergencyContact(token: string, id: string): Promise<void> {
  await request(`/api/contactos/emergencia/${encodeURIComponent(id)}`, token, {
    method: "DELETE",
  });
}

export async function dispatchEmergencyAlert(
  token: string,
  group: EmergencyContactGroup,
  location?: { latitude: number; longitude: number },
): Promise<EmergencyAlertResult> {
  const body = JSON.stringify({ categoria: categoryByGroup[group], ...location });
  const dispatchChannel = async (path: string) => {
    const payload = await request<ApiPayload>(path, token, { method: "POST", body });
    if (typeof payload.totalContacts !== "number" || typeof payload.accepted !== "number") {
      throw new Error("O servidor devolveu um resultado de alerta inválido.");
    }
    return payload;
  };
  const [smsResult, callResult] = await Promise.allSettled([
    dispatchChannel("/api/alerts/sms"),
    dispatchChannel("/api/alerts/call"),
  ]);

  if (smsResult.status === "rejected" && callResult.status === "rejected") {
    const smsError =
      smsResult.reason instanceof Error ? smsResult.reason.message : "Falha no envio de SMS.";
    const callError =
      callResult.reason instanceof Error
        ? callResult.reason.message
        : "Falha ao iniciar as chamadas.";
    throw new Error(`SMS: ${smsError} Chamadas: ${callError}`);
  }

  const smsPayload = smsResult.status === "fulfilled" ? smsResult.value : null;
  const callPayload = callResult.status === "fulfilled" ? callResult.value : null;
  const totalContacts = smsPayload?.totalContacts ?? callPayload?.totalContacts ?? 0;
  const smsError =
    smsResult.status === "rejected"
      ? smsResult.reason instanceof Error
        ? smsResult.reason.message
        : "Falha no envio de SMS."
      : smsPayload?.error;
  const callsError =
    callResult.status === "rejected"
      ? callResult.reason instanceof Error
        ? callResult.reason.message
        : "Falha ao iniciar as chamadas."
      : callPayload?.error;

  return {
    totalContacts,
    smsAccepted: smsPayload?.accepted ?? 0,
    callsAccepted: callPayload?.accepted ?? 0,
    ...(smsError ? { smsError } : {}),
    ...(callsError ? { callsError } : {}),
  };
}

export type { EmergencyContactGroup };

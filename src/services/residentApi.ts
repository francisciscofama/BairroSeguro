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
  balance: AlertBalance;
};

export type AlertBalance = {
  sms: number;
  whatsapp: number;
  calls: number;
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
  whatsappAccepted: number;
  smsError?: string;
  callsError?: string;
  whatsappError?: string;
};

export type ActiveAccompaniment = {
  id: string;
  shareToken: string;
  shareUrl: string;
  destination: string;
  expiresAt: string;
  totalContacts: number;
  smsAccepted: number;
  whatsappAccepted: number;
  smsError?: string;
  whatsappError?: string;
};

export type AccompanimentShare = {
  residentName: string;
  destination: string;
  status: "active" | "overdue" | "completed";
  expiresAt: string;
  dangerAlerted: boolean;
  latitude?: number;
  longitude?: number;
  locationUpdatedAt?: string | null;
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
    saldo?: AlertBalance;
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
  whatsappAccepted?: number;
  accepted?: number;
  error?: string;
  smsError?: string;
  callsError?: string;
  whatsappError?: string;
  id?: string;
  shareToken?: string;
  shareUrl?: string;
  destination?: string;
  expiresAt?: string;
  alreadyCompleted?: boolean;
  residentName?: string;
  status?: AccompanimentShare["status"];
  dangerAlerted?: boolean;
  latitude?: number;
  longitude?: number;
  locationUpdatedAt?: string | null;
  mensagens?: Partial<AlertMessages>;
  saldo?: AlertBalance;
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
    balance: resident.saldo || { sms: 0, whatsapp: 0, calls: 0 },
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
    balance: { sms: 0, whatsapp: 0, calls: 0 },
  };
}

export async function getResidentAlertBalance(token: string): Promise<AlertBalance> {
  const payload = await request<ApiPayload>("/api/alerts/balance", token);
  if (
    !payload.saldo ||
    !Number.isSafeInteger(payload.saldo.sms) ||
    !Number.isSafeInteger(payload.saldo.whatsapp) ||
    !Number.isSafeInteger(payload.saldo.calls)
  ) {
    throw new Error("A resposta do servidor não contém um saldo válido.");
  }
  return payload.saldo;
}

export async function setResidentAlertBalance(
  token: string,
  residentId: number,
  balance: AlertBalance,
): Promise<AlertBalance> {
  const payload = await request<ApiPayload>(`/api/admin/residents/${residentId}/balance`, token, {
    method: "PUT",
    body: JSON.stringify(balance),
  });
  if (
    !payload.saldo ||
    !Number.isSafeInteger(payload.saldo.sms) ||
    !Number.isSafeInteger(payload.saldo.whatsapp) ||
    !Number.isSafeInteger(payload.saldo.calls)
  ) {
    throw new Error("A resposta do servidor não contém o saldo atualizado.");
  }
  return payload.saldo;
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
  const payload = await request<ApiPayload>("/api/alerts/dispatch", token, {
    method: "POST",
    body,
  });
  if (
    typeof payload.totalContacts !== "number" ||
    typeof payload.smsAccepted !== "number" ||
    typeof payload.callsAccepted !== "number" ||
    typeof payload.whatsappAccepted !== "number"
  ) {
    throw new Error("O servidor devolveu um resultado de alerta inválido.");
  }

  return {
    totalContacts: payload.totalContacts,
    smsAccepted: payload.smsAccepted,
    callsAccepted: payload.callsAccepted,
    whatsappAccepted: payload.whatsappAccepted,
    ...(payload.smsError ? { smsError: payload.smsError } : {}),
    ...(payload.callsError ? { callsError: payload.callsError } : {}),
    ...(payload.whatsappError ? { whatsappError: payload.whatsappError } : {}),
  };
}

export async function startAccompaniment(
  token: string,
  input: {
    destination: string;
    contactIds: number[];
    expiresAt: string;
    latitude: number;
    longitude: number;
  },
): Promise<ActiveAccompaniment> {
  const payload = await request<ApiPayload>("/api/escorts", token, {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (
    typeof payload.id !== "string" ||
    typeof payload.shareToken !== "string" ||
    typeof payload.shareUrl !== "string" ||
    typeof payload.destination !== "string" ||
    typeof payload.expiresAt !== "string" ||
    typeof payload.totalContacts !== "number" ||
    typeof payload.smsAccepted !== "number" ||
    typeof payload.whatsappAccepted !== "number"
  ) {
    throw new Error("O servidor devolveu um percurso inválido.");
  }
  return {
    id: payload.id,
    shareToken: payload.shareToken,
    shareUrl: payload.shareUrl,
    destination: payload.destination,
    expiresAt: payload.expiresAt,
    totalContacts: payload.totalContacts,
    smsAccepted: payload.smsAccepted,
    whatsappAccepted: payload.whatsappAccepted,
    ...(payload.smsError ? { smsError: payload.smsError } : {}),
    ...(payload.whatsappError ? { whatsappError: payload.whatsappError } : {}),
  };
}

export async function updateAccompanimentLocation(
  token: string,
  tripId: string,
  location: { latitude: number; longitude: number },
): Promise<void> {
  await request(`/api/escorts/${encodeURIComponent(tripId)}/location`, token, {
    method: "PUT",
    body: JSON.stringify(location),
  });
}

export async function completeAccompaniment(
  token: string,
  tripId: string,
): Promise<{
  alreadyCompleted: boolean;
  totalContacts: number;
  smsAccepted: number;
  whatsappAccepted: number;
  smsError?: string;
  whatsappError?: string;
}> {
  const payload = await request<ApiPayload>(
    `/api/escorts/${encodeURIComponent(tripId)}/complete`,
    token,
    {
      method: "POST",
    },
  );
  if (
    typeof payload.totalContacts !== "number" ||
    typeof payload.smsAccepted !== "number" ||
    typeof payload.whatsappAccepted !== "number" ||
    (payload.alreadyCompleted !== undefined && typeof payload.alreadyCompleted !== "boolean")
  ) {
    throw new Error("O servidor devolveu um resultado de chegada inválido.");
  }
  return {
    alreadyCompleted: payload.alreadyCompleted ?? false,
    totalContacts: payload.totalContacts,
    smsAccepted: payload.smsAccepted,
    whatsappAccepted: payload.whatsappAccepted,
    ...(payload.smsError ? { smsError: payload.smsError } : {}),
    ...(payload.whatsappError ? { whatsappError: payload.whatsappError } : {}),
  };
}

export async function alertAccompanimentDanger(
  token: string,
  tripId: string,
): Promise<{
  smsAccepted: number;
  callsAccepted: number;
  whatsappAccepted: number;
  smsError?: string;
  callsError?: string;
  whatsappError?: string;
}> {
  const payload = await request<ApiPayload>(
    `/api/escorts/${encodeURIComponent(tripId)}/danger`,
    token,
    { method: "POST" },
  );
  if (
    typeof payload.smsAccepted !== "number" ||
    typeof payload.callsAccepted !== "number" ||
    typeof payload.whatsappAccepted !== "number"
  ) {
    throw new Error("O servidor devolveu um resultado de alerta inválido.");
  }
  return {
    smsAccepted: payload.smsAccepted,
    callsAccepted: payload.callsAccepted,
    whatsappAccepted: payload.whatsappAccepted,
    ...(payload.smsError ? { smsError: payload.smsError } : {}),
    ...(payload.callsError ? { callsError: payload.callsError } : {}),
    ...(payload.whatsappError ? { whatsappError: payload.whatsappError } : {}),
  };
}

export async function getAccompanimentShare(shareToken: string): Promise<AccompanimentShare> {
  const response = await fetch(`${API_URL}/api/escorts/share/${encodeURIComponent(shareToken)}`, {
    cache: "no-store",
  });
  const payload = (await response.json().catch(() => null)) as
    (ApiPayload & Partial<AccompanimentShare>) | null;
  if (!response.ok || !payload) {
    throw new Error(payload?.mensagem || "Não foi possível consultar este percurso.");
  }
  if (
    typeof payload.residentName !== "string" ||
    typeof payload.destination !== "string" ||
    (payload.status !== "active" &&
      payload.status !== "overdue" &&
      payload.status !== "completed") ||
    typeof payload.expiresAt !== "string" ||
    typeof payload.dangerAlerted !== "boolean"
  ) {
    throw new Error("O servidor devolveu um estado de percurso inválido.");
  }
  return {
    residentName: payload.residentName,
    destination: payload.destination,
    status: payload.status,
    expiresAt: payload.expiresAt,
    dangerAlerted: payload.dangerAlerted,
    ...(typeof payload.latitude === "number" ? { latitude: payload.latitude } : {}),
    ...(typeof payload.longitude === "number" ? { longitude: payload.longitude } : {}),
    ...(payload.locationUpdatedAt !== undefined
      ? { locationUpdatedAt: payload.locationUpdatedAt }
      : {}),
  };
}

export type { EmergencyContactGroup };

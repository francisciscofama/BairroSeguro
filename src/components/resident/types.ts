export type RequestKind =
  "Segurança" | "Saúde" | "Incêndio" | "Assaltos" | "Acidente" | "Ocorrência no bairro";

export type TrustedContact = {
  id: string;
  name: string;
  phone: string;
};

export type EmergencyContactGroup = "SOS" | "Acidente" | "Saúde" | "Ajuda";

export type EmergencyContacts = Record<EmergencyContactGroup, TrustedContact[]>;

export type AlertStatus = {
  type: "success" | "partial" | "error" | "loading" | null;
  message: string;
  title?: string;
};

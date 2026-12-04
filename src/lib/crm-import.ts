import type { Lead } from "./crm-types";

export const MAX_IMPORT_FILE_BYTES = 10 * 1024 * 1024;

export const ALLOWED_IMPORT_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
] as const;

export interface ExtractedContact {
  nome: string;
  telefone: string;
  empreendimento: string | null;
}

export interface ImportPreviewRow {
  id: string;
  nome: string;
  telefone: string;
  empreendimento: string;
  selected: boolean;
  isDuplicate: boolean;
  isPhoneValid: boolean;
}

/**
 * Normaliza o telefone brasileiro para comparação e link do WhatsApp:
 * mantém apenas dígitos e adiciona 55 quando faltar.
 */
export function normalizePhoneKey(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("55") && digits.length >= 12) return digits;
  return `55${digits}`;
}

export function isValidBrazilianPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, "");
  const local = digits.startsWith("55") && digits.length >= 12 ? digits.slice(2) : digits;
  return local.length === 10 || local.length === 11;
}

export function buildExistingPhoneSet(existingLeads: Pick<Lead, "telefone">[]): Set<string> {
  const set = new Set<string>();
  for (const lead of existingLeads) {
    const key = normalizePhoneKey(lead.telefone);
    if (key) set.add(key);
  }
  return set;
}

export function buildImportPreviewRows(
  extracted: ExtractedContact[],
  existingLeads: Pick<Lead, "telefone">[],
): ImportPreviewRow[] {
  const existingKeys = buildExistingPhoneSet(existingLeads);
  const seenInBatch = new Set<string>();

  return extracted.map((item, idx) => {
    const nome = item.nome.trim();
    const telefone = item.telefone.trim();
    const empreendimento = item.empreendimento?.trim() ?? "";
    const isPhoneValid = isValidBrazilianPhone(telefone);
    const key = isPhoneValid ? normalizePhoneKey(telefone) : "";
    const isDuplicate = Boolean(key && (existingKeys.has(key) || seenInBatch.has(key)));
    if (key) seenInBatch.add(key);

    return {
      id: `row-${idx}-${key || "invalid"}`,
      nome,
      telefone,
      empreendimento,
      selected: Boolean(nome) && isPhoneValid && !isDuplicate,
      isDuplicate,
      isPhoneValid,
    };
  });
}

export function revalidatePreviewRow(
  row: ImportPreviewRow,
  existingKeys: Set<string>,
): ImportPreviewRow {
  const isPhoneValid = isValidBrazilianPhone(row.telefone);
  const key = isPhoneValid ? normalizePhoneKey(row.telefone) : "";
  const isDuplicate = Boolean(key && existingKeys.has(key));
  return {
    ...row,
    isPhoneValid,
    isDuplicate,
    selected: isPhoneValid ? row.selected : false,
  };
}
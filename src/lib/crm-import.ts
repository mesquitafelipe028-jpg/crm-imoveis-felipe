import type { Lead } from "./crm-types";

export const MAX_IMPORT_FILE_BYTES = 10 * 1024 * 1024;

export const ALLOWED_IMPORT_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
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
const PHONE_REGEX =
  /(?<!\d)(?:\+55|55)?[\s.-]?\(?(\d{2})\)?[\s.-]?(9[\s.-]?\d{4}|\d{4})[-.\s]?(\d{4})(?!\d)/g;

const HEADER_WORDS = new Set([
  "nome",
  "cliente",
  "clientes",
  "telefone",
  "celular",
  "contato",
  "contatos",
  "empreendimento",
  "imovel",
  "produto",
  "lista",
  "whatsapp",
  "ddd",
  "numero",
  "status",
  "origem",
  "data",
  "email",
  "e-mail",
  "pagina",
  "page",
]);

function normalizeForCompare(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function isHeaderText(value: string): boolean {
  const normalized = normalizeForCompare(value).replace(/[^a-z\s-]/g, " ").trim();
  if (!normalized) return true;
  const words = normalized.split(/\s+/).filter(Boolean);
  return words.length > 0 && words.every((word) => HEADER_WORDS.has(word));
}

function cleanField(value: string): string {
  return value
    .replace(/\S+@\S+\.\S+/g, " ")
    .replace(/^\s*(?:nome|cliente|contato)\s*[:\-]\s*/i, "")
    .replace(/^\s*\d+\s*[).\-]\s*/, "")
    .replace(/^[\s|;,\-–—:]+/, "")
    .replace(/[\s|;,\-–—:]+$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanName(value: string): string {
  const cleaned = cleanField(value)
    // Remove trailing labels/numbers that are not part of a name.
    .replace(/\s+(?:tel|telefone|celular|whatsapp|contato)\s*:?\s*$/i, "")
    .trim();
  if (!cleaned || isHeaderText(cleaned)) return "";
  // A name needs at least one letter and should not be only a header/footer.
  if (!/[A-Za-zÀ-ÖØ-öø-ÿ]/.test(cleaned)) return "";
  if (/^(?:pagina|page)\s+\d+(?:\s+de\s+\d+)?$/i.test(normalizeForCompare(cleaned))) return "";
  return cleaned;
}

function cleanEmpreendimento(value: string): string | null {
  const cleaned = cleanField(value);
  if (!cleaned || isHeaderText(cleaned)) return null;
  if (!/[A-Za-zÀ-ÖØ-öø-ÿ]/.test(cleaned)) return null;
  if (cleaned.length < 3) return null;
  return cleaned;
}

/**
 * Extrai contatos de texto de PDF (sem IA).
 *
 * Prioriza nome + telefone na mesma linha. Empreendimento só é preenchido
 * quando há uma coluna/campo claro depois do telefone, ou um cabeçalho
 * claro ("Empreendimento: X") antes das linhas de contato. Na dúvida,
 * retorna null — a pré-visualização permite editar antes de importar.
 */
/**
 * Corrige confusões típicas de OCR dentro de trechos que já parecem
 * telefone (O→0, l/I→1), sem tocar no restante da linha (nomes).
 * Só converte se o trecho tiver pelo menos 8 dígitos reais.
 */
function fixOcrPhoneNoise(line: string): string {
  return line.replace(
    /(?<![A-Za-zÀ-ÖØ-öø-ÿ0-9])\+?\(?\d[0-9OoIl]{1,2}\)?[\s.\-]?[0-9OoIl]{4,5}[\s.\-]?[0-9OoIl]{4}/g,
    (candidate) => {
      const realDigits = (candidate.match(/\d/g) ?? []).length;
      if (realDigits < 8) return candidate;
      return candidate.replace(/[Oo]/g, "0").replace(/[Il]/g, "1");
    },
  );
}

export function extractContactsFromPdfText(text: string): ExtractedContact[] {
  const contacts: ExtractedContact[] = [];
  const seen = new Set<string>();
  let currentEmpreendimento: string | null = null;
  // Nome em linha vizinha (OCR de tabela às vezes quebra a linha):
  // guarda a última linha sem telefone que parece nome.
  let previousNameCandidate = "";

  for (const rawLine of text.split(/\r?\n/)) {
    const line = fixOcrPhoneNoise(rawLine.replace(/\u00a0/g, " ").trim());
    if (!line) continue;

    const headerMatch = line.match(/^empreendimento\s*[:\-]\s*(.+)$/i);
    // Only treat it as a section header when the line has no phone.
    PHONE_REGEX.lastIndex = 0;
    const hasPhone = PHONE_REGEX.test(line);
    PHONE_REGEX.lastIndex = 0;
    if (headerMatch && !hasPhone) {
      currentEmpreendimento = cleanEmpreendimento(headerMatch[1] ?? "");
      continue;
    }
    if (!hasPhone) {
      const candidate = cleanName(line);
      previousNameCandidate =
        candidate && !/\d/.test(candidate) && candidate.length <= 60 ? candidate : "";
      continue;
    }

    const columns = line.split(/\s*(?:\||;|\t)\s*/);
    const hasColumns = columns.length > 1;

    for (const match of line.matchAll(PHONE_REGEX)) {
      const rawPhone = match[0].trim();
      const ddd = match[1] ?? "";
      const middle = (match[2] ?? "").replace(/\D/g, "");
      const last = match[3] ?? "";
      const localDigits = `${ddd}${middle}${last}`;

      // Validate DDD and subscriber shape.
      const dddNumber = Number(ddd);
      if (!ddd || dddNumber < 11 || dddNumber > 99) continue;
      if (localDigits.length === 11 && !localDigits.slice(2).startsWith("9")) continue;
      if (localDigits.length === 10 && !/^[2-9]/.test(localDigits.slice(2))) continue;
      if (localDigits.length !== 10 && localDigits.length !== 11) continue;
      if (!isValidBrazilianPhone(rawPhone)) continue;

      const key = normalizePhoneKey(rawPhone);
      if (!key || seen.has(key)) continue;

      let nome = "";
      let empreendimento: string | null = null;

      if (hasColumns) {
        const phoneColumnIndex = columns.findIndex((column) => column.includes(rawPhone));
        const beforeColumns = phoneColumnIndex >= 0 ? columns.slice(0, phoneColumnIndex) : [];
        const afterColumns = phoneColumnIndex >= 0 ? columns.slice(phoneColumnIndex + 1) : [];

        for (const column of beforeColumns) {
          const candidate = cleanName(column);
          if (candidate) {
            nome = candidate;
            break;
          }
        }
        // Name may be in the same column as the phone, before it.
        if (!nome && phoneColumnIndex >= 0) {
          const column = columns[phoneColumnIndex] ?? "";
          nome = cleanName(column.slice(0, column.indexOf(rawPhone)));
        }
        for (const column of afterColumns) {
          const candidate = cleanEmpreendimento(column);
          if (candidate) {
            // If we still have no name, the first field after the phone
            // is more likely the name than the development.
            if (!nome) nome = cleanName(column);
            else empreendimento = candidate;
            if (nome && empreendimento) break;
            if (nome && afterColumns.length === 1) break;
          }
        }
      } else {
        const index = match.index ?? 0;
        const before = line.slice(0, index);
        const after = line.slice(index + match[0].length);
        nome = cleanName(before);

        const afterTrimmed = after.trim();
        const hasSeparator = /^[\s]*[|;,\-–—:]/.test(after);
        if (!nome && afterTrimmed) {
          // "(85) 98140-3048 - Maria Silva"
          const afterParts = afterTrimmed
            .replace(/^[\s|;,\-–—:]+/, "")
            .split(/\s*(?:\||;)\s*/);
          nome = cleanName(afterParts[0] ?? "");
          if (afterParts.length > 1) {
            empreendimento = cleanEmpreendimento(afterParts.slice(1).join(" "));
          }
        } else if (nome && hasSeparator && afterTrimmed) {
          empreendimento = cleanEmpreendimento(afterTrimmed);
        }
      }

      if (!nome) nome = previousNameCandidate;
      if (!nome) continue;
      seen.add(key);
      contacts.push({
        nome,
        telefone: rawPhone,
        empreendimento: empreendimento ?? currentEmpreendimento,
      });
    }
    previousNameCandidate = "";
  }

  return contacts;
}

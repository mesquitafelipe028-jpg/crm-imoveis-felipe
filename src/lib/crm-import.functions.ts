import { createServerFn } from "@tanstack/react-start";
import { extractText, getDocumentProxy } from "unpdf";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  MAX_IMPORT_FILE_BYTES,
  extractContactsFromPdfText,
  type ExtractedContact,
} from "./crm-import";

const extractInputSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.string().trim().min(1).max(100),
  dataUrl: z.string().min(30),
});

export type ExtractColdListResult =
  | { ok: true; contacts: ExtractedContact[] }
  | { ok: false; error: string };

const MAX_DATA_URL_LENGTH = Math.ceil(MAX_IMPORT_FILE_BYTES * 1.4) + 256;
const MAX_PDF_PAGES = 50;
const PDF_PARSE_TIMEOUT_MS = 30_000;

const IMAGE_NOT_SUPPORTED_ERROR =
  "Foto/print não é suportado nesta versão sem IA. Envie um PDF com texto selecionável (não pode ser foto ou scan da lista).";

const NO_TEXT_ERROR =
  "Nenhum contato foi encontrado neste PDF. O PDF precisa ter texto selecionável (não pode ser foto ou scan da lista).";

function decodeDataUrlToBytes(dataUrl: string): Uint8Array | null {
  const commaIndex = dataUrl.indexOf(",");
  if (commaIndex < 0) return null;
  const base64 = dataUrl.slice(commaIndex + 1).replace(/\s/g, "");
  if (!base64) return null;
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

export const extractColdListFromFile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => extractInputSchema.parse(input))
  .handler(async ({ data }): Promise<ExtractColdListResult> => {
    if (data.dataUrl.length > MAX_DATA_URL_LENGTH) {
      return { ok: false, error: "O arquivo excede o limite de 10 MB." };
    }

    if (data.mimeType.startsWith("image/")) {
      return { ok: false, error: IMAGE_NOT_SUPPORTED_ERROR };
    }
    if (data.mimeType !== "application/pdf") {
      return {
        ok: false,
        error: "Envie um PDF com texto selecionável (não pode ser foto ou scan da lista).",
      };
    }

    const bytes = decodeDataUrlToBytes(data.dataUrl);
    if (!bytes || bytes.length === 0) {
      return { ok: false, error: "Não foi possível ler o arquivo. Envie um PDF válido." };
    }
    if (bytes.length > MAX_IMPORT_FILE_BYTES) {
      return { ok: false, error: "O arquivo excede o limite de 10 MB." };
    }

    try {
      const extractPromise = (async (): Promise<string> => {
        const pdf = await getDocumentProxy(bytes);
        if (pdf.numPages > MAX_PDF_PAGES) {
          throw new Error("PDF_TOO_MANY_PAGES");
        }
        const { text } = await extractText(pdf, { mergePages: true });
        return Array.isArray(text) ? text.join("\n") : text;
      })();

      let timeoutId: ReturnType<typeof setTimeout> | undefined;
      const timeoutPromise = new Promise<never>((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error("PDF_PARSE_TIMEOUT")), PDF_PARSE_TIMEOUT_MS);
      });

      let text: string;
      try {
        text = await Promise.race([extractPromise, timeoutPromise]);
      } finally {
        if (timeoutId) clearTimeout(timeoutId);
      }

      if (!text.trim()) {
        return { ok: false, error: NO_TEXT_ERROR };
      }

      const contacts = extractContactsFromPdfText(text);
      if (contacts.length === 0) {
        return { ok: false, error: NO_TEXT_ERROR };
      }

      return { ok: true, contacts };
    } catch (err) {
      if (err instanceof Error && err.message === "PDF_TOO_MANY_PAGES") {
        return {
          ok: false,
          error: `Este PDF tem mais de ${MAX_PDF_PAGES} páginas. Envie uma lista menor.`,
        };
      }
      if (err instanceof Error && err.message === "PDF_PARSE_TIMEOUT") {
        return {
          ok: false,
          error: "A leitura do PDF demorou demais. Envie um PDF menor e tente novamente.",
        };
      }
      console.error("[extractColdListFromFile] PDF parse error:", err);
      return {
        ok: false,
        error: "Não foi possível ler este PDF. Envie um PDF com texto selecionável, não foto ou scan.",
      };
    }
  });

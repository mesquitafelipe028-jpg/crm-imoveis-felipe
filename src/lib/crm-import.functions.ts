import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  GatewayError,
  PaymentRequiredError,
  RateLimitError,
  streamResponse,
} from "@lovable.dev/ai-gateway";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { MAX_IMPORT_FILE_BYTES, type ExtractedContact } from "./crm-import";

const extractInputSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.string().trim().min(1).max(100),
  dataUrl: z.string().min(30),
});

const extractedResponseSchema = z.object({
  contacts: z.array(
    z.object({
      nome: z.string(),
      telefone: z.string(),
      empreendimento: z.string().nullable(),
    }),
  ),
});

export type ExtractColdListResult =
  | { ok: true; contacts: ExtractedContact[] }
  | { ok: false; error: string };

const MAX_DATA_URL_LENGTH = Math.ceil(MAX_IMPORT_FILE_BYTES * 1.4) + 256;

export const extractColdListFromFile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => extractInputSchema.parse(input))
  .handler(async ({ data }): Promise<ExtractColdListResult> => {
    if (data.dataUrl.length > MAX_DATA_URL_LENGTH) {
      return { ok: false, error: "O arquivo excede o limite de 10 MB." };
    }

    const isPdf = data.mimeType === "application/pdf";
    const isImage = data.mimeType.startsWith("image/");
    if (!isPdf && !isImage) {
      return { ok: false, error: "Envie um arquivo PDF ou uma imagem (JPG, PNG ou WebP)." };
    }

    const filePart = isPdf
      ? {
          type: "input_file" as const,
          filename: data.fileName,
          file_data: data.dataUrl,
        }
      : {
          type: "input_image" as const,
          image_url: data.dataUrl,
          detail: "high" as const,
        };

    try {
      const stream = await streamResponse({
        model: "openai/gpt-6-astra",
        instructions:
          "Você extrai contatos de listas frias do mercado imobiliário brasileiro a partir de PDFs ou fotos. Retorne todos os clientes encontrados com nome, telefone (mantendo DDD se existir) e empreendimento (quando mencionado na linha ou cabeçalho da lista; caso contrário null). Ignore cabeçalhos de tabela, rodapés e números que não sejam telefones de clientes. Não invente dados.",
        input: [
          {
            role: "user",
            content: [
              filePart,
              {
                type: "input_text",
                text: "Extraia todos os contatos desta lista (nome, telefone e empreendimento se houver).",
              },
            ],
          },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "cold_list_contacts",
            strict: true,
            schema: {
              type: "object",
              additionalProperties: false,
              required: ["contacts"],
              properties: {
                contacts: {
                  type: "array",
                  items: {
                    type: "object",
                    additionalProperties: false,
                    required: ["nome", "telefone", "empreendimento"],
                    properties: {
                      nome: { type: "string" },
                      telefone: { type: "string" },
                      empreendimento: { type: ["string", "null"] },
                    },
                  },
                },
              },
            },
          },
        },
      });

      let outputText = "";
      for await (const event of stream) {
        if (event.type === "response.output_text.delta" && typeof event.delta === "string") {
          outputText += event.delta;
        }
      }

      if (!outputText.trim()) {
        return { ok: false, error: "Não foi possível ler os contatos deste arquivo." };
      }

      const parsed = extractedResponseSchema.safeParse(JSON.parse(outputText));
      if (!parsed.success) {
        return { ok: false, error: "A leitura retornou um formato inesperado. Tente outro arquivo." };
      }

      if (parsed.data.contacts.length === 0) {
        return { ok: false, error: "Nenhum contato foi encontrado neste arquivo." };
      }

      return { ok: true, contacts: parsed.data.contacts };
    } catch (err) {
      if (err instanceof PaymentRequiredError) {
        return { ok: false, error: "Créditos de IA esgotados. Adicione créditos para importar listas." };
      }
      if (err instanceof RateLimitError) {
        return { ok: false, error: "Muitas solicitações no momento. Aguarde alguns segundos e tente novamente." };
      }
      if (err instanceof GatewayError) {
        console.error("[extractColdListFromFile] GatewayError:", err.code, err.httpStatus, err.message);
        return { ok: false, error: "Não foi possível processar o arquivo agora. Tente novamente." };
      }
      console.error("[extractColdListFromFile] Unexpected error:", err);
      return { ok: false, error: "Erro ao ler o arquivo. Verifique se o PDF ou foto está legível." };
    }
  });
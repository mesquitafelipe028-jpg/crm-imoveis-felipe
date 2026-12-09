import { z } from "zod";

export const LEAD_STATUSES = [
  "Novo cliente",
  "1 contato",
  "Em atendimento",
  "Em análise",
  "Aprovado",
  "Reprovado",
  "Remarketing",
  "Sem interesse",
  "Venda realizada",
  "Lista",
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const STAGE_COLOR_VAR: Record<LeadStatus, string> = {
  "Novo cliente": "var(--stage-novo-cliente)",
  "1 contato": "var(--stage-primeiro-contato)",
  "Em atendimento": "var(--stage-em-atendimento)",
  "Em análise": "var(--stage-em-analise)",
  Aprovado: "var(--stage-aprovado)",
  Reprovado: "var(--stage-reprovado)",
  Remarketing: "var(--stage-remarketing)",
  "Sem interesse": "var(--stage-sem-interesse)",
  "Venda realizada": "var(--stage-venda-realizada)",
  Lista: "var(--stage-lista)",
};

export const CREDIT_STATUSES = [
  "Não iniciada",
  "Aguardando documentos",
  "Enviada",
  "Em análise",
  "Aprovada",
  "Reprovada",
  "Pendente",
] as const;

export type CreditStatus = (typeof CREDIT_STATUSES)[number];

export function migrateLegacyCreditStatus(status: string): CreditStatus {
  const map: Record<string, CreditStatus> = {
    "Não iniciado": "Não iniciada",
    Pendência: "Pendente",
    Aprovado: "Aprovada",
    Reprovado: "Reprovada",
  };
  if (status in map) return map[status]!;
  return z.enum(CREDIT_STATUSES).catch("Não iniciada").parse(status);
}

export const LOSS_REASONS = [
  "Sem interesse",
  "Sem contato",
  "Crédito reprovado",
  "Comprou com outro corretor",
  "Desistiu",
  "Outro",
] as const;

export type LossReason = (typeof LOSS_REASONS)[number];

export const LEAD_ORIGINS = [
  "Instagram",
  "WhatsApp",
  "Indicação",
  "Anúncio",
  "Lista fria",
  "Outro",
] as const;

export type LeadOrigin = (typeof LEAD_ORIGINS)[number];

export const PROPERTY_TYPES = [
  "Apartamento",
  "Casa",
  "Duplex",
  "Casa em condomínio",
  "Terreno",
  "Outro",
] as const;

export type PropertyType = (typeof PROPERTY_TYPES)[number];

export const PROPERTY_TYPE_OPTIONS = ["Casa", "Apartamento", "Duplex"] as const;

export const INCOME_TYPES = [
  "CLT",
  "Autônomo",
  "MEI",
  "Empresário",
  "Servidor público",
  "Aposentado",
  "Outros",
] as const;
export type IncomeType = (typeof INCOME_TYPES)[number];

export const PROPERTY_CONDITIONS = ["Pronto", "Na planta", "Tanto faz"] as const;
export type PropertyCondition = (typeof PROPERTY_CONDITIONS)[number];

export const GARAGE_OPTIONS = ["Não precisa", "1 vaga", "2+ vagas"] as const;
export type GarageOption = (typeof GARAGE_OPTIONS)[number];

export const PROPERTY_FEATURES = [
  "Quintal",
  "Área de lazer",
  "Varanda",
  "Condomínio fechado",
  "Elevador",
  "Suíte",
  "Pet friendly",
  "Área gourmet",
] as const;

export const LEAD_TEMPERATURES = ["Frio", "Morno", "Quente"] as const;
export type LeadTemperature = (typeof LEAD_TEMPERATURES)[number];

export const DOCUMENT_STATUSES = ["Pendente", "Recebido", "Conferido"] as const;
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];

export const LEAD_DOCUMENT_ITEMS = [
  { key: "rg_cnh", label: "RG ou CNH" },
  { key: "cpf", label: "CPF" },
  { key: "comprovante_endereco", label: "Comprovante de endereço" },
  { key: "certidao_estado_civil", label: "Certidão de nascimento ou casamento" },
  { key: "comprovante_renda", label: "Comprovante de renda" },
  { key: "extrato_fgts", label: "Extrato do FGTS" },
  { key: "carteira_trabalho", label: "Carteira de trabalho" },
  { key: "imposto_renda", label: "Declaração de Imposto de Renda" },
  { key: "documentos_conjuge", label: "Documentos do cônjuge (quando aplicável)" },
] as const;
export type LeadDocumentKey = (typeof LEAD_DOCUMENT_ITEMS)[number]["key"];

export interface LeadDocument {
  id: string;
  lead_id: string;
  user_id: string;
  doc_key: LeadDocumentKey;
  status: DocumentStatus;
  recebido_em: string | null;
  conferido_em: string | null;
  updated_at: string;
}

export interface LeadDocumentSummary {
  total: number;
  receivedCount: number;
  verifiedCount: number;
  isComplete: boolean;
  isIncomplete: boolean;
}

export function summarizeLeadDocuments(docs: LeadDocument[]): LeadDocumentSummary {
  const total = LEAD_DOCUMENT_ITEMS.length;
  const byKey = new Map(docs.map((d) => [d.doc_key, d.status]));
  let receivedCount = 0;
  let verifiedCount = 0;
  for (const item of LEAD_DOCUMENT_ITEMS) {
    const st = byKey.get(item.key) ?? "Pendente";
    if (st === "Recebido" || st === "Conferido") receivedCount++;
    if (st === "Conferido") verifiedCount++;
  }
  const isComplete = verifiedCount === total;
  return {
    total,
    receivedCount,
    verifiedCount,
    isComplete,
    isIncomplete: !isComplete,
  };
}

export const QUICK_TASK_TEMPLATES = [
  "Retornar contato",
  "Agendar visita",
  "Enviar simulação",
  "Solicitar documentos",
  "Cobrar documentos pendentes",
  "Verificar análise de crédito",
  "Apresentar empreendimento",
  "Confirmar visita",
  "Outros",
] as const;

export interface Lead {
  id: string;
  user_id: string;
  nome: string;
  telefone: string;
  email: string | null;
  profissao: string | null;
  cidade: string | null;
  bairro: string | null;
  origem: string;
  status: LeadStatus;
  observacoes: string;
  lembrete: string;
  proximo_contato: string | null; // YYYY-MM-DD
  empreendimento: string | null;
  renda_familiar: number | null;
  composicao_renda: string | null;
  tipo_renda: string | null;
  tempo_trabalho: string | null;
  possui_fgts: boolean | null;
  entrada_disponivel: number | null;
  possui_entrada: boolean | null;
  fgts: number | null;
  possui_dependentes: boolean | null;
  possui_imovel_nome: boolean | null;
  interesse_mcmv: boolean | null;
  regiao_desejada: string | null;
  bairros_desejados: string | null;
  tipo_imovel: string | null;
  tipos_imovel: string[];
  quartos: number | null;
  valor_minimo: number | null;
  valor_maximo: number | null;
  situacao_imovel: string | null;
  vaga_garagem: string | null;
  caracteristicas_desejadas: string[];
  empreendimentos_apresentados: string[];
  valor_oportunidade: number | null;
  valor_imovel: number | null;
  entrada_estimada: number | null;
  valor_financiado_estimado: number | null;
  previsao_fechamento: string | null; // YYYY-MM-DD
  temperatura: LeadTemperature | null;
  documentacao_observacoes: string;
  credito_status: CreditStatus;
  credito_banco: string | null;
  credito_data_envio: string | null; // YYYY-MM-DD
  credito_pendencia: string;
  credito_resultado: string | null;
  credito_valor_aprovado: number | null;
  credito_observacoes: string;
  motivo_perda: string | null;
  data_reativacao: string | null; // YYYY-MM-DD
  created_at: string;
  updated_at: string;
}

export interface LeadNote {
  id: string;
  lead_id: string;
  user_id: string;
  texto: string;
  created_at: string;
}

export const CRM_TIMEZONE = "America/Fortaleza";

export const authSchema = z.object({
  email: z.string().trim().email("Informe um e-mail válido."),
  password: z.string().min(6, "A senha deve ter pelo menos 6 caracteres."),
});

export const leadCreateSchema = z.object({
  nome: z.string().trim().min(1, "Informe o nome do lead.").max(120, "Nome muito longo."),
  telefone: z
    .string()
    .trim()
    .min(8, "Informe um telefone válido com DDD.")
    .max(30, "Telefone muito longo."),
  origem: z.string().trim().min(1, "Selecione ou informe a origem.").max(60),
  observacoes: z.string().trim().max(2000, "Observações muito longas.").optional(),
  proximo_contato: z
    .string()
    .trim()
    .regex(/^(\d{4}-\d{2}-\d{2})?$/, "Data inválida.")
    .optional(),
});

const optionalYmd = z
  .string()
  .trim()
  .regex(/^(\d{4}-\d{2}-\d{2})?$/, "Data inválida.")
  .optional();

export const leadUpdateSchema = leadCreateSchema
  .extend({
    status: z.enum(LEAD_STATUSES),
    lembrete: z.string().trim().max(200, "A observação deve ter até 200 caracteres.").optional(),
    email: z
      .string()
      .trim()
      .max(255, "E-mail muito longo.")
      .refine(
        (v) => v === "" || z.string().email().safeParse(v).success,
        "Informe um e-mail válido.",
      )
      .nullable()
      .optional(),
    profissao: z.string().trim().max(120, "Profissão muito longa.").nullable().optional(),
    cidade: z.string().trim().max(120, "Cidade muito longa.").nullable().optional(),
    bairro: z.string().trim().max(120, "Bairro muito longo.").nullable().optional(),
    empreendimento: z.string().trim().max(120, "Empreendimento muito longo.").optional(),
    renda_familiar: z.number().min(0, "Valor inválido.").max(999_999_999.99).nullable().optional(),
    composicao_renda: z.string().trim().max(200, "Composição muito longa.").nullable().optional(),
    tipo_renda: z.string().trim().max(80).nullable().optional(),
    tempo_trabalho: z.string().trim().max(80).nullable().optional(),
    possui_fgts: z.boolean().nullable().optional(),
    entrada_disponivel: z
      .number()
      .min(0, "Valor inválido.")
      .max(999_999_999.99)
      .nullable()
      .optional(),
    possui_entrada: z.boolean().nullable().optional(),
    fgts: z.number().min(0, "Valor inválido.").max(999_999_999.99).nullable().optional(),
    possui_dependentes: z.boolean().nullable().optional(),
    possui_imovel_nome: z.boolean().nullable().optional(),
    interesse_mcmv: z.boolean().nullable().optional(),
    regiao_desejada: z.string().trim().max(120, "Região muito longa.").nullable().optional(),
    bairros_desejados: z.string().trim().max(250, "Bairros muito longos.").nullable().optional(),
    tipo_imovel: z.enum(PROPERTY_TYPES).nullable().optional(),
    tipos_imovel: z.array(z.string().trim().max(60)).optional(),
    quartos: z
      .number()
      .int("Informe um número inteiro de quartos.")
      .min(1, "Informe entre 1 e 10 quartos.")
      .max(10, "Informe entre 1 e 10 quartos.")
      .nullable()
      .optional(),
    valor_minimo: z.number().min(0, "Valor inválido.").max(999_999_999.99).nullable().optional(),
    valor_maximo: z.number().min(0, "Valor inválido.").max(999_999_999.99).nullable().optional(),
    situacao_imovel: z.string().trim().max(60).nullable().optional(),
    vaga_garagem: z.string().trim().max(60).nullable().optional(),
    caracteristicas_desejadas: z.array(z.string().trim().max(80)).optional(),
    empreendimentos_apresentados: z.array(z.string().trim().max(120)).optional(),
    valor_oportunidade: z
      .number()
      .min(0, "Valor inválido.")
      .max(999_999_999.99)
      .nullable()
      .optional(),
    valor_imovel: z.number().min(0, "Valor inválido.").max(999_999_999.99).nullable().optional(),
    entrada_estimada: z
      .number()
      .min(0, "Valor inválido.")
      .max(999_999_999.99)
      .nullable()
      .optional(),
    valor_financiado_estimado: z
      .number()
      .min(0, "Valor inválido.")
      .max(999_999_999.99)
      .nullable()
      .optional(),
    previsao_fechamento: optionalYmd,
    temperatura: z.enum(LEAD_TEMPERATURES).nullable().optional(),
    documentacao_observacoes: z.string().trim().max(2000, "Observações muito longas.").optional(),
    credito_status: z.enum(CREDIT_STATUSES).default("Não iniciada"),
    credito_banco: z.string().trim().max(120, "Banco muito longo.").nullable().optional(),
    credito_data_envio: optionalYmd,
    credito_pendencia: z.string().trim().max(1000, "Pendência muito longa.").optional(),
    credito_resultado: z.string().trim().max(200, "Resultado muito longo.").nullable().optional(),
    credito_valor_aprovado: z
      .number()
      .min(0, "Valor inválido.")
      .max(999_999_999.99)
      .nullable()
      .optional(),
    credito_observacoes: z.string().trim().max(2000, "Observações muito longas.").optional(),
    motivo_perda: z.string().trim().max(120).nullable().optional(),
    data_reativacao: optionalYmd,
  })
  .superRefine((data, ctx) => {
    if (data.status === "Sem interesse" && !data.motivo_perda?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["motivo_perda"],
        message: "Informe o motivo da perda.",
      });
    }
  });

export function migrateLegacyLeadStatus(status: string): LeadStatus {
  const legacyMap: Record<string, LeadStatus> = {
    Novo: "Novo cliente",
    "Em contato": "1 contato",
    Qualificado: "Em atendimento",
    "Visita/Plantão": "Em atendimento",
    "Visita/Proposta": "Em atendimento",
    Documentação: "Em análise",
    "Proposta/Contrato": "Aprovado",
    Vendido: "Venda realizada",
    Fechado: "Venda realizada",
    Bolsão: "Remarketing",
    Perdido: "Sem interesse",
  };
  if (status in legacyMap) return legacyMap[status]!;
  return z.enum(LEAD_STATUSES).parse(status);
}

export function isCreditVisibleForStatus(status: LeadStatus): boolean {
  return (
    status === "Em análise" ||
    status === "Aprovado" ||
    status === "Reprovado" ||
    status === "Venda realizada"
  );
}

export function isCreditReadOnlyForStatus(status: LeadStatus): boolean {
  return status === "Venda realizada";
}

export function getDefaultReactivationDate(todayRef?: Date): string {
  return addDaysYmd(getDateStringInFortaleza(todayRef), 30);
}

export function formatCurrencyBRL(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  })
    .format(value)
    .replace(/\u00A0/g, " ");
}

export function maskCurrencyBRLInput(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  const cents = Number(digits) / 100;
  return formatCurrencyBRL(cents);
}

export function parseCurrencyBRL(formatted: string): number | null {
  const digits = formatted.replace(/\D/g, "");
  if (!digits) return null;
  return Number(digits) / 100;
}

export function formatPhoneBR(phone: string): string {
  const trimmed = phone.trim();
  if (!trimmed) return "";
  const digits = trimmed.replace(/\D/g, "");
  const hasCountryCode =
    trimmed.startsWith("+55") ||
    (digits.startsWith("55") && (digits.length === 12 || digits.length === 13));
  const local = hasCountryCode && digits.startsWith("55") ? digits.slice(2) : digits;
  const prefix = hasCountryCode ? "+55 " : "";

  if (local.length === 11) {
    return `${prefix}(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  }
  if (local.length === 10) {
    return `${prefix}(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  }
  return trimmed;
}

const NAME_PARTICLES = new Set(["de", "da", "do", "das", "dos", "e"]);

/** Nome para exibicao: sem apostrofo sobrando e com caixa legivel. Nao altera o dado salvo. */
export function formatLeadName(nome: string): string {
  const cleaned = nome.trim().replace(/\s+/g, " ").replace(/[''"]+$/g, "").trim();
  if (!cleaned) return cleaned;
  const letters = cleaned.replace(/[^\p{L}]/gu, "");
  const isAllUpper = letters.length > 1 && letters === letters.toUpperCase();
  const isAllLower = letters.length > 1 && letters === letters.toLowerCase();
  if (!isAllUpper && !isAllLower) return cleaned;
  return cleaned
    .toLowerCase()
    .split(" ")
    .map((part, index) =>
      index > 0 && NAME_PARTICLES.has(part)
        ? part
        : part.charAt(0).toUpperCase() + part.slice(1),
    )
    .join(" ");
}

/** Mascara progressiva de telefone brasileiro para campos de entrada. */
export function maskPhoneBRInput(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  if (digits.length > 11 && digits.startsWith("55")) digits = digits.slice(2);
  digits = digits.slice(0, 11);
  if (digits.length <= 2) return digits ? `(${digits}` : "";
  const ddd = digits.slice(0, 2);
  const rest = digits.slice(2);
  if (rest.length <= 4) return `(${ddd}) ${rest}`;
  if (rest.length <= 8) return `(${ddd}) ${rest.slice(0, 4)}-${rest.slice(4)}`;
  return `(${ddd}) ${rest.slice(0, 5)}-${rest.slice(5)}`;
}

export function getInitials(nome: string): string {
  const parts = nome.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

export const leadNoteCreateSchema = z.object({
  texto: z
    .string()
    .trim()
    .min(1, "Digite uma anotação.")
    .max(2000, "Anotação muito longa (máximo 2.000 caracteres)."),
});

/**
 * Normaliza o telefone brasileiro para link do WhatsApp:
 * remove caracteres não numéricos e adiciona prefixo 55 se faltar.
 * Quando `text` é informado, ele vai codificado no parâmetro `?text=`,
 * então o WhatsApp abre já com a mensagem preenchida.
 */
export function buildWhatsAppUrl(phone: string, text?: string): string {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "https://wa.me/";
  const normalized = digits.startsWith("55") && digits.length >= 12 ? digits : `55${digits}`;
  const base = `https://wa.me/${normalized}`;
  const trimmed = text?.trim();
  if (!trimmed) return base;
  return `${base}?text=${encodeURIComponent(trimmed)}`;
}

export type WhatsAppScriptKey = "primeiro-contato" | "retomada" | "documentos" | "simulacao";

export interface WhatsAppScriptContext {
  nome: string;
  empreendimento?: string | null;
  valor?: number | null;
}

export const WHATSAPP_SCRIPTS: {
  key: WhatsAppScriptKey;
  label: string;
  description: string;
}[] = [
  {
    key: "primeiro-contato",
    label: "1º contato",
    description: "Primeiro contato com lead de lista fria",
  },
  { key: "retomada", label: "Retomada", description: "Retomar lead que parou de responder" },
  {
    key: "documentos",
    label: "Pedir documentos",
    description: "Pedir documentos para a simulação do financiamento",
  },
  {
    key: "simulacao",
    label: "Enviar simulação",
    description: "Convidar para a visita e deixar a simulação pronta",
  },
];

function firstName(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? "";
}

/**
 * Monta o texto de um modelo do script de vendas, substituindo as
 * variáveis {nome}, {empreendimento} e {valor} quando disponíveis.
 * O primeiro nome do lead é usado no lugar de [nome] do script.
 */
export function buildWhatsAppScript(
  key: WhatsAppScriptKey,
  context: WhatsAppScriptContext,
): string {
  const nome = firstName(context.nome) || "você";
  const empreendimento = context.empreendimento?.trim();
  const valor = formatCurrencyBRL(context.valor ?? null);

  switch (key) {
    case "primeiro-contato":
      return (
        `Oi, ${nome}! Aqui é o Felipe, corretor de imóveis em Fortaleza. ` +
        `Você deixou contato na imobiliária buscando um imóvel${
          empreendimento ? ` no ${empreendimento}` : ""
        } — ainda está procurando? Me conta: é para morar ou investir, e qual faixa de valor você está buscando?`
      );
    case "retomada":
      return `Oi, ${nome}! Conseguiu olhar as opções que te mandei? A que mais te chamou atenção foi a primeira ou a segunda?`;
    case "documentos":
      return (
        `Para eu te passar a parcela exata e ver se você tem direito ao subsídio do Minha Casa Minha Vida, ` +
        `preciso fazer a simulação com os seus dados. Me manda só esses 3 primeiro: RG ou CNH, ` +
        `comprovante de renda e comprovante de residência. É só para a simulação, não é compromisso de compra.`
      );
    case "simulacao": {
      const detalhe =
        empreendimento && valor
          ? ` do ${empreendimento} (${valor})`
          : empreendimento
            ? ` do ${empreendimento}`
            : valor
              ? ` (${valor})`
              : "";
      return (
        `Oi, ${nome}! Que tal a gente marcar uma visita na imobiliária para ver o imóvel${detalhe}? ` +
        `Te mostro o imóvel e já deixo a simulação de financiamento pronta, para você decidir com os números na mão. ` +
        `Qual dia fica melhor para você?`
      );
    }
  }
}

/** Gera o link do WhatsApp já com o texto do modelo do script preenchido. */
export function buildWhatsAppScriptUrl(
  phone: string,
  key: WhatsAppScriptKey,
  context: WhatsAppScriptContext,
): string {
  return buildWhatsAppUrl(phone, buildWhatsAppScript(key, context));
}

export function buildTelUrl(phone: string): string {
  const trimmed = phone.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return "";
  return `tel:${trimmed.startsWith("+") ? `+${digits}` : digits}`;
}

export function getDateStringInFortaleza(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CRM_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

function parseYmdToUtcMs(ymd: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!match) return null;
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

export function diffDaysYmd(fromYmd: string, toYmd: string): number | null {
  const fromMs = parseYmdToUtcMs(fromYmd);
  const toMs = parseYmdToUtcMs(toYmd);
  if (fromMs === null || toMs === null) return null;
  return Math.round((toMs - fromMs) / 86_400_000);
}

export function addDaysYmd(ymd: string, days: number): string {
  const ms = parseYmdToUtcMs(ymd);
  if (ms === null) return ymd;
  const next = new Date(ms + days * 86_400_000);
  const y = next.getUTCFullYear();
  const m = String(next.getUTCMonth() + 1).padStart(2, "0");
  const d = String(next.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function computeSnoozeDate(
  currentDate: string | null,
  days: number,
  todayRef?: Date,
): string {
  const today = getDateStringInFortaleza(todayRef);
  const base = currentDate && currentDate > today ? currentDate : today;
  return addDaysYmd(base, days);
}

/**
 * Retorna true se a data YYYY-MM-DD estiver estritamente antes de hoje (fuso America/Fortaleza).
 */
export function isOverdueDate(dateStr: string | null, todayRef?: Date): boolean {
  if (!dateStr) return false;
  const diff = diffDaysYmd(getDateStringInFortaleza(todayRef), dateStr);
  return diff !== null && diff < 0;
}

export function isTodayDate(dateStr: string | null, todayRef?: Date): boolean {
  if (!dateStr) return false;
  return dateStr === getDateStringInFortaleza(todayRef);
}

export function getOverdueDays(dateStr: string | null, todayRef?: Date): number {
  if (!dateStr) return 0;
  const diff = diffDaysYmd(dateStr, getDateStringInFortaleza(todayRef));
  return diff !== null && diff > 0 ? diff : 0;
}

export interface FollowUpBuckets {
  atrasados: Lead[];
  hoje: Lead[];
  proximos: Lead[];
}

export function classifyFollowUps(leads: Lead[], todayRef?: Date): FollowUpBuckets {
  const today = getDateStringInFortaleza(todayRef);
  const atrasados: Lead[] = [];
  const hoje: Lead[] = [];
  const proximos: Lead[] = [];

  for (const lead of leads) {
    if (!lead.proximo_contato) continue;
    if (
      lead.status === "Venda realizada" ||
      lead.status === "Sem interesse" ||
      lead.status === "Lista"
    ) {
      continue;
    }
    const diff = diffDaysYmd(today, lead.proximo_contato);
    if (diff === null) continue;
    if (diff < 0) atrasados.push(lead);
    else if (diff === 0) hoje.push(lead);
    else if (diff <= 7) proximos.push(lead);
  }

  const byDateAsc = (a: Lead, b: Lead) =>
    (a.proximo_contato ?? "").localeCompare(b.proximo_contato ?? "");
  atrasados.sort(byDateAsc);
  proximos.sort(byDateAsc);

  return { atrasados, hoje, proximos };
}

export function formatDateBR(dateStr: string | null): string {
  if (!dateStr) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return dateStr;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

/** Etapas em que o lead ainda exige um próximo retorno definido. */
export const ACTIVE_LEAD_STATUSES: readonly LeadStatus[] = [
  "Novo cliente",
  "1 contato",
  "Em atendimento",
  "Em análise",
  "Aprovado",
  "Reprovado",
  "Remarketing",
];

export function isActiveLeadStatus(status: LeadStatus): boolean {
  return ACTIVE_LEAD_STATUSES.includes(status);
}

function formatShortDateBR(ymd: string, todayYmd: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!match) return ymd;
  const [, year, month, day] = match;
  return year === todayYmd.slice(0, 4) ? `${day}/${month}` : `${day}/${month}/${year}`;
}

export type ReturnDateTone = "overdue" | "today" | "future";

export interface ReturnDateLabel {
  label: string;
  tone: ReturnDateTone;
}

/**
 * Rótulo do selo de retorno do card do funil: sempre nomeado ("Retorno: …")
 * para não confundir com a data de entrada, e com a data visível também
 * quando está atrasado.
 */
export function formatReturnDateLabel(
  dateStr: string | null,
  todayRef?: Date,
): ReturnDateLabel | null {
  if (!dateStr) return null;
  const todayYmd = getDateStringInFortaleza(todayRef);
  const diff = diffDaysYmd(todayYmd, dateStr);
  if (diff === null) return { label: `Retorno: ${dateStr}`, tone: "future" };
  if (diff < 0) {
    const days = Math.abs(diff);
    return {
      label: `Atrasado há ${days} ${days === 1 ? "dia" : "dias"} • era ${formatShortDateBR(dateStr, todayYmd)}`,
      tone: "overdue",
    };
  }
  if (diff === 0) return { label: "Retorno: hoje", tone: "today" };
  if (diff === 1) return { label: "Retorno: amanhã", tone: "future" };
  return { label: `Retorno: ${formatShortDateBR(dateStr, todayYmd)}`, tone: "future" };
}

/**
 * Linha discreta do card: "Entrou DD/MM • origem". O created_at (ISO/UTC)
 * é convertido para America/Fortaleza antes de extrair o dia.
 */
export function formatLeadEntryLabel(createdAt: string, origem: string, todayRef?: Date): string {
  const created = new Date(createdAt);
  const origin = origem.trim();
  if (Number.isNaN(created.getTime())) return origin;
  const entryYmd = getDateStringInFortaleza(created);
  const todayYmd = getDateStringInFortaleza(todayRef);
  const entry = `Entrou ${formatShortDateBR(entryYmd, todayYmd)}`;
  return origin ? `${entry} • ${origin}` : entry;
}

export function formatDateTimeBR(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: CRM_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatLastContactLabel(isoDate: string, todayRef?: Date): string {
  const noteDate = new Date(isoDate);
  if (Number.isNaN(noteDate.getTime())) return "";
  const noteYmd = getDateStringInFortaleza(noteDate);
  const todayYmd = getDateStringInFortaleza(todayRef);
  const days = diffDaysYmd(noteYmd, todayYmd);
  if (days === null || days <= 0) return "último contato: hoje";
  if (days === 1) return "último contato: há 1 dia";
  return `último contato: há ${days} dias`;
}

export function matchesLeadSearch(lead: Lead, query: string): boolean {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return true;
  if (lead.nome.toLowerCase().includes(trimmed)) return true;
  if (lead.email?.toLowerCase().includes(trimmed)) return true;
  if (lead.empreendimento?.toLowerCase().includes(trimmed)) return true;
  const queryDigits = trimmed.replace(/\D/g, "");
  if (queryDigits && lead.telefone.replace(/\D/g, "").includes(queryDigits)) return true;
  return lead.telefone.toLowerCase().includes(trimmed);
}

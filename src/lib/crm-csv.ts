import {
  formatDateBR,
  getDateStringInFortaleza,
  type Lead,
} from "./crm-types";

const CSV_HEADERS = [
  "Nome",
  "WhatsApp",
  "E-mail",
  "Origem",
  "Etapa",
  "Empreendimento",
  "Renda familiar",
  "Entrada disponível",
  "FGTS",
  "Interesse MCMV",
  "Região desejada",
  "Tipo de imóvel",
  "Quartos",
  "Valor máximo",
  "Valor da oportunidade",
  "Previsão de fechamento",
  "Próximo contato",
  "Situação do crédito",
  "Data de envio do crédito",
  "Pendência do crédito",
  "Motivo da perda",
  "Data de reativação",
  "Observações",
  "Data de cadastro",
] as const;

export function sanitizeCsvCell(value: string): string {
  const guarded = /^[=+\-@]/.test(value) ? `'${value}` : value;
  if (/[;"\r\n]/.test(guarded)) {
    return `"${guarded.replace(/"/g, '""')}"`;
  }
  return guarded;
}

export function formatCsvDecimalBR(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "";
  return value.toFixed(2).replace(".", ",");
}

function formatIsoDateBR(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return "";
  return formatDateBR(getDateStringInFortaleza(parsed));
}

function formatMcmv(value: boolean | null | undefined): string {
  if (value === true) return "Sim";
  if (value === false) return "Não";
  return "";
}

export function buildLeadsCsv(leads: Lead[]): string {
  const rows: string[] = [CSV_HEADERS.map(sanitizeCsvCell).join(";")];

  for (const lead of leads) {
    const cols = [
      lead.nome,
      lead.telefone,
      lead.email ?? "",
      lead.origem,
      lead.status,
      lead.empreendimento ?? "",
      formatCsvDecimalBR(lead.renda_familiar),
      formatCsvDecimalBR(lead.entrada_disponivel),
      formatCsvDecimalBR(lead.fgts),
      formatMcmv(lead.interesse_mcmv),
      lead.regiao_desejada ?? "",
      lead.tipo_imovel ?? "",
      lead.quartos !== null && lead.quartos !== undefined ? String(lead.quartos) : "",
      formatCsvDecimalBR(lead.valor_maximo),
      formatCsvDecimalBR(lead.valor_oportunidade),
      formatDateBR(lead.previsao_fechamento),
      formatDateBR(lead.proximo_contato),
      lead.credito_status,
      formatDateBR(lead.credito_data_envio),
      lead.credito_pendencia ?? "",
      lead.motivo_perda ?? "",
      formatDateBR(lead.data_reativacao),
      lead.observacoes ?? "",
      formatIsoDateBR(lead.created_at),
    ];
    rows.push(cols.map(sanitizeCsvCell).join(";"));
  }

  return `\uFEFF${rows.join("\r\n")}`;
}

export function getLeadsCsvFilename(todayRef?: Date): string {
  return `crm-leads-${getDateStringInFortaleza(todayRef)}.csv`;
}

export function downloadLeadsCsv(leads: Lead[], todayRef?: Date): void {
  const csv = buildLeadsCsv(leads);
  const filename = getLeadsCsvFilename(todayRef);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
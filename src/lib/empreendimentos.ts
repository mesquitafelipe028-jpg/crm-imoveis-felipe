import empreendimentosJson from "@/data/empreendimentos.json";

export interface Empreendimento {
  id: number;
  nome: string;
  cidade: string;
  regiao: string;
  bairro: string;
  construtora: string;
  porte: string;
  status: string;
  tipologia: string;
  area: string;
  precoMin: number | null;
  precoMax: number | null;
  rendaRef: string;
  entregaRef: string;
  endereco: string;
  linkOficial: string;
  siteConstrutora: string;
  instagramConstrutora: string;
  linkGoogle: string;
  linkInstagram: string;
  confianca: string;
  ultimaVerificacao: string;
  observacao: string;
  imagemUrl: string;
}

export const EMPREENDIMENTOS = empreendimentosJson as Empreendimento[];

export const CIDADES = [
  "Fortaleza",
  "Caucaia",
  "Itaitinga",
  "Maracanaú",
  "Eusébio",
  "Horizonte",
] as const;

export const REGIOES_FORTALEZA = ["Centro", "Norte", "Sul", "Leste", "Oeste", "Sudeste"] as const;

export const STATUS_EMPREENDIMENTO = [
  "Pré-lançamento",
  "Lançamento",
  "Em obras",
  "Pronto para morar",
  "Últimas unidades",
  "Esgotado/repasse",
  "A verificar",
] as const;

export type FaixaPreco =
  "todas" | "ate250" | "250a300" | "300a400" | "400a600" | "acima600" | "sem-preco";

export type OrdenacaoEmpreendimento =
  "relevancia" | "menor-preco" | "maior-preco" | "nome" | "bairro";

export interface FiltrosEmpreendimento {
  busca: string;
  cidade: string;
  regiao: string;
  bairro: string;
  construtora: string;
  porte: string;
  faixaPreco: FaixaPreco;
  status: string;
  ordenacao: OrdenacaoEmpreendimento;
}

export const FILTROS_INICIAIS: FiltrosEmpreendimento = {
  busca: "",
  cidade: "Todas as cidades",
  regiao: "Todas as regiões",
  bairro: "Todos os bairros",
  construtora: "Todas as construtoras",
  porte: "Todos os portes",
  faixaPreco: "todas",
  status: "Todos os status",
  ordenacao: "relevancia",
};

function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function dentroDaFaixa(preco: number | null, faixa: FaixaPreco): boolean {
  if (faixa === "todas") return true;
  if (faixa === "sem-preco") return preco === null;
  if (preco === null) return false;
  switch (faixa) {
    case "ate250":
      return preco <= 250_000;
    case "250a300":
      return preco > 250_000 && preco <= 300_000;
    case "300a400":
      return preco > 300_000 && preco <= 400_000;
    case "400a600":
      return preco > 400_000 && preco <= 600_000;
    case "acima600":
      return preco > 600_000;
  }
}

export function filtrarEmpreendimentos(
  lista: Empreendimento[],
  filtros: FiltrosEmpreendimento,
): Empreendimento[] {
  const busca = normalizar(filtros.busca);
  const filtrados = lista.filter((item) => {
    if (filtros.cidade !== "Todas as cidades" && item.cidade !== filtros.cidade) return false;
    if (filtros.regiao !== "Todas as regiões" && item.regiao !== filtros.regiao) return false;
    if (filtros.bairro !== "Todos os bairros" && item.bairro !== filtros.bairro) return false;
    if (filtros.construtora !== "Todas as construtoras" && item.construtora !== filtros.construtora)
      return false;
    if (filtros.porte !== "Todos os portes" && item.porte !== filtros.porte) return false;
    if (filtros.status !== "Todos os status" && item.status !== filtros.status) return false;
    if (!dentroDaFaixa(item.precoMin, filtros.faixaPreco)) return false;
    if (busca) {
      const texto = normalizar(
        [item.nome, item.bairro, item.cidade, item.construtora, item.endereco, item.tipologia].join(
          " ",
        ),
      );
      if (!busca.split(/\s+/).every((parte) => texto.includes(parte))) return false;
    }
    return true;
  });

  const ordenados = [...filtrados];
  switch (filtros.ordenacao) {
    case "menor-preco":
      ordenados.sort((a, b) => (a.precoMin ?? Infinity) - (b.precoMin ?? Infinity));
      break;
    case "maior-preco":
      ordenados.sort((a, b) => (b.precoMin ?? -Infinity) - (a.precoMin ?? -Infinity));
      break;
    case "nome":
      ordenados.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
      break;
    case "bairro":
      ordenados.sort(
        (a, b) =>
          a.cidade.localeCompare(b.cidade, "pt-BR") ||
          a.bairro.localeCompare(b.bairro, "pt-BR") ||
          a.nome.localeCompare(b.nome, "pt-BR"),
      );
      break;
    case "relevancia":
      break;
  }
  return ordenados;
}

export function opcoesUnicas(
  lista: Empreendimento[],
  campo: "bairro" | "construtora" | "porte",
): string[] {
  return [...new Set(lista.map((item) => item[campo]).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "pt-BR"),
  );
}

export function formatarPreco(valor: number | null): string {
  if (valor === null) return "Preço a confirmar";
  return valor.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  });
}

export function instagramHandle(url: string): string {
  const match = url.match(/instagram\.com\/([^/?#]+)/i);
  return match?.[1] ? `@${match[1]}` : "Instagram oficial";
}

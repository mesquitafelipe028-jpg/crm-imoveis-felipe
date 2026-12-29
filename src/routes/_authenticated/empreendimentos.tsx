import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Building2,
  ChevronDown,
  ExternalLink,
  Instagram,
  MapPin,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CIDADES,
  EMPREENDIMENTOS,
  FILTROS_INICIAIS,
  REGIOES_FORTALEZA,
  STATUS_EMPREENDIMENTO,
  filtrarEmpreendimentos,
  formatarPreco,
  instagramHandle,
  opcoesUnicas,
  type Empreendimento,
  type FaixaPreco,
  type FiltrosEmpreendimento,
  type OrdenacaoEmpreendimento,
} from "@/lib/empreendimentos";

export const Route = createFileRoute("/_authenticated/empreendimentos")({
  head: () => ({
    meta: [
      { title: "Empreendimentos — Meu CRM" },
      {
        name: "description",
        content:
          "Empreendimentos de Fortaleza e região metropolitana com links oficiais das construtoras.",
      },
    ],
  }),
  component: EmpreendimentosPage,
});

const POR_PAGINA = 24;

type Painel = "cidades" | "regioes" | "status" | "filtros" | null;

function EmpreendimentosPage() {
  const [filtros, setFiltros] = useState<FiltrosEmpreendimento>(FILTROS_INICIAIS);
  const [painel, setPainel] = useState<Painel>(null);
  const [visiveis, setVisiveis] = useState(POR_PAGINA);

  const resultados = useMemo(() => filtrarEmpreendimentos(EMPREENDIMENTOS, filtros), [filtros]);

  const baseBairros = useMemo(
    () =>
      EMPREENDIMENTOS.filter(
        (item) =>
          (filtros.cidade === "Todas as cidades" || item.cidade === filtros.cidade) &&
          (filtros.regiao === "Todas as regiões" || item.regiao === filtros.regiao),
      ),
    [filtros.cidade, filtros.regiao],
  );
  const bairros = useMemo(() => opcoesUnicas(baseBairros, "bairro"), [baseBairros]);
  const construtoras = useMemo(() => opcoesUnicas(EMPREENDIMENTOS, "construtora"), []);
  const portes = useMemo(() => opcoesUnicas(EMPREENDIMENTOS, "porte"), []);

  const atualizar = (patch: Partial<FiltrosEmpreendimento>) => {
    setFiltros((atual) => ({ ...atual, ...patch }));
    setVisiveis(POR_PAGINA);
  };

  const escolherCidade = (cidade: string) => {
    atualizar({
      cidade,
      regiao: "Todas as regiões",
      bairro: "Todos os bairros",
    });
    setPainel(null);
  };

  const limpar = () => {
    setFiltros(FILTROS_INICIAIS);
    setVisiveis(POR_PAGINA);
    setPainel(null);
  };

  const temFiltro =
    JSON.stringify({ ...filtros, busca: "" }) !==
      JSON.stringify({ ...FILTROS_INICIAIS, busca: "" }) || filtros.busca !== "";

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-background">
      <header className="sticky top-0 z-20 border-b border-border bg-card/95 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 backdrop-blur-xs md:px-6">
        <div className="mx-auto flex max-w-screen-2xl flex-wrap items-center gap-2">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center rounded-xl border border-border bg-background px-4 text-sm font-semibold text-foreground hover:bg-muted"
          >
            Painel
          </Link>
          <span className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground">
            Empreendimentos
          </span>
          <p className="ml-auto text-sm font-medium text-muted-foreground">
            {resultados.length} de {EMPREENDIMENTOS.length}
          </p>
        </div>
      </header>

      <main className="mx-auto w-full max-w-screen-2xl flex-1 px-4 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:px-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
              Empreendimentos
            </h1>
            <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
              Fortaleza, Caucaia, Itaitinga, Maracanaú, Eusébio e Horizonte. Preço é referência
              inicial, a confirmar na tabela da construtora. Links apontam para a construtora, não
              para portal ou corretor.
            </p>
          </div>
          <p className="text-xs text-muted-foreground">
            Base verificada em 29/12/2026 · edição pela página ainda não disponível
          </p>
        </div>

        <div className="relative mt-4">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={filtros.busca}
            onChange={(e) => atualizar({ busca: e.target.value })}
            placeholder="Buscar empreendimento, bairro ou construtora"
            aria-label="Buscar empreendimento, bairro ou construtora"
            className="min-h-11 w-full rounded-xl border border-input bg-card py-2 pr-11 pl-9 text-base text-foreground outline-none focus:border-gold focus:ring-2 focus:ring-gold/25 sm:text-sm"
          />
          {filtros.busca && (
            <Button
              variant="ghost"
              type="button"
              onClick={() => atualizar({ busca: "" })}
              aria-label="Limpar busca"
              className="absolute top-1/2 right-1 inline-flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" />
            </Button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <BotaoPainel
            rotulo={filtros.cidade}
            aberto={painel === "cidades"}
            onClick={() => setPainel(painel === "cidades" ? null : "cidades")}
          />
          {filtros.cidade === "Fortaleza" && (
            <BotaoPainel
              rotulo={filtros.regiao === "Todas as regiões" ? "Regiões" : filtros.regiao}
              aberto={painel === "regioes"}
              onClick={() => setPainel(painel === "regioes" ? null : "regioes")}
            />
          )}
          <BotaoPainel
            rotulo={filtros.status === "Todos os status" ? "Status" : filtros.status}
            aberto={painel === "status"}
            onClick={() => setPainel(painel === "status" ? null : "status")}
          />
          <BotaoPainel
            rotulo="Filtros"
            aberto={painel === "filtros"}
            onClick={() => setPainel(painel === "filtros" ? null : "filtros")}
            icone={<SlidersHorizontal className="size-4 text-gold" />}
          />
          {temFiltro && (
            <Button
              variant="ghost"
              type="button"
              onClick={limpar}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground hover:bg-muted"
            >
              <X className="size-4" />
              Limpar
            </Button>
          )}
        </div>

        {painel === "cidades" && (
          <PainelGrade
            opcoes={["Todas as cidades", ...CIDADES]}
            selecionada={filtros.cidade}
            onEscolher={escolherCidade}
            contagem={(opcao) =>
              opcao === "Todas as cidades"
                ? EMPREENDIMENTOS.length
                : EMPREENDIMENTOS.filter((item) => item.cidade === opcao).length
            }
          />
        )}
        {painel === "regioes" && filtros.cidade === "Fortaleza" && (
          <PainelGrade
            opcoes={["Todas as regiões", ...REGIOES_FORTALEZA]}
            selecionada={filtros.regiao}
            onEscolher={(regiao) => {
              atualizar({ regiao, bairro: "Todos os bairros" });
              setPainel(null);
            }}
            contagem={(opcao) =>
              opcao === "Todas as regiões"
                ? EMPREENDIMENTOS.filter((item) => item.cidade === "Fortaleza").length
                : EMPREENDIMENTOS.filter((item) => item.regiao === opcao).length
            }
          />
        )}
        {painel === "status" && (
          <PainelGrade
            opcoes={["Todos os status", ...STATUS_EMPREENDIMENTO]}
            selecionada={filtros.status}
            onEscolher={(status) => {
              atualizar({ status });
              setPainel(null);
            }}
            contagem={(opcao) =>
              opcao === "Todos os status"
                ? EMPREENDIMENTOS.length
                : EMPREENDIMENTOS.filter((item) => item.status === opcao).length
            }
          />
        )}
        {painel === "filtros" && (
          <div className="mt-3 grid grid-cols-1 gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-3">
            <CampoSelect
              rotulo="Bairro"
              valor={filtros.bairro}
              opcoes={["Todos os bairros", ...bairros]}
              onChange={(bairro) => atualizar({ bairro })}
            />
            <CampoSelect
              rotulo="Construtora"
              valor={filtros.construtora}
              opcoes={["Todas as construtoras", ...construtoras]}
              onChange={(construtora) => atualizar({ construtora })}
            />
            <CampoSelect
              rotulo="Porte da construtora"
              valor={filtros.porte}
              opcoes={["Todos os portes", ...portes]}
              onChange={(porte) => atualizar({ porte })}
            />
            <label className="block min-w-0">
              <span className="mb-1 block text-xs font-semibold text-muted-foreground">
                Faixa de preço de referência
              </span>
              <select
                value={filtros.faixaPreco}
                onChange={(e) => atualizar({ faixaPreco: e.target.value as FaixaPreco })}
                className="min-h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none focus:border-gold focus:ring-2 focus:ring-gold/25"
              >
                <option value="todas">Todas as faixas</option>
                <option value="ate250">Até R$ 250 mil</option>
                <option value="250a300">R$ 250 mil a R$ 300 mil</option>
                <option value="300a400">R$ 300 mil a R$ 400 mil</option>
                <option value="400a600">R$ 400 mil a R$ 600 mil</option>
                <option value="acima600">Acima de R$ 600 mil</option>
                <option value="sem-preco">Sem preço localizado</option>
              </select>
            </label>
            <label className="block min-w-0">
              <span className="mb-1 block text-xs font-semibold text-muted-foreground">
                Ordenar por
              </span>
              <select
                value={filtros.ordenacao}
                onChange={(e) =>
                  atualizar({ ordenacao: e.target.value as OrdenacaoEmpreendimento })
                }
                className="min-h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none focus:border-gold focus:ring-2 focus:ring-gold/25"
              >
                <option value="relevancia">Ordem da base</option>
                <option value="menor-preco">Menor preço</option>
                <option value="maior-preco">Maior preço</option>
                <option value="nome">Nome</option>
                <option value="bairro">Cidade e bairro</option>
              </select>
            </label>
          </div>
        )}

        {resultados.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-border bg-card p-6 text-center">
            <Building2 className="mx-auto size-8 text-gold" />
            <p className="mt-2 font-semibold text-foreground">
              Nenhum empreendimento com esses filtros.
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Limpa um filtro ou troca a cidade para ver mais opções.
            </p>
            <Button
              type="button"
              onClick={limpar}
              className="mt-4 min-h-11 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:opacity-95"
            >
              Limpar filtros
            </Button>
          </div>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {resultados.slice(0, visiveis).map((item) => (
                <CardEmpreendimento key={item.id} item={item} />
              ))}
            </div>
            {visiveis < resultados.length && (
              <div className="mt-6 text-center">
                <Button
                  type="button"
                  onClick={() => setVisiveis((atual) => atual + POR_PAGINA)}
                  className="min-h-11 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground hover:opacity-95"
                >
                  Mostrar mais ({resultados.length - visiveis} restantes)
                </Button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function BotaoPainel({
  rotulo,
  aberto,
  onClick,
  icone,
}: {
  rotulo: string;
  aberto: boolean;
  onClick: () => void;
  icone?: React.ReactNode;
}) {
  return (
    <Button
      variant="ghost"
      type="button"
      aria-expanded={aberto}
      onClick={onClick}
      className={`inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-xl px-4 text-sm font-semibold ${
        aberto
          ? "bg-primary text-primary-foreground"
          : "border border-border bg-card text-foreground hover:bg-muted"
      }`}
    >
      {icone}
      <span className="truncate">{rotulo}</span>
      <ChevronDown
        className={`size-4 shrink-0 transition-transform ${aberto ? "rotate-180" : ""}`}
      />
    </Button>
  );
}

function PainelGrade({
  opcoes,
  selecionada,
  onEscolher,
  contagem,
}: {
  opcoes: string[];
  selecionada: string;
  onEscolher: (opcao: string) => void;
  contagem: (opcao: string) => number;
}) {
  return (
    <div className="mt-3 grid grid-cols-2 gap-2 rounded-2xl border border-border bg-card p-3 sm:grid-cols-3 lg:grid-cols-4">
      {opcoes.map((opcao) => (
        <Button
          key={opcao}
          variant="ghost"
          type="button"
          aria-pressed={selecionada === opcao}
          onClick={() => onEscolher(opcao)}
          className={`inline-flex min-h-11 min-w-0 items-center justify-between gap-2 rounded-xl px-3 text-left text-sm font-semibold ${
            selecionada === opcao
              ? "bg-primary text-primary-foreground"
              : "border border-border bg-background text-foreground hover:bg-muted"
          }`}
        >
          <span className="min-w-0 truncate">{opcao}</span>
          <span
            className={`shrink-0 rounded-full px-1.5 py-0.5 text-xs leading-none font-bold ${
              selecionada === opcao
                ? "bg-primary-foreground/20 text-primary-foreground"
                : "bg-muted text-muted-foreground"
            }`}
          >
            {contagem(opcao)}
          </span>
        </Button>
      ))}
    </div>
  );
}

function CampoSelect({
  rotulo,
  valor,
  opcoes,
  onChange,
}: {
  rotulo: string;
  valor: string;
  opcoes: string[];
  onChange: (valor: string) => void;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-xs font-semibold text-muted-foreground">{rotulo}</span>
      <select
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none focus:border-gold focus:ring-2 focus:ring-gold/25"
      >
        {opcoes.map((opcao) => (
          <option key={opcao} value={opcao}>
            {opcao}
          </option>
        ))}
      </select>
    </label>
  );
}

function CardEmpreendimento({ item }: { item: Empreendimento }) {
  const local = [item.bairro, item.cidade].filter(Boolean).join(" · ");
  const semCanalOficial = !item.linkOficial && !item.siteConstrutora && !item.instagramConstrutora;

  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
      <div className="relative aspect-[16/9] bg-primary">
        <div className="absolute inset-0 bg-gradient-to-br from-primary via-primary to-gold/70" />
        <div className="relative flex h-full flex-col justify-end p-4">
          <span className="mb-auto inline-flex w-fit max-w-full rounded-full bg-gold px-2.5 py-1 text-xs font-bold text-primary">
            {item.status}
          </span>
          <h2 className="font-display text-xl leading-tight font-bold break-words text-primary-foreground">
            {item.nome}
          </h2>
          <p className="mt-1 flex items-center gap-1 text-sm font-medium text-primary-foreground/90">
            <MapPin className="size-3.5 shrink-0 text-gold" />
            <span className="min-w-0 truncate">
              {local}
              {item.regiao ? ` · Região ${item.regiao}` : ""}
            </span>
          </p>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <p className="text-sm font-semibold text-foreground">
          {item.construtora}
          <span className="font-medium text-muted-foreground"> · {item.porte}</span>
        </p>
        {(item.tipologia || item.area) && (
          <p className="mt-1 text-sm text-muted-foreground">
            {[item.tipologia, item.area].filter(Boolean).join(" · ")}
          </p>
        )}

        <p className="mt-3 font-display text-xl font-bold text-primary">
          {item.precoMin !== null
            ? `A partir de ${formatarPreco(item.precoMin)}`
            : formatarPreco(null)}
        </p>
        <p className="text-xs text-muted-foreground">
          Valor de referência, a confirmar na tabela da construtora.
          {item.precoMax !== null && item.precoMax !== item.precoMin
            ? ` Faixa localizada até ${formatarPreco(item.precoMax)}.`
            : ""}
        </p>

        {(item.rendaRef || item.entregaRef) && (
          <dl className="mt-3 grid grid-cols-1 gap-1 text-sm">
            {item.rendaRef && (
              <div className="flex flex-wrap gap-x-2">
                <dt className="font-semibold text-foreground">Renda de referência:</dt>
                <dd className="text-muted-foreground">{item.rendaRef}</dd>
              </div>
            )}
            {item.entregaRef && (
              <div className="flex flex-wrap gap-x-2">
                <dt className="font-semibold text-foreground">Entrega de referência:</dt>
                <dd className="text-muted-foreground">{item.entregaRef}</dd>
              </div>
            )}
          </dl>
        )}

        {semCanalOficial ? (
          <p className="mt-3 rounded-xl bg-gold-soft px-3 py-2 text-xs font-medium text-foreground">
            Sem canal oficial da construtora localizado.
          </p>
        ) : !item.linkOficial ? (
          <p className="mt-3 rounded-xl bg-gold-soft px-3 py-2 text-xs font-medium text-foreground">
            Sem página oficial do empreendimento localizada; usa o canal oficial da construtora.
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap gap-2">
          {item.linkOficial && (
            <a
              href={item.linkOficial}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-95"
            >
              Página oficial
              <ExternalLink className="size-3.5" />
            </a>
          )}
          {item.siteConstrutora && (
            <a
              href={item.siteConstrutora}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-background px-4 text-sm font-semibold text-foreground hover:bg-muted"
            >
              Site da construtora
              <ExternalLink className="size-3.5 text-gold" />
            </a>
          )}
          {item.instagramConstrutora && (
            <a
              href={item.instagramConstrutora}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-xl border border-border bg-background px-4 text-sm font-semibold text-foreground hover:bg-muted"
            >
              <Instagram className="size-4 shrink-0 text-gold" />
              <span className="truncate">{instagramHandle(item.instagramConstrutora)}</span>
            </a>
          )}
        </div>

        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium">
          <a
            href={item.linkGoogle}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-8 items-center text-muted-foreground underline decoration-gold/60 underline-offset-4 hover:text-foreground"
          >
            Buscar no Google
          </a>
          <a
            href={item.linkInstagram}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-8 items-center text-muted-foreground underline decoration-gold/60 underline-offset-4 hover:text-foreground"
          >
            Buscar no Instagram
          </a>
        </div>

        <details className="mt-3 border-t border-border pt-3 text-sm">
          <summary className="min-h-8 cursor-pointer font-semibold text-foreground">
            Detalhes e observações
          </summary>
          <div className="mt-2 space-y-1.5 text-muted-foreground">
            {item.endereco && <p>Endereço de referência: {item.endereco}</p>}
            <p>{item.observacao}</p>
            <p>
              Confiança: {item.confianca} · Última verificação: {item.ultimaVerificacao}
            </p>
          </div>
        </details>
      </div>
    </article>
  );
}

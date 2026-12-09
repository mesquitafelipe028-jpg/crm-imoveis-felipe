import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  GARAGE_OPTIONS,
  INCOME_TYPES,
  LEAD_ORIGINS,
  PROPERTY_CONDITIONS,
  PROPERTY_FEATURES,
  PROPERTY_TYPE_OPTIONS,
  formatDateTimeBR,
  maskCurrencyBRLInput,
  maskPhoneBRInput,
} from "@/lib/crm-types";

export type TriState = "sim" | "nao" | "nao_informado";

export function toTriState(val: boolean | null | undefined): TriState {
  if (val === true) return "sim";
  if (val === false) return "nao";
  return "nao_informado";
}

export function fromTriState(val: TriState): boolean | null {
  if (val === "sim") return true;
  if (val === "nao") return false;
  return null;
}

const inputCls =
  "min-h-11 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm";
const labelCls = "mb-1 block text-xs font-semibold text-muted-foreground";

function TriStateButtons({
  label,
  value,
  onChange,
}: {
  label: string;
  value: TriState;
  onChange: (next: TriState) => void;
}) {
  const opts: { id: TriState; text: string }[] = [
    { id: "sim", text: "Sim" },
    { id: "nao", text: "Não" },
    { id: "nao_informado", text: "Não informado" },
  ];
  return (
    <div>
      <span className={labelCls}>{label}</span>
      <div className="grid grid-cols-3 gap-1.5">
        {opts.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`min-h-11 rounded-xl border px-2 text-xs font-semibold transition-colors ${
              value === opt.id
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background text-foreground hover:bg-muted"
            }`}
          >
            {opt.text}
          </button>
        ))}
      </div>
    </div>
  );
}

export interface PersonalTabProps {
  nome: string;
  setNome: (v: string) => void;
  telefone: string;
  setTelefone: (v: string) => void;
  email: string;
  setEmail: (v: string) => void;
  profissao: string;
  setProfissao: (v: string) => void;
  origem: string;
  setOrigem: (v: string) => void;
  cidade: string;
  setCidade: (v: string) => void;
  bairro: string;
  setBairro: (v: string) => void;
  createdAt: string;
}

export function PersonalDataTab(p: PersonalTabProps) {
  const originList = LEAD_ORIGINS.includes(p.origem as (typeof LEAD_ORIGINS)[number])
    ? [...LEAD_ORIGINS]
    : [p.origem, ...LEAD_ORIGINS];

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-xs">
      <h2 className="text-lg font-bold text-foreground">Dados pessoais</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="lead-nome" className={labelCls}>Nome completo *</label>
          <input id="lead-nome" type="text" required value={p.nome} onChange={(e) => p.setNome(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label htmlFor="lead-telefone" className={labelCls}>WhatsApp *</label>
          <input id="lead-telefone" type="tel" inputMode="tel" autoComplete="tel" required value={p.telefone} onChange={(e) => p.setTelefone(maskPhoneBRInput(e.target.value))} placeholder="(85) 99999-9999" className={inputCls} />
        </div>
        <div>
          <label htmlFor="lead-email" className={labelCls}>E-mail</label>
          <input id="lead-email" type="email" value={p.email} onChange={(e) => p.setEmail(e.target.value)} placeholder="cliente@email.com" className={inputCls} />
        </div>
        <div>
          <label htmlFor="lead-profissao" className={labelCls}>Profissão</label>
          <input id="lead-profissao" type="text" value={p.profissao} onChange={(e) => p.setProfissao(e.target.value)} placeholder="Ex.: Analista, Autônomo, Professor" className={inputCls} />
        </div>
        <div>
          <label htmlFor="lead-origem" className={labelCls}>Origem do lead *</label>
          <select id="lead-origem" value={p.origem} onChange={(e) => p.setOrigem(e.target.value)} className={inputCls}>
            {originList.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="lead-cidade" className={labelCls}>Cidade onde mora</label>
          <input id="lead-cidade" type="text" value={p.cidade} onChange={(e) => p.setCidade(e.target.value)} placeholder="Ex.: Fortaleza" className={inputCls} />
        </div>
        <div>
          <label htmlFor="lead-bairro" className={labelCls}>Bairro onde mora</label>
          <input id="lead-bairro" type="text" value={p.bairro} onChange={(e) => p.setBairro(e.target.value)} placeholder="Ex.: Messejana" className={inputCls} />
        </div>
        <div className="sm:col-span-2">
          <span className={labelCls}>Data de cadastro (automática)</span>
          <p className="rounded-xl border border-border bg-muted/40 px-3.5 py-2.5 text-sm font-medium text-muted-foreground">
            {formatDateTimeBR(p.createdAt)}
          </p>
        </div>
      </div>
    </section>
  );
}

export interface FinancialTabProps {
  rendaFamiliar: string;
  setRendaFamiliar: (v: string) => void;
  composicaoRenda: string;
  setComposicaoRenda: (v: string) => void;
  tipoRenda: string;
  setTipoRenda: (v: string) => void;
  tempoTrabalho: string;
  setTempoTrabalho: (v: string) => void;
  possuiFgts: TriState;
  setPossuiFgts: (v: TriState) => void;
  fgts: string;
  setFgts: (v: string) => void;
  possuiEntrada: TriState;
  setPossuiEntrada: (v: TriState) => void;
  entradaDisponivel: string;
  setEntradaDisponivel: (v: string) => void;
  possuiDependentes: TriState;
  setPossuiDependentes: (v: TriState) => void;
  possuiImovelNome: TriState;
  setPossuiImovelNome: (v: TriState) => void;
  interesseMcmv: TriState;
  setInteresseMcmv: (v: TriState) => void;
}

export function FinancialProfileTab(p: FinancialTabProps) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-xs">
      <h2 className="text-lg font-bold text-foreground">Perfil financeiro</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="lead-renda" className={labelCls}>Renda familiar mensal</label>
          <input id="lead-renda" type="text" inputMode="numeric" value={p.rendaFamiliar} onChange={(e) => p.setRendaFamiliar(maskCurrencyBRLInput(e.target.value))} placeholder="R$ 0,00" className={inputCls} />
        </div>
        <div>
          <label htmlFor="lead-composicao" className={labelCls}>Composição da renda</label>
          <input id="lead-composicao" type="text" value={p.composicaoRenda} onChange={(e) => p.setComposicaoRenda(e.target.value)} placeholder="Ex.: Individual, Casal, Com pais" className={inputCls} />
        </div>
        <div>
          <label htmlFor="lead-tipo-renda" className={labelCls}>Tipo de renda</label>
          <select id="lead-tipo-renda" value={p.tipoRenda} onChange={(e) => p.setTipoRenda(e.target.value)} className={inputCls}>
            <option value="">Selecione...</option>
            {INCOME_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="lead-tempo-trabalho" className={labelCls}>Tempo de trabalho</label>
          <input id="lead-tempo-trabalho" type="text" value={p.tempoTrabalho} onChange={(e) => p.setTempoTrabalho(e.target.value)} placeholder="Ex.: 3 anos" className={inputCls} />
        </div>
        <TriStateButtons label="Possui FGTS?" value={p.possuiFgts} onChange={p.setPossuiFgts} />
        <div>
          <label htmlFor="lead-fgts" className={labelCls}>Saldo do FGTS</label>
          <input id="lead-fgts" type="text" inputMode="numeric" value={p.fgts} onChange={(e) => p.setFgts(maskCurrencyBRLInput(e.target.value))} placeholder="R$ 0,00" className={inputCls} />
        </div>
        <TriStateButtons label="Possui entrada?" value={p.possuiEntrada} onChange={p.setPossuiEntrada} />
        <div>
          <label htmlFor="lead-entrada" className={labelCls}>Valor disponível para entrada</label>
          <input id="lead-entrada" type="text" inputMode="numeric" value={p.entradaDisponivel} onChange={(e) => p.setEntradaDisponivel(maskCurrencyBRLInput(e.target.value))} placeholder="R$ 0,00" className={inputCls} />
        </div>
        <TriStateButtons label="Possui dependentes?" value={p.possuiDependentes} onChange={p.setPossuiDependentes} />
        <TriStateButtons label="Possui imóvel no nome?" value={p.possuiImovelNome} onChange={p.setPossuiImovelNome} />
        <div className="sm:col-span-2">
          <TriStateButtons label="Interesse no Minha Casa Minha Vida?" value={p.interesseMcmv} onChange={p.setInteresseMcmv} />
        </div>
      </div>
    </section>
  );
}

export interface PropertyTabProps {
  tiposImovel: string[];
  setTiposImovel: (v: string[]) => void;
  regiaoDesejada: string;
  setRegiaoDesejada: (v: string) => void;
  bairrosDesejados: string;
  setBairrosDesejados: (v: string) => void;
  quartos: string;
  setQuartos: (v: string) => void;
  valorMinimo: string;
  setValorMinimo: (v: string) => void;
  valorMaximo: string;
  setValorMaximo: (v: string) => void;
  situacaoImovel: string;
  setSituacaoImovel: (v: string) => void;
  vagaGaragem: string;
  setVagaGaragem: (v: string) => void;
  caracteristicas: string[];
  setCaracteristicas: (v: string[]) => void;
  empreendimentosApresentados: string[];
  setEmpreendimentosApresentados: (v: string[]) => void;
}

export function PropertyPreferencesTab(p: PropertyTabProps) {
  const [novoEmpreendimento, setNovoEmpreendimento] = useState("");

  function toggleArrayItem(list: string[], value: string, setter: (next: string[]) => void) {
    setter(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  }

  function handleAddEmpreendimento() {
    const clean = novoEmpreendimento.trim();
    if (!clean) return;
    if (!p.empreendimentosApresentados.includes(clean)) {
      p.setEmpreendimentosApresentados([...p.empreendimentosApresentados, clean]);
    }
    setNovoEmpreendimento("");
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-xs">
      <h2 className="text-lg font-bold text-foreground">Imóvel desejado</h2>
      <div className="mt-4 space-y-4">
        <div>
          <span className={labelCls}>Tipo de imóvel (múltipla seleção)</span>
          <div className="flex flex-wrap gap-2">
            {PROPERTY_TYPE_OPTIONS.map((opt) => {
              const active = p.tiposImovel.includes(opt);
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => toggleArrayItem(p.tiposImovel, opt, p.setTiposImovel)}
                  className={`min-h-11 rounded-xl border px-3.5 text-sm font-semibold transition-colors ${
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-foreground hover:bg-muted"
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="lead-regiao" className={labelCls}>Região de interesse</label>
            <input id="lead-regiao" type="text" value={p.regiaoDesejada} onChange={(e) => p.setRegiaoDesejada(e.target.value)} placeholder="Ex.: Zona Sul, Eusébio" className={inputCls} />
          </div>
          <div>
            <label htmlFor="lead-bairros" className={labelCls}>Bairros desejados</label>
            <input id="lead-bairros" type="text" value={p.bairrosDesejados} onChange={(e) => p.setBairrosDesejados(e.target.value)} placeholder="Ex.: Aldeota, Cocó, Passaré" className={inputCls} />
          </div>
          <div>
            <label htmlFor="lead-quartos" className={labelCls}>Quantidade de quartos</label>
            <input id="lead-quartos" type="number" min={1} max={10} value={p.quartos} onChange={(e) => p.setQuartos(e.target.value)} placeholder="Ex.: 2" className={inputCls} />
          </div>
          <div>
            <label htmlFor="lead-garagem" className={labelCls}>Vaga de garagem</label>
            <select id="lead-garagem" value={p.vagaGaragem} onChange={(e) => p.setVagaGaragem(e.target.value)} className={inputCls}>
              <option value="">Selecione...</option>
              {GARAGE_OPTIONS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="lead-valor-min" className={labelCls}>Faixa de valor — mínimo</label>
            <input id="lead-valor-min" type="text" inputMode="numeric" value={p.valorMinimo} onChange={(e) => p.setValorMinimo(maskCurrencyBRLInput(e.target.value))} placeholder="R$ 0,00" className={inputCls} />
          </div>
          <div>
            <label htmlFor="lead-valor-max" className={labelCls}>Faixa de valor — máximo</label>
            <input id="lead-valor-max" type="text" inputMode="numeric" value={p.valorMaximo} onChange={(e) => p.setValorMaximo(maskCurrencyBRLInput(e.target.value))} placeholder="R$ 0,00" className={inputCls} />
          </div>
          <div className="sm:col-span-2">
            <span className={labelCls}>Pronto ou na planta</span>
            <div className="grid grid-cols-3 gap-2">
              {PROPERTY_CONDITIONS.map((cond) => (
                <button
                  key={cond}
                  type="button"
                  onClick={() => p.setSituacaoImovel(p.situacaoImovel === cond ? "" : cond)}
                  className={`min-h-11 rounded-xl border px-3 text-xs font-semibold transition-colors ${
                    p.situacaoImovel === cond
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-foreground hover:bg-muted"
                  }`}
                >
                  {cond}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <span className={labelCls}>Características desejadas (múltipla seleção)</span>
          <div className="flex flex-wrap gap-2">
            {PROPERTY_FEATURES.map((feat) => {
              const active = p.caracteristicas.includes(feat);
              return (
                <button
                  key={feat}
                  type="button"
                  onClick={() => toggleArrayItem(p.caracteristicas, feat, p.setCaracteristicas)}
                  className={`min-h-11 rounded-xl border px-3 text-xs font-semibold transition-colors ${
                    active
                      ? "border-gold bg-gold-soft text-foreground"
                      : "border-border bg-background text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {feat}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label htmlFor="novo-emp" className={labelCls}>Empreendimentos apresentados</label>
          <div className="flex gap-2">
            <input
              id="novo-emp"
              type="text"
              value={novoEmpreendimento}
              onChange={(e) => setNovoEmpreendimento(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddEmpreendimento();
                }
              }}
              placeholder="Nome do empreendimento..."
              className={inputCls}
            />
            <Button
              variant="ghost"
              type="button"
              onClick={handleAddEmpreendimento}
              className="min-h-11 shrink-0 rounded-xl border border-border bg-background px-3.5 text-sm font-semibold text-foreground hover:bg-muted"
            >
              <Plus className="mr-1 size-4" />
              Adicionar
            </Button>
          </div>
          {p.empreendimentosApresentados.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-2">
              {p.empreendimentosApresentados.map((emp) => (
                <span
                  key={emp}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-3 py-1 text-xs font-semibold text-foreground"
                >
                  {emp}
                  <button
                    type="button"
                    aria-label={`Remover ${emp}`}
                    onClick={() =>
                      p.setEmpreendimentosApresentados(
                        p.empreendimentosApresentados.filter((item) => item !== emp),
                      )
                    }
                    className="rounded-full p-0.5 text-muted-foreground hover:text-destructive"
                  >
                    <X className="size-3.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
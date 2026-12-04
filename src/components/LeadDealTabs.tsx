import {
  CREDIT_STATUSES,
  LEAD_STATUSES,
  LEAD_TEMPERATURES,
  LOSS_REASONS,
  isCreditReadOnlyForStatus,
  maskCurrencyBRLInput,
  type CreditStatus,
  type LeadStatus,
  type LeadTemperature,
} from "@/lib/crm-types";

const inputCls =
  "min-h-11 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm";
const labelCls = "mb-1 block text-xs font-semibold text-muted-foreground";

export interface NegotiationTabProps {
  status: LeadStatus;
  onStatusChange: (next: LeadStatus) => void;
  valorOportunidade: string;
  setValorOportunidade: (v: string) => void;
  empreendimento: string;
  setEmpreendimento: (v: string) => void;
  valorImovel: string;
  setValorImovel: (v: string) => void;
  entradaEstimada: string;
  setEntradaEstimada: (v: string) => void;
  valorFinanciadoEstimado: string;
  setValorFinanciadoEstimado: (v: string) => void;
  previsaoFechamento: string;
  setPrevisaoFechamento: (v: string) => void;
  proximoContato: string;
  setProximoContato: (v: string) => void;
  temperatura: LeadTemperature | "";
  setTemperatura: (v: LeadTemperature | "") => void;
  motivoPerda: string;
  setMotivoPerda: (v: string) => void;
  dataReativacao: string;
  setDataReativacao: (v: string) => void;
  observacoes: string;
  setObservacoes: (v: string) => void;
}

export function NegotiationTab(p: NegotiationTabProps) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-xs">
      <h2 className="text-lg font-bold text-foreground">Negociação</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="lead-status" className={labelCls}>Etapa do funil</label>
          <select id="lead-status" value={p.status} onChange={(e) => p.onStatusChange(e.target.value as LeadStatus)} className={inputCls}>
            {LEAD_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <span className={labelCls}>Temperatura do lead</span>
          <div className="grid grid-cols-3 gap-1.5">
            {LEAD_TEMPERATURES.map((temp) => (
              <button
                key={temp}
                type="button"
                onClick={() => p.setTemperatura(p.temperatura === temp ? "" : temp)}
                className={`min-h-11 rounded-xl border text-xs font-semibold transition-colors ${
                  p.temperatura === temp
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-foreground hover:bg-muted"
                }`}
              >
                {temp}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label htmlFor="lead-empreendimento" className={labelCls}>Empreendimento de interesse</label>
          <input id="lead-empreendimento" type="text" value={p.empreendimento} onChange={(e) => p.setEmpreendimento(e.target.value)} placeholder="Ex.: Residencial Parque Verde" className={inputCls} />
        </div>
        <div>
          <label htmlFor="lead-valor-oportunidade" className={labelCls}>Valor da oportunidade</label>
          <input id="lead-valor-oportunidade" type="text" inputMode="numeric" value={p.valorOportunidade} onChange={(e) => p.setValorOportunidade(maskCurrencyBRLInput(e.target.value))} placeholder="R$ 0,00" className={inputCls} />
        </div>
        <div>
          <label htmlFor="lead-valor-imovel" className={labelCls}>Valor do imóvel</label>
          <input id="lead-valor-imovel" type="text" inputMode="numeric" value={p.valorImovel} onChange={(e) => p.setValorImovel(maskCurrencyBRLInput(e.target.value))} placeholder="R$ 0,00" className={inputCls} />
        </div>
        <div>
          <label htmlFor="lead-entrada-estimada" className={labelCls}>Entrada estimada</label>
          <input id="lead-entrada-estimada" type="text" inputMode="numeric" value={p.entradaEstimada} onChange={(e) => p.setEntradaEstimada(maskCurrencyBRLInput(e.target.value))} placeholder="R$ 0,00" className={inputCls} />
        </div>
        <div>
          <label htmlFor="lead-valor-financiado" className={labelCls}>Valor financiado estimado</label>
          <input id="lead-valor-financiado" type="text" inputMode="numeric" value={p.valorFinanciadoEstimado} onChange={(e) => p.setValorFinanciadoEstimado(maskCurrencyBRLInput(e.target.value))} placeholder="R$ 0,00" className={inputCls} />
        </div>
        <div>
          <label htmlFor="lead-previsao" className={labelCls}>Previsão de fechamento</label>
          <input id="lead-previsao" type="date" value={p.previsaoFechamento} onChange={(e) => p.setPrevisaoFechamento(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label htmlFor="lead-proximo-contato" className={labelCls}>Próximo contato</label>
          <input id="lead-proximo-contato" type="date" value={p.proximoContato} onChange={(e) => p.setProximoContato(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label htmlFor="lead-reativacao" className={labelCls}>Data de reativação (Remarketing)</label>
          <input id="lead-reativacao" type="date" value={p.dataReativacao} onChange={(e) => p.setDataReativacao(e.target.value)} className={inputCls} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="lead-motivo-perda" className={labelCls}>
            Motivo da perda {p.status === "Sem interesse" ? "*" : "(quando aplicável)"}
          </label>
          <select id="lead-motivo-perda" value={p.motivoPerda} onChange={(e) => p.setMotivoPerda(e.target.value)} className={inputCls}>
            <option value="">Nenhum</option>
            {LOSS_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="lead-obs" className={labelCls}>Observações gerais</label>
          <textarea id="lead-obs" rows={3} maxLength={2000} value={p.observacoes} onChange={(e) => p.setObservacoes(e.target.value)} placeholder="Anotações sobre a negociação..." className={inputCls} />
        </div>
      </div>
    </section>
  );
}

export interface CreditTabProps {
  leadStatus: LeadStatus;
  creditoStatus: CreditStatus;
  onCreditStatusChange: (next: CreditStatus) => void;
  creditoBanco: string;
  setCreditoBanco: (v: string) => void;
  creditoDataEnvio: string;
  setCreditoDataEnvio: (v: string) => void;
  creditoPendencia: string;
  setCreditoPendencia: (v: string) => void;
  creditoResultado: string;
  setCreditoResultado: (v: string) => void;
  creditoValorAprovado: string;
  setCreditoValorAprovado: (v: string) => void;
  creditoObservacoes: string;
  setCreditoObservacoes: (v: string) => void;
}

export function CreditAnalysisTab(p: CreditTabProps) {
  const readOnly = isCreditReadOnlyForStatus(p.leadStatus);
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-foreground">Análise de crédito</h2>
        {readOnly && (
          <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
            Somente leitura (Venda realizada)
          </span>
        )}
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="credito-status" className={labelCls}>Situação do crédito</label>
          <select
            id="credito-status"
            disabled={readOnly}
            value={p.creditoStatus}
            onChange={(e) => p.onCreditStatusChange(e.target.value as CreditStatus)}
            className={inputCls}
          >
            {CREDIT_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="credito-banco" className={labelCls}>Banco responsável</label>
          <input id="credito-banco" type="text" disabled={readOnly} value={p.creditoBanco} onChange={(e) => p.setCreditoBanco(e.target.value)} placeholder="Ex.: Caixa Econômica, Itaú, Bradesco" className={inputCls} />
        </div>
        <div>
          <label htmlFor="credito-envio" className={labelCls}>Data de envio da análise</label>
          <input id="credito-envio" type="date" disabled={readOnly} value={p.creditoDataEnvio} onChange={(e) => p.setCreditoDataEnvio(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label htmlFor="credito-valor-aprovado" className={labelCls}>Valor aprovado</label>
          <input id="credito-valor-aprovado" type="text" inputMode="numeric" disabled={readOnly} value={p.creditoValorAprovado} onChange={(e) => p.setCreditoValorAprovado(maskCurrencyBRLInput(e.target.value))} placeholder="R$ 0,00" className={inputCls} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="credito-resultado" className={labelCls}>Resultado da análise</label>
          <input id="credito-resultado" type="text" disabled={readOnly} value={p.creditoResultado} onChange={(e) => p.setCreditoResultado(e.target.value)} placeholder="Ex.: Aprovado com subsídio / Condicionado à quitação de pendência" className={inputCls} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="credito-pendencia" className={labelCls}>Pendências</label>
          <textarea id="credito-pendencia" rows={2} maxLength={1000} disabled={readOnly} value={p.creditoPendencia} onChange={(e) => p.setCreditoPendencia(e.target.value)} placeholder="Descreva pendências apontadas pelo correspondente ou banco..." className={inputCls} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="credito-obs" className={labelCls}>Observações</label>
          <textarea id="credito-obs" rows={3} maxLength={2000} disabled={readOnly} value={p.creditoObservacoes} onChange={(e) => p.setCreditoObservacoes(e.target.value)} placeholder="Detalhes adicionais da análise de crédito..." className={inputCls} />
        </div>
      </div>
    </section>
  );
}
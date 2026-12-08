export const NOME_STATUS_PEDIDO: Record<string, string> = { aguardando_pagamento: "Aguardando pagamento", pago: "Pago", enviado: "Enviado", entregue: "Entregue", cancelado: "Cancelado" };
export const NOME_STATUS_CURTO: Record<string, string> = { aguardando_pagamento: "Aguardando", pago: "Pago", enviado: "Enviado", entregue: "Entregue", cancelado: "Cancelado" };
export const NOME_ENTREGA: Record<string, string> = { retirada: "Retirada", uber: "Uber", pac: "Correios PAC", sedex: "Correios SEDEX" };
export const NOME_STATUS_PECA: Record<string, string> = { ativo: "Disponível", esgotado: "Esgotado", oculto: "Oculto" };
export const dataCurta = (s: string) => new Date(s).toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).replace(".", "");

// Garantia: começa na entrega; se foi enviado e ninguém marcou entregue, começa 10 dias após o envio.
const DIA = 86400000;
export function garantiaInicio(p: { status: string; enviado_em?: string | null; entregue_em?: string | null; atualizado_em?: string }) {
  if (p.status === "entregue") return new Date(p.entregue_em || p.atualizado_em || Date.now());
  if (p.status === "enviado" && p.enviado_em) { const d = new Date(new Date(p.enviado_em).getTime() + 10 * DIA); if (d.getTime() <= Date.now()) return d; }
  return null;
}
export function garantiaFim(inicio: Date, meses: number) { const d = new Date(inicio); d.setMonth(d.getMonth() + meses); return d; }
export const prazoGarantia = (m: number) => (m % 12 === 0 ? `${m / 12} ${m === 12 ? "ano" : "anos"}` : m >= 12 ? `${Math.floor(m / 12)} ano e ${m % 12} meses` : `${m} ${m === 1 ? "mês" : "meses"}`);
export const diasAte = (d: Date) => Math.ceil((d.getTime() - Date.now()) / DIA);

"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useConta } from "@/components/Conta";
import { IcCoracao, useFavoritas } from "@/components/Favoritos";
import { IcCheck, IcZap } from "@/components/Icones";
import { linkWhats, moeda, separarNome } from "@/lib/formato";
import { supabaseConta } from "@/lib/supabase";

type Item = {
  produto_id: string; nome: string; preco: number; quantidade: number; slug: string | null; imagem: string | null;
  garantia_meses: number | null; garantia_fim: string | null; avaliada: boolean;
};
type Pedido = {
  id: string; numero: number; token: string; status: string; criado_em: string; pago_em: string | null; enviado_em: string | null;
  entregue_em: string | null; entrega_tipo: string; rastreio: string | null; total: number; pagar_url: string | null;
  garantia_inicio: string | null; itens: Item[];
};

const DIA = 86400000;
const data = (s: string) => new Date(s).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
const dataCurta = (s: string) => new Date(s).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "");
const STATUS: Record<string, string> = { aguardando_pagamento: "Aguardando pagamento", pago: "Pagamento confirmado", enviado: "A caminho", entregue: "Entregue", cancelado: "Cancelado" };
const prazo = (m: number) => (m % 12 === 0 ? `${m / 12} ${m === 12 ? "ano" : "anos"}` : m >= 12 ? `${Math.floor(m / 12)} ano e ${m % 12} meses` : `${m} ${m === 1 ? "mês" : "meses"}`);

export function MinhaConta({ whatsapp }: { whatsapp: string }) {
  const { sessao, pronta } = useConta();
  if (!pronta) return <div className="carregando"><div className="giro" />Carregando…</div>;
  return sessao ? <Painel email={sessao.user.email || ""} whatsapp={whatsapp} /> : <Entrar />;
}

// ---------- entrar com código no e-mail ----------
function Entrar() {
  const db = supabaseConta();
  const [email, setEmail] = useState("");
  const [etapa, setEtapa] = useState<"email" | "codigo">("email");
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [espera, setEspera] = useState(0);
  const campo = useRef<HTMLInputElement>(null);

  useEffect(() => { if (!espera) return; const t = setTimeout(() => setEspera(espera - 1), 1000); return () => clearTimeout(t); }, [espera]);
  useEffect(() => { if (etapa === "codigo") setTimeout(() => campo.current?.focus(), 100); }, [etapa]);

  async function enviar(e?: React.FormEvent) {
    e?.preventDefault(); setErro("");
    const em = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return setErro("Confira o seu e-mail.");
    setOcupado(true);
    const { error } = await db.auth.signInWithOtp({ email: em, options: { shouldCreateUser: true, emailRedirectTo: `${window.location.origin}/conta` } });
    setOcupado(false);
    if (error) return setErro(/rate|seconds|limit/i.test(error.message) ? "Muitos pedidos de código em pouco tempo. Aguarde um minutinho e tente de novo." : "Não foi possível enviar o código agora. Tente de novo.");
    setEmail(em); setEtapa("codigo"); setEspera(60);
  }

  async function confirmar(e: React.FormEvent) {
    e.preventDefault(); setErro("");
    const c = codigo.replace(/\D/g, "");
    if (c.length < 6) return setErro("Digite o código de 6 números que chegou no seu e-mail.");
    setOcupado(true);
    const { error } = await db.auth.verifyOtp({ email, token: c, type: "email" });
    setOcupado(false);
    if (error) setErro("Código inválido ou vencido. Confira os números ou peça um novo código.");
  }

  return (
    <div className="cont conta-entrar">
      <div className="conta-cartao">
        <small className="conta-selo">Minha conta</small>
        <h1>{etapa === "email" ? "Acompanhe seus pedidos" : "Confira seu e-mail"}</h1>
        {etapa === "email" ? (
          <>
            <ul className="conta-vantagens">
              <li><IcCheck />Acompanhe a entrega dos seus pedidos</li>
              <li><IcCheck />Veja a garantia de cada peça</li>
              <li><IcCheck />Suas favoritas e sua sacola em qualquer aparelho</li>
            </ul>
            <form onSubmit={enviar} className="campos" noValidate>
              <div className="campo"><label htmlFor="ct-email">E-mail usado na compra</label>
                <input id="ct-email" type="email" inputMode="email" autoComplete="email" placeholder="seu@email.com" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
              {erro && <p className="erro-msg" role="alert">{erro}</p>}
              <button className="bt bt-cheio bt-largo" disabled={ocupado}>{ocupado ? "Enviando…" : "Receber acesso por e-mail"}</button>
              <p className="conta-nota">Sem senha: enviamos um e-mail de acesso. É só tocar no botão do e-mail para entrar. Primeira vez? A conta é criada na hora.</p>
            </form>
          </>
        ) : (
          <form onSubmit={confirmar} className="campos" noValidate>
            <div className="conta-passos">
              <p>Enviamos um e-mail de acesso para <b>{email}</b>.</p>
              <ol>
                <li>Abra o e-mail <b>"Your sign-in link"</b> ou <b>"Confirm your signup"</b> (pode levar até 1 minuto; confira também o spam).</li>
                <li>Toque no link <b>"Log In"</b> ou <b>"Confirm your mail"</b>.</li>
                <li>Pronto: o site abre já com a sua conta.</li>
              </ol>
              <p className="conta-dica">Dica: abra o e-mail no mesmo aparelho em que você vai usar o site.</p>
            </div>
            <div className="campo"><label htmlFor="ct-codigo">Recebeu um código de 6 números? Digite aqui</label>
              <input ref={campo} id="ct-codigo" className="conta-codigo" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000"
                value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))} /></div>
            {erro && <p className="erro-msg" role="alert">{erro}</p>}
            <button className="bt bt-cheio bt-largo" disabled={ocupado}>{ocupado ? "Entrando…" : "Entrar"}</button>
            <div className="conta-links">
              <button type="button" onClick={() => { setEtapa("email"); setCodigo(""); setErro(""); }}>Trocar e-mail</button>
              <button type="button" disabled={espera > 0 || ocupado} onClick={() => enviar()}>{espera ? `Reenviar código em ${espera}s` : "Reenviar código"}</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

// ---------- conta logada ----------
function Painel({ email, whatsapp }: { email: string; whatsapp: string }) {
  const { sair } = useConta();
  const db = supabaseConta();
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);
  const [aba, setAba] = useState<"pedidos" | "garantias">("pedidos");
  const favs = useFavoritas();
  useEffect(() => { db.rpc("meus_pedidos").then(({ data }) => setPedidos((data as Pedido[]) || [])); }, [db]);

  const garantias = (pedidos || []).flatMap((p) => p.itens.filter((i) => i.garantia_meses && p.status !== "cancelado").map((i) => ({ p, i })));
  const ativas = garantias.filter(({ i }) => i.garantia_fim && new Date(i.garantia_fim).getTime() > Date.now()).length;

  return (
    <div className="cont conta">
      <header className="conta-cab">
        <div><small className="conta-selo">Minha conta</small><h1>Olá!</h1><p>{email}</p></div>
        <button className="conta-sair" onClick={sair}>Sair</button>
      </header>

      <div className="conta-atalhos">
        <Link href="/favoritas" className="conta-atalho"><IcCoracao cheio={!!favs?.length} /><span><b>{favs?.length || 0}</b> {favs?.length === 1 ? "favorita" : "favoritas"}</span></Link>
        <button className={`conta-atalho${aba === "garantias" ? " on" : ""}`} onClick={() => setAba("garantias")}><IcEscudoG /><span><b>{ativas}</b> {ativas === 1 ? "garantia ativa" : "garantias ativas"}</span></button>
      </div>

      <div className="conta-abas" role="tablist">
        <button role="tab" aria-selected={aba === "pedidos"} onClick={() => setAba("pedidos")}>Meus pedidos{pedidos?.length ? ` (${pedidos.length})` : ""}</button>
        <button role="tab" aria-selected={aba === "garantias"} onClick={() => setAba("garantias")}>Garantias</button>
      </div>

      {!pedidos ? <div className="carregando"><div className="giro" />Carregando seus pedidos…</div> : !pedidos.length ? (
        <div className="vazio"><b>Nenhum pedido por aqui ainda</b><p>Os pedidos feitos com o e-mail <b>{email}</b> aparecem aqui automaticamente.</p><Link href="/loja" className="bt bt-cheio" style={{ marginTop: 18 }}>Ver as peças</Link></div>
      ) : aba === "pedidos" ? (
        <div className="conta-lista">{pedidos.map((p) => <CartaoPedido key={p.id} p={p} whatsapp={whatsapp} />)}</div>
      ) : (
        <div className="conta-lista">
          {!garantias.length ? <div className="vazio"><b>Nenhuma peça com garantia</b><p>Quando você comprar uma peça com garantia, ela aparece aqui com a contagem.</p></div>
            : garantias.map(({ p, i }) => (
              <div key={p.id + i.produto_id} className="conta-gar-linha">
                {i.imagem ? <img src={i.imagem} alt="" /> : <span className="sem" />}
                <div className="info"><b>{separarNome(i.nome).titulo}</b><small>{separarNome(i.nome).variante} · pedido nº {p.numero}</small><Garantia i={i} p={p} whatsapp={whatsapp} /></div>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

const IcEscudoG = () => <svg viewBox="0 0 24 24" className="i" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3Z" /><path d="m9 12 2 2 4-4" /></svg>;

function CartaoPedido({ p, whatsapp }: { p: Pedido; whatsapp: string }) {
  const correios = p.entrega_tipo === "pac" || p.entrega_tipo === "sedex";
  const etapas = [
    { nome: "Pedido feito", data: p.criado_em, ok: true },
    { nome: "Pagamento confirmado", data: p.pago_em, ok: !!p.pago_em || ["pago", "enviado", "entregue"].includes(p.status) },
    { nome: correios ? "Enviado" : p.entrega_tipo === "retirada" ? "Pronto para retirar" : "Saiu para entrega", data: p.enviado_em, ok: ["enviado", "entregue"].includes(p.status) },
    { nome: p.entrega_tipo === "retirada" ? "Retirado" : "Entregue", data: p.entregue_em, ok: p.status === "entregue" },
  ];
  return (
    <article className={`conta-pedido st-${p.status}`}>
      <div className="conta-pedido-topo">
        <div><b>Pedido nº {p.numero}</b><small>{data(p.criado_em)} · {moeda(p.total)}</small></div>
        <span className={`conta-st st-${p.status}`}>{STATUS[p.status] || p.status}</span>
      </div>
      {p.status !== "cancelado" && (
        <ol className="conta-tempo">
          {etapas.map((e, k) => <li key={k} className={e.ok ? "ok" : ""}><i /><span>{e.nome}{e.ok && e.data && <small>{dataCurta(e.data)}</small>}</span></li>)}
        </ol>
      )}
      {p.rastreio && correios && (
        <a className="conta-rastreio" href={`https://rastreamento.correios.com.br/app/index.php?objetos=${encodeURIComponent(p.rastreio)}`} target="_blank" rel="noopener">Rastrear nos Correios · <b>{p.rastreio}</b></a>
      )}
      {p.status === "aguardando_pagamento" && p.pagar_url && <a className="bt bt-cheio bt-largo" href={p.pagar_url}>Concluir pagamento</a>}
      <div className="conta-itens">
        {p.itens.map((i) => (
          <div key={i.produto_id} className="conta-item">
            {i.slug ? <Link href={`/peca/${i.slug}`}>{i.imagem ? <img src={i.imagem} alt="" /> : <span className="sem" />}</Link> : <span className="sem" />}
            <div className="info">
              <b>{separarNome(i.nome).titulo}</b>
              <small>{separarNome(i.nome).variante}{i.quantidade > 1 ? ` · ${i.quantidade} un.` : ""} · {moeda(i.preco * i.quantidade)}</small>
              {p.status !== "cancelado" && p.status !== "aguardando_pagamento" && <Garantia i={i} p={p} whatsapp={whatsapp} />}
              {p.status === "entregue" && !i.avaliada && <Link href={`/avaliar/${p.token}`} className="conta-avaliar">★ Avaliar esta peça</Link>}
            </div>
          </div>
        ))}
      </div>
    </article>
  );
}

// contagem regressiva da garantia de uma peça
function Garantia({ i, p, whatsapp }: { i: Item; p: Pedido; whatsapp: string }) {
  if (!i.garantia_meses) return null;  // peça sem garantia escrita: não conta
  const g = prazo(i.garantia_meses);
  if (!i.garantia_fim || !p.garantia_inicio) {
    return <div className="gar gar-espera"><span className="gar-tit">Garantia de {g}</span><span className="gar-txt">Começa a contar quando você receber o pedido.</span></div>;
  }
  const ini = new Date(p.garantia_inicio).getTime(), fim = new Date(i.garantia_fim).getTime(), agora = Date.now();
  const restam = Math.ceil((fim - agora) / DIA);
  if (restam <= 0) return <div className="gar gar-fim"><span className="gar-tit">Garantia encerrada</span><span className="gar-txt">Terminou em {data(i.garantia_fim)}.</span></div>;
  const pct = Math.max(2, Math.min(100, ((fim - agora) / (fim - ini)) * 100));
  const msg = `Olá, Beyond Ruby! Quero acionar a garantia da peça ${i.nome} (pedido nº ${p.numero}).`;
  return (
    <div className={`gar${restam <= 30 ? " gar-perto" : ""}`}>
      <div className="gar-linha"><span className="gar-tit">Garantia de {g}</span><span className="gar-dias"><b>{restam}</b> {restam === 1 ? "dia" : "dias"}</span></div>
      <div className="gar-barra" role="img" aria-label={`Faltam ${restam} dias de garantia`}><i style={{ width: `${pct}%` }} /></div>
      <div className="gar-linha"><span className="gar-txt">Válida até {data(i.garantia_fim)}</span>
        <a className="gar-acionar" href={linkWhats(whatsapp, msg)} target="_blank" rel="noopener"><IcZap /> Acionar garantia</a></div>
    </div>
  );
}

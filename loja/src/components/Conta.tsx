"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { EVENTO_FAV, EVENTO_VISTAS, lerFavoritas, lerVistas, substituirFavoritas, substituirVistas } from "@/lib/favoritos";
import { supabaseConta } from "@/lib/supabase";

type Ctx = { sessao: Session | null; pronta: boolean; sair: () => Promise<void> };
const ContaCtx = createContext<Ctx>({ sessao: null, pronta: false, sair: async () => {} });
export const useConta = () => useContext(ContaCtx);

const lerSacola = () => { try { const v = JSON.parse(localStorage.getItem("br-sacola-v1") || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
const lista = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === "string") as string[] : []);

// Mantém a sessão da cliente e sincroniza favoritas, vistas e sacola com a conta.
export function ContaProvider({ children }: { children: ReactNode }) {
  const db = supabaseConta();
  const [sessao, setSessao] = useState<Session | null>(null);
  const [pronta, setPronta] = useState(false);
  const sincronizada = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    db.auth.getSession().then(({ data }) => { setSessao(data.session); setPronta(true); });
    const { data: sub } = db.auth.onAuthStateChange((_ev, s) => { setSessao(s); setPronta(true); });
    return () => sub.subscription.unsubscribe();
  }, [db]);

  const salvar = useCallback(() => {
    const uid = sessao?.user.id;
    if (!uid || sincronizada.current !== uid) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      db.from("cliente_dados").upsert({ user_id: uid, favoritas: lerFavoritas(), vistas: lerVistas(), sacola: lerSacola(), atualizado_em: new Date().toISOString() }).then(() => {});
    }, 1200);
  }, [db, sessao]);

  // ao entrar: junta o que está no aparelho com o que está salvo na conta
  useEffect(() => {
    const uid = sessao?.user.id;
    if (!uid || sincronizada.current === uid) return;
    db.from("cliente_dados").select("favoritas,vistas,sacola").eq("user_id", uid).maybeSingle().then(({ data }) => {
      if (data) {
        substituirFavoritas([...lerFavoritas(), ...lista(data.favoritas)]);
        substituirVistas([...lerVistas(), ...lista(data.vistas)]);
        if (Array.isArray(data.sacola) && data.sacola.length) window.dispatchEvent(new CustomEvent("br-sacola-remota", { detail: data.sacola }));
      }
      sincronizada.current = uid;
      setTimeout(salvar, 300);
    });
  }, [db, sessao, salvar]);

  useEffect(() => {
    const evs = [EVENTO_FAV, EVENTO_VISTAS, "br-sacola-mudou"];
    evs.forEach((e) => window.addEventListener(e, salvar));
    return () => evs.forEach((e) => window.removeEventListener(e, salvar));
  }, [salvar]);

  const sair = useCallback(async () => { sincronizada.current = null; await db.auth.signOut(); }, [db]);
  return <ContaCtx.Provider value={{ sessao, pronta, sair }}>{children}</ContaCtx.Provider>;
}

export const IcPessoa = ({ cheio }: { cheio?: boolean }) => (
  <svg viewBox="0 0 24 24" className="i" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
    <circle cx="12" cy="8.5" r="3.8" fill={cheio ? "currentColor" : "none"} /><path d="M4.5 20.2c1.1-3.9 4-5.9 7.5-5.9s6.4 2 7.5 5.9" />
  </svg>
);

export function LinkConta({ classe = "bt-ic" }: { classe?: string }) {
  const { sessao } = useConta();
  return <Link href="/conta" className={classe} aria-label={sessao ? "Minha conta" : "Entrar na minha conta"}><IcPessoa cheio={!!sessao} /></Link>;
}

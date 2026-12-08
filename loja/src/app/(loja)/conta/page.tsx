import type { Metadata } from "next";
import { getConfigs } from "@/lib/dados";
import { MinhaConta } from "./MinhaConta";

export const metadata: Metadata = { title: "Minha conta", robots: { index: false } };
export const revalidate = 60;

export default async function Pagina() {
  const { loja } = await getConfigs();
  return <MinhaConta whatsapp={loja.whatsapp} />;
}

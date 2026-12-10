import type { Metadata } from "next";
import AonPage from "../AonPage";

export const metadata: Metadata = {
  title: "Campo Santo · AON · Detalhamento",
  description:
    "Detalhamento da campanha de Google Pesquisa do Cemitério Campo Santo — grupos, anúncios, funil, palavras-chave e público por idade e gênero.",
};

// ISR (ver app/aon/page.tsx).
export const revalidate = 300;

export default function Page() {
  return <AonPage view="detalhamento" />;
}

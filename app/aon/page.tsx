import type { Metadata } from "next";
import AonPage from "./AonPage";

export const metadata: Metadata = {
  title: "Campo Santo · AON · Google Pesquisa",
  description:
    "Painel de mídia do Cemitério Campo Santo — Google Pesquisa. Acompanhamento de investimento, cliques e metas contratadas.",
};

// ISR: a página fica pronta no servidor e é servida na hora; a cada 5 min a
// próxima visita dispara a regeneração em segundo plano. Se a leitura falhar,
// a página sai mesmo assim e o painel busca os dados no navegador (/api/aon).
export const revalidate = 300;

export default function Page() {
  return <AonPage view="geral" />;
}

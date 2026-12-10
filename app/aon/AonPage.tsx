import { fetchCampaignData } from "@/lib/data";
import AonPanel from "./AonPanel";
import BackToCampaigns from "@/app/components/BackToCampaigns";
import type { AonView } from "@/app/components/Dashboard";

// Corpo comum às duas páginas do painel AON (visão geral e detalhamento):
// mesma leitura da planilha, muda só o que o painel mostra.
export default async function AonPage({ view }: { view: AonView }) {
  const data = await fetchCampaignData();

  return (
    <>
      <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-4 -mb-3">
        <BackToCampaigns />
      </div>
      <AonPanel view={view} {...data} />
    </>
  );
}

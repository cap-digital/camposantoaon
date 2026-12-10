"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { DemoRow, KeywordRow, RawRow, GOAL_CLIQUES, GOAL_INVESTIMENTO, MONTH_INDEX } from "@/lib/types";
import {
  computeTotals,
  computeDaily,
  computeByGroup,
  computeByAd,
  computeByMonth,
  fmtBRL,
  fmtNum,
  fmtPct,
} from "@/lib/metrics";
import MonthFilter from "./MonthFilter";
import GoalProgress from "./GoalProgress";
import StatTile, { Delta } from "./StatTile";
import DailyChart from "./DailyChart";
import GroupDonut from "./GroupDonut";
import AdTable from "./AdTable";
import MonthCompare from "./MonthCompare";
import Funnel from "./Funnel";
import KeywordTable from "./KeywordTable";
import AgeGenderChart from "./AgeGenderChart";

const ALL = "Todos";
const ALL_PARAM = "todos";

export type AonView = "geral" | "detalhamento";

const VIEWS: { key: AonView; label: string; href: string }[] = [
  { key: "geral", label: "Visão geral", href: "/aon" },
  { key: "detalhamento", label: "Detalhamento", href: "/aon/detalhamento" },
];

// Troca entre as páginas levando o mês escolhido (?mes=…).
function PageNav({ view, mesParam }: { view: AonView; mesParam: string | null }) {
  return (
    <nav
      className="inline-flex items-center gap-1 p-1 rounded-full"
      style={{ background: "rgba(255,255,255,0.16)", backdropFilter: "blur(4px)" }}
      aria-label="Páginas do painel"
    >
      {VIEWS.map((v) => {
        const on = v.key === view;
        return (
          <Link
            key={v.key}
            href={mesParam ? `${v.href}?mes=${encodeURIComponent(mesParam)}` : v.href}
            aria-current={on ? "page" : undefined}
            className="px-4 py-1.5 rounded-full text-[13.5px] font-semibold transition-all whitespace-nowrap"
            style={
              on
                ? { background: "#fff", color: "var(--brand-deep)", boxShadow: "0 2px 8px rgba(40,30,10,0.22)" }
                : { color: "rgba(255,255,255,0.92)" }
            }
          >
            {v.label}
          </Link>
        );
      })}
    </nav>
  );
}

interface DashboardProps {
  view: AonView;
  google: RawRow[];
  google2: RawRow[];
  keywords: KeywordRow[];
  demographics: DemoRow[];
  currentMonth: string | null;
  updatedAt: string | null;
  ok: boolean;
}

export function Monogram() {
  return (
    <svg
      width="48"
      height="48"
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden
      className="shrink-0"
    >
      <rect
        x="1"
        y="1"
        width="38"
        height="38"
        rx="10"
        stroke="rgba(255,255,255,0.65)"
        strokeWidth="1.4"
      />
      <path
        d="M20 8.5 L30 16 V31 H10 V16 Z"
        stroke="#fff"
        strokeWidth="1.6"
        strokeLinejoin="round"
        fill="none"
      />
      <path d="M20 5.5 V10 M17.8 7.4 H22.2" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
      <path
        d="M17 31 V23 a3 3 0 0 1 6 0 V31"
        stroke="#fff"
        strokeWidth="1.4"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}

export default function Dashboard({
  view,
  google,
  google2,
  keywords,
  demographics,
  currentMonth,
  updatedAt,
  ok,
}: DashboardProps) {
  const allRows = useMemo(() => [...google, ...google2], [google, google2]);

  const monthSummaries = useMemo(
    () => computeByMonth(allRows, currentMonth),
    [allRows, currentMonth],
  );

  const defaultMonth =
    currentMonth ??
    (monthSummaries.length > 0
      ? monthSummaries[monthSummaries.length - 1].mes
      : "");

  const [selected, setSelected] = useState(defaultMonth);
  const isAll = selected === ALL;

  // O mês fica na URL (?mes=…) para sobreviver ao F5 e à troca de página.
  // Lido no cliente para as páginas continuarem estáticas (ISR).
  useEffect(() => {
    const mes = new URLSearchParams(window.location.search).get("mes");
    if (!mes) return;
    if (mes.toLowerCase() === ALL_PARAM) setSelected(ALL);
    else if (monthSummaries.some((m) => m.mes === mes)) setSelected(mes);
  }, [monthSummaries]);

  function selectMonth(m: string) {
    setSelected(m);
    const url = new URL(window.location.href);
    if (m === defaultMonth) url.searchParams.delete("mes");
    else url.searchParams.set("mes", m === ALL ? ALL_PARAM : m);
    window.history.replaceState(null, "", url.toString());
  }
  const mesParam = selected === defaultMonth ? null : isAll ? ALL_PARAM : selected;

  const rows = useMemo(
    () => (isAll ? allRows : allRows.filter((r) => r.Mes === selected)),
    [allRows, selected, isAll],
  );

  const totals = useMemo(() => computeTotals(rows), [rows]);
  const monthKeywords = useMemo(
    () => (isAll ? keywords : keywords.filter((k) => k.mes === selected)),
    [keywords, selected, isAll],
  );
  const monthDemographics = useMemo(
    () => (isAll ? demographics : demographics.filter((d) => d.mes === selected)),
    [demographics, selected, isAll],
  );
  const daily = useMemo(() => computeDaily(rows), [rows]);
  const groups = useMemo(() => computeByGroup(rows), [rows]);
  const ads = useMemo(() => computeByAd(rows), [rows]);

  // Meses do recorte atual sem detalhamento por anúncio — a aba do mês corrente
  // deixou de trazer a coluna de anúncio, então a tabela cai para o nível de
  // grupo em vez de ficar vazia.
  const monthsWithoutAds = useMemo(() => {
    const all = new Set<string>();
    const withAds = new Set<string>();
    for (const r of rows) {
      all.add(r.Mes);
      if (r.ad_name) withAds.add(r.Mes);
    }
    return Array.from(all)
      .filter((m) => !withAds.has(m))
      .sort((a, b) => (MONTH_INDEX[a] ?? 99) - (MONTH_INDEX[b] ?? 99));
  }, [rows]);

  const nMonths = Math.max(1, monthSummaries.length);

  // Comparativo com o mês anterior inteiro (não se aplica a "Todos"). O selo
  // mostra a variação e o valor que o mês anterior fechou.
  const deltas = useMemo(() => {
    if (isAll) return null;
    const idx = monthSummaries.findIndex((m) => m.mes === selected);
    if (idx <= 0) return null;
    const prevMes = monthSummaries[idx - 1].mes;
    const prev = computeTotals(allRows.filter((r) => r.Mes === prevMes));
    const make = (
      cur: number,
      before: number,
      higherIsBetter: boolean,
      formatted: string,
    ): Delta | null =>
      before > 0
        ? { change: cur / before - 1, higherIsBetter, label: `${prevMes}: ${formatted}` }
        : null;
    return {
      cliques: make(totals.cliques, prev.cliques, true, fmtNum(prev.cliques)),
      ctr: make(totals.ctr, prev.ctr, true, fmtPct(prev.ctr)),
      cpc: make(totals.cpc, prev.cpc, false, fmtBRL(prev.cpc, 2)),
    };
  }, [isAll, monthSummaries, selected, allRows, totals]);

  // Meta soma-se ao selecionar "Todos os meses".
  const goalInvest = isAll ? GOAL_INVESTIMENTO * nMonths : GOAL_INVESTIMENTO;
  const goalClicks = isAll ? GOAL_CLIQUES * nMonths : GOAL_CLIQUES;

  const hasData = ok && allRows.length > 0;

  // Meses anteriores (mais recente primeiro) para o dropdown do filtro.
  const previousMonths = useMemo(
    () =>
      monthSummaries
        .filter((m) => m.mes !== currentMonth)
        .map((m) => m.mes)
        .reverse(),
    [monthSummaries, currentMonth],
  );

  return (
    <main className="min-h-screen w-full">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-8">
        {/* Cabeçalho */}
        <header className="relative z-50 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-5 sm:mb-6">
          <div className="flex items-center gap-3.5">
            <Monogram />
            <div>
              <h1
                className="text-white text-2xl sm:text-[32px] font-bold leading-[1.05] tracking-tight"
                style={{ textShadow: "0 1px 3px rgba(52,38,12,0.30)" }}
              >
                Cemitério Campo Santo
              </h1>
              <p
                className="text-[13px] sm:text-sm leading-tight mt-1 font-medium uppercase tracking-[0.14em]"
                style={{ color: "rgba(255,255,255,0.82)" }}
              >
                Painel de Campanhas · Google Pesquisa
              </p>
            </div>
          </div>
          {hasData && (
            <MonthFilter
              currentMonth={currentMonth}
              previousMonths={previousMonths}
              selected={selected}
              onSelect={selectMonth}
              allValue={ALL}
            />
          )}
        </header>

        {hasData && (
          <div className="mb-4 sm:mb-5">
            <PageNav view={view} mesParam={mesParam} />
          </div>
        )}

        {!hasData ? (
          <div className="cs-card p-8 text-center">
            <p className="text-[15px] font-medium" style={{ color: "var(--ink)" }}>
              Não foi possível carregar os dados no momento.
            </p>
            <p className="text-[13px] mt-1" style={{ color: "var(--ink-muted)" }}>
              Atualize a página em instantes.
            </p>
          </div>
        ) : (
          <div className="space-y-4 sm:space-y-5">
            {view === "geral" ? (
              <>
                <GoalProgress
                  investimento={totals.investimento}
                  cliques={totals.cliques}
                  goalInvestimento={goalInvest}
                  goalCliques={goalClicks}
                  scopeLabel={isAll ? `acumulado · ${nMonths} meses` : "por mês"}
                />

                {/* KPIs — 4 cartões */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                  <StatTile
                    label="Investimento"
                    value={fmtBRL(totals.investimento)}
                    accent="var(--brand-gold)"
                    sub={`Meta ${fmtBRL(goalInvest)}`}
                    delay={0}
                  />
                  <StatTile
                    label="Cliques"
                    value={fmtNum(totals.cliques)}
                    accent="var(--brand)"
                    sub={`Meta ${fmtNum(goalClicks)}`}
                    delta={deltas?.cliques}
                    delay={40}
                  />
                  <StatTile
                    label="CTR"
                    value={fmtPct(totals.ctr)}
                    accent="var(--cat-3)"
                    sub="Cliques ÷ impressões"
                    delta={deltas?.ctr}
                    delay={80}
                  />
                  <StatTile
                    label="CPC médio"
                    value={fmtBRL(totals.cpc, 2)}
                    accent="var(--cat-2)"
                    sub="Custo por clique"
                    delta={deltas?.cpc}
                    delay={120}
                  />
                </div>

                <DailyChart data={daily} />
              </>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-2">
                  <div className="min-w-0">
                    <GroupDonut groups={groups} />
                  </div>
                  <div className="min-w-0">
                    <AdTable
                      ads={ads}
                      groups={groups}
                      missingMonths={monthsWithoutAds}
                    />
                  </div>
                </div>

                <MonthCompare
                  months={monthSummaries}
                  selected={selected}
                  onSelect={selectMonth}
                />

                {/* Funil (40%) + Palavras-chave (60%) */}
                <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-5">
                  <div className="min-w-0 lg:col-span-2">
                    <Funnel
                      impressoes={totals.impressoes}
                      cliques={totals.cliques}
                      conversoes={totals.conversoes}
                    />
                  </div>
                  <div className="min-w-0 lg:col-span-3">
                    <KeywordTable keywords={monthKeywords} />
                  </div>
                </div>

                <AgeGenderChart rows={monthDemographics} />
              </>
            )}
          </div>
        )}

        {/* Rodapé */}
        <footer
          className="mt-8 pt-5 text-[12px] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
          style={{ color: "rgba(255,255,255,0.78)", borderTop: "1px solid rgba(255,255,255,0.18)" }}
        >
          <span>
            Largo do Campo Santo, S/N · Federação, Salvador — BA · Estratégia:
            Pesquisa
          </span>
          {updatedAt && (
            <span className="tnum">
              Atualizado em{" "}
              {new Date(updatedAt).toLocaleString("pt-BR", {
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          )}
        </footer>
      </div>
    </main>
  );
}

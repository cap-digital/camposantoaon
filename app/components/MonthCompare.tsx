"use client";

import { useState } from "react";
import { MonthSummary, fmtNum, fmtBRL, fmtCompact, fmtPct } from "@/lib/metrics";
import { GOAL_CLIQUES, GOAL_INVESTIMENTO } from "@/lib/types";
import { useWidth } from "./useWidth";
import { ChartTooltip, placeLabels, textBox } from "@/app/cremacao/components/ui";

type Key = "cliques" | "investimento";

const CHART_H = 190; // altura da área das barras
const LABEL_SPACE = 20; // faixa acima da barra mais alta, reservada aos rótulos
const LABEL_FS = 11;
const META_FS = 11;

type Box = [number, number, number, number];

const overlaps = (a: Box, b: Box) =>
  a[0] < b[2] + 4 && a[2] + 4 > b[0] && a[1] < b[3] + 1 && a[3] + 1 > b[1];

export default function MonthCompare({
  months,
  selected,
  onSelect,
}: {
  months: MonthSummary[];
  selected: string;
  onSelect: (m: string) => void;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [metric, setMetric] = useState<Key>("cliques");
  const [hover, setHover] = useState<number | null>(null);
  const goal = metric === "cliques" ? GOAL_CLIQUES : GOAL_INVESTIMENTO;
  const fmt = metric === "cliques" ? fmtNum : (v: number) => fmtBRL(v);

  const maxVal = Math.max(goal, ...months.map((m) => m[metric])) * 1.08;
  const goalY = LABEL_SPACE + (1 - goal / maxVal) * CHART_H;

  // Geometria das colunas em px (mesma para barras, rótulos e nomes dos meses).
  const n = Math.max(1, months.length);
  const gap = width >= 520 ? 16 : 8;
  const slotW = width > 0 ? (width - gap * (n - 1)) / n : 0;
  const cx = (i: number) => i * (slotW + gap) + slotW / 2;
  const barPx = (v: number) => Math.max(4, (v / maxVal) * CHART_H);
  const barTop = (v: number) => LABEL_SPACE + CHART_H - barPx(v);

  // Rótulos de dados: valor completo quando cabe na coluna; senão compacto
  // ("1,2k"). O que ainda colidir é descartado (nunca sobrepõe).
  const fullText = (v: number) =>
    metric === "investimento" ? "R$" + fmtNum(v) : fmtNum(v);
  const compactText = (v: number) =>
    metric === "investimento" ? "R$" + fmtCompact(v) : fmtCompact(v);
  const room = slotW + gap - 6;
  const fits = (fn: (v: number) => string) =>
    months.every((mo) => fn(mo[metric]).length * LABEL_FS * 0.6 <= room);
  const labelText = fits(fullText)
    ? fullText
    : fits(compactText)
      ? compactText
      : (v: number) => fmtCompact(v);

  const labels =
    width > 0
      ? placeLabels(
          months.map((mo, i) => ({
            x: cx(i),
            y: barTop(mo[metric]) - 5,
            text: labelText(mo[metric]),
            priority: mo.mes === selected ? 3 : mo.isCurrent ? 2 : 1,
          })),
          { x0: 0, x1: width },
          [],
          LABEL_FS,
        )
      : [];
  const labelBoxes = labels.map((l) => textBox(l.x, l.y, l.text, LABEL_FS));

  // Selo da meta: à direita na linha; se cobrir algum rótulo, tenta à
  // esquerda, depois logo acima/abaixo da linha.
  const metaText = `meta ${fmt(goal)}`;
  const metaW = metaText.length * META_FS * 0.6 + 12;
  const metaH = 16;
  const metaCands: { left: number; top: number }[] = [
    { left: width - metaW, top: goalY - metaH / 2 },
    { left: 0, top: goalY - metaH / 2 },
    { left: width - metaW, top: goalY - metaH - 2 },
    { left: 0, top: goalY - metaH - 2 },
    { left: width - metaW, top: goalY + 2 },
    { left: 0, top: goalY + 2 },
  ];
  const metaPos =
    metaCands.find((c) => {
      const box: Box = [c.left, c.top, c.left + metaW, c.top + metaH];
      return !labelBoxes.some((b) => overlaps(box, b));
    }) ?? metaCands[0];

  const hm = hover != null ? months[hover] : null;

  return (
    <section className="cs-card cs-hover cs-rise p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-[15px] font-semibold" style={{ color: "var(--ink)" }}>
            Comparativo por mês
          </h2>
          <p className="text-[12.5px]" style={{ color: "var(--ink-muted)" }}>
            Toque numa coluna para filtrar. Linha tracejada = meta contratada.
          </p>
        </div>
        <div
          className="inline-flex rounded-full p-0.5"
          style={{ background: "rgba(138,109,53,0.10)" }}
        >
          {(["cliques", "investimento"] as Key[]).map((k) => {
            const active = k === metric;
            return (
              <button
                key={k}
                onClick={() => setMetric(k)}
                className="px-3 py-1.5 rounded-full text-[12.5px] font-medium capitalize transition-colors"
                style={{
                  background: active ? "#fff" : "transparent",
                  color: active ? "var(--ink)" : "var(--ink-2)",
                  boxShadow: active ? "0 1px 3px rgba(60,48,20,0.14)" : "none",
                }}
              >
                {k}
              </button>
            );
          })}
        </div>
      </div>

      {/* área do gráfico — barras, rótulos e linha de meta na mesma escala (px) */}
      <div
        ref={ref}
        className="relative"
        style={{ height: LABEL_SPACE + CHART_H }}
        onMouseLeave={() => setHover(null)}
      >
        <div
          className="absolute left-0 right-0 border-t border-dashed z-10 pointer-events-none"
          style={{ top: goalY, borderColor: "rgba(33,29,20,0.4)" }}
        />
        {width > 0 && (
          <span
            className="absolute z-10 pointer-events-none text-[11px] leading-4 tnum px-1.5 rounded whitespace-nowrap"
            style={{
              left: metaPos.left,
              top: metaPos.top,
              color: "var(--ink-2)",
              background: "rgba(255,255,255,0.85)",
            }}
          >
            {metaText}
          </span>
        )}

        <div
          className="absolute left-0 right-0 bottom-0 flex items-end justify-between"
          style={{ top: LABEL_SPACE, gap }}
        >
          {months.map((mo, i) => {
            const isSel = mo.mes === selected;
            const reached = mo[metric] >= goal;
            return (
              <button
                key={mo.mes}
                onClick={() => onSelect(mo.mes)}
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                className="relative flex-1 flex justify-center items-end h-full min-w-0"
                aria-label={`Ver ${mo.mes}: ${fmt(mo[metric])}`}
              >
                <div
                  className="rounded-t-md transition-all duration-500 relative"
                  style={{
                    width: "min(40px, 72%)",
                    height: barPx(mo[metric]),
                    background: isSel
                      ? "linear-gradient(180deg,#b8974f,#6f5a30)"
                      : reached
                        ? "rgba(47,143,111,0.5)"
                        : "rgba(138,109,53,0.28)",
                  }}
                >
                  {mo.isCurrent && barPx(mo[metric]) > 48 && (
                    <span
                      className="absolute top-1.5 left-1/2 -translate-x-1/2 text-[9px] whitespace-nowrap rotate-90 origin-center opacity-70"
                      style={{ color: "#fff" }}
                    >
                      parcial
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* rótulos de dados */}
        {labels.map((l, i) => (
          <span
            key={i}
            className="absolute pointer-events-none tnum font-semibold whitespace-nowrap"
            style={{
              left: l.x,
              top: l.y,
              transform: "translate(-50%, -100%)",
              fontSize: LABEL_FS,
              lineHeight: 1,
              color: "var(--ink)",
            }}
          >
            {l.text}
          </span>
        ))}

        {hm && width > 0 && (
          <ChartTooltip
            x={cx(hover!)}
            y={Math.max(LABEL_SPACE + 24, barTop(hm[metric]))}
            width={width}
            title={hm.isCurrent ? `${hm.mes} (parcial)` : hm.mes}
            rows={[
              { label: "Cliques", value: fmtNum(hm.cliques), color: "var(--brand)" },
              { label: "Investimento", value: fmtBRL(hm.investimento), color: "var(--cat-2)" },
              { label: "Da meta", value: fmtPct((hm[metric] / goal) * 100, 0) },
            ]}
          />
        )}
      </div>

      {/* rótulos dos meses */}
      <div className="flex justify-between mt-2" style={{ gap }}>
        {months.map((mo) => {
          const isSel = mo.mes === selected;
          return (
            <button
              key={mo.mes}
              onClick={() => onSelect(mo.mes)}
              className="flex-1 text-[11.5px] truncate min-w-0"
              style={{
                color: isSel ? "var(--brand)" : "var(--ink-2)",
                fontWeight: isSel ? 700 : 500,
              }}
            >
              {mo.mes}
            </button>
          );
        })}
      </div>
    </section>
  );
}

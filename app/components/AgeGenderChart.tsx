"use client";

import { useMemo, useRef, useState } from "react";
import { DemoRow } from "@/lib/types";
import { fmtNum, fmtPct } from "@/lib/metrics";
import { ChartTooltip, Segmented } from "@/app/cremacao/components/ui";

type Metric = "cliques" | "impressoes" | "ctr";

const METRIC_LABEL: Record<Metric, string> = {
  cliques: "Cliques",
  impressoes: "Impressões",
  ctr: "CTR",
};

// Ordem fixa e rótulos em português. "Não identificado" fica sempre por
// último e em cinza: é quem o Google não conseguiu classificar.
const AGE_ORDER: { code: string; label: string }[] = [
  { code: "AGE_RANGE_18_24", label: "18–24" },
  { code: "AGE_RANGE_25_34", label: "25–34" },
  { code: "AGE_RANGE_35_44", label: "35–44" },
  { code: "AGE_RANGE_45_54", label: "45–54" },
  { code: "AGE_RANGE_55_64", label: "55–64" },
  { code: "AGE_RANGE_65_UP", label: "65+" },
  { code: "AGE_RANGE_UNDETERMINED", label: "Não identificado" },
];
const GENDER_ORDER: { code: string; label: string }[] = [
  { code: "FEMALE", label: "Feminino" },
  { code: "MALE", label: "Masculino" },
  { code: "UNDETERMINED", label: "Não identificado" },
];

const UNKNOWN = /UNDETERMINED|UNKNOWN/;
const BAR = "var(--brand)";
const BAR_UNKNOWN = "#c9bfa9";

interface Seg {
  code: string;
  label: string;
  cliques: number;
  impressoes: number;
  ctr: number; // %
}

function build(rows: DemoRow[], order: { code: string; label: string }[]): Seg[] {
  const map = new Map<string, Seg>();
  for (const r of rows) {
    let s = map.get(r.segment);
    if (!s) {
      const known = order.find((o) => o.code === r.segment);
      s = { code: r.segment, label: known?.label ?? r.segment, cliques: 0, impressoes: 0, ctr: 0 };
      map.set(r.segment, s);
    }
    s.cliques += r.clicks;
    s.impressoes += r.impressions;
  }
  const rank = (code: string) => {
    const i = order.findIndex((o) => o.code === code);
    return i < 0 ? order.length - 1.5 : i; // desconhecidos antes de "Não identificado"
  };
  const out = Array.from(map.values()).sort((a, b) => rank(a.code) - rank(b.code));
  for (const s of out) s.ctr = s.impressoes > 0 ? (s.cliques / s.impressoes) * 100 : 0;
  return out;
}

function fmtMetric(m: Metric, v: number): string {
  return m === "ctr" ? fmtPct(v, 2) : fmtNum(v);
}

interface TipState {
  key: string;
  x: number;
  y: number;
  w: number;
}

const COL_HEIGHT = 168; // altura útil das colunas (px)

// Faixa etária em colunas verticais. Cada coluna tem sua própria faixa da
// grade e o rótulo fica acima dela, dentro dessa faixa: não há sobreposição.
function ColumnChart({
  title,
  segs,
  metric,
  prefix,
  tip,
  onFocus,
  onBlur,
}: {
  title: string;
  segs: Seg[];
  metric: Metric;
  prefix: string;
  tip: TipState | null;
  onFocus: (key: string, el: HTMLElement, vertical?: boolean) => void;
  onBlur: () => void;
}) {
  const max = Math.max(1e-9, ...segs.map((s) => s[metric]));
  const total = segs.reduce((acc, s) => acc + (metric === "ctr" ? 0 : s[metric]), 0) || 1;

  return (
    <div className="min-w-0">
      <h3
        className="text-[11.5px] font-medium uppercase tracking-wide mb-2"
        style={{ color: "var(--ink-muted)" }}
      >
        {title}
      </h3>
      {segs.length === 0 ? (
        <p className="text-[13px] py-4" style={{ color: "var(--ink-muted)" }}>
          Sem dados no período selecionado.
        </p>
      ) : (
        <ul
          className="grid gap-1.5 sm:gap-3"
          style={{ gridTemplateColumns: `repeat(${segs.length}, minmax(0, 1fr))` }}
        >
          {segs.map((s) => {
            const key = `${prefix}|${s.code}`;
            const v = s[metric];
            const on = tip?.key === key;
            const dim = tip != null && tip.key.startsWith(prefix) && !on;
            const unknown = UNKNOWN.test(s.code);
            const h = v > 0 ? Math.max(3, (v / max) * COL_HEIGHT) : 0;
            const bar = (el: HTMLElement) => el.querySelector("[data-bar]") as HTMLElement;
            return (
              <li
                key={s.code}
                tabIndex={0}
                aria-label={`${s.label}: ${fmtMetric(metric, v)}`}
                className="flex flex-col items-stretch rounded-lg pt-1 pb-1.5 outline-none transition-colors cursor-default"
                style={{ background: on ? "rgba(138,109,53,0.07)" : "transparent" }}
                onMouseEnter={(e) => onFocus(key, bar(e.currentTarget), true)}
                onMouseLeave={onBlur}
                onFocus={(e) => onFocus(key, bar(e.currentTarget), true)}
                onBlur={onBlur}
              >
                {/* Área do gráfico: rótulo de dados logo acima da coluna. */}
                <div
                  className="flex flex-col items-center justify-end"
                  style={{ height: COL_HEIGHT + 40 }}
                >
                  <span
                    className="text-[12px] sm:text-[13px] font-semibold tnum leading-tight whitespace-nowrap"
                    style={{ color: "var(--ink)" }}
                  >
                    {fmtMetric(metric, v)}
                  </span>
                  {metric !== "ctr" && (
                    <span className="text-[10.5px] sm:text-[11.5px] tnum leading-tight" style={{ color: "var(--ink-muted)" }}>
                      {fmtPct((v / total) * 100, 0)}
                    </span>
                  )}
                  <span
                    data-bar
                    className="block w-full max-w-[44px] rounded-t-md mt-1"
                    style={{
                      height: h,
                      background: unknown ? BAR_UNKNOWN : BAR,
                      opacity: dim ? 0.45 : 1,
                      transition: "height 0.35s ease, opacity 0.15s",
                    }}
                  />
                </div>
                <span
                  className="block pt-1.5 text-center text-[11.5px] sm:text-[12.5px] leading-tight tnum"
                  style={{
                    color: unknown ? "var(--ink-muted)" : "var(--ink-2)",
                    borderTop: "1px solid var(--hairline)",
                  }}
                >
                  {unknown ? (
                    <>
                      Não
                      <br />
                      ident.
                    </>
                  ) : (
                    s.label
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function BarList({
  title,
  segs,
  metric,
  prefix,
  tip,
  onFocus,
  onBlur,
}: {
  title: string;
  segs: Seg[];
  metric: Metric;
  prefix: string;
  tip: TipState | null;
  onFocus: (key: string, el: HTMLElement) => void;
  onBlur: () => void;
}) {
  const max = Math.max(1e-9, ...segs.map((s) => s[metric]));
  const total = segs.reduce((acc, s) => acc + (metric === "ctr" ? 0 : s[metric]), 0) || 1;

  return (
    <div className="min-w-0">
      <h3
        className="text-[11.5px] font-medium uppercase tracking-wide mb-2"
        style={{ color: "var(--ink-muted)" }}
      >
        {title}
      </h3>
      {segs.length === 0 ? (
        <p className="text-[13px] py-4" style={{ color: "var(--ink-muted)" }}>
          Sem dados no período selecionado.
        </p>
      ) : (
        <ul className="flex flex-col gap-1">
          {segs.map((s) => {
            const key = `${prefix}|${s.code}`;
            const v = s[metric];
            const on = tip?.key === key;
            const dim = tip != null && tip.key.startsWith(prefix) && !on;
            const unknown = UNKNOWN.test(s.code);
            return (
              <li
                key={s.code}
                tabIndex={0}
                aria-label={`${s.label}: ${fmtMetric(metric, v)}`}
                className="grid items-center gap-3 rounded-lg px-2 py-1.5 outline-none transition-colors cursor-default"
                style={{
                  gridTemplateColumns: "minmax(84px, 112px) minmax(0, 1fr) 104px",
                  background: on ? "rgba(138,109,53,0.07)" : "transparent",
                }}
                onMouseEnter={(e) => onFocus(key, e.currentTarget.querySelector("[data-bar]") as HTMLElement)}
                onMouseLeave={onBlur}
                onFocus={(e) => onFocus(key, e.currentTarget.querySelector("[data-bar]") as HTMLElement)}
                onBlur={onBlur}
              >
                <span
                  className="text-[13px] truncate tnum"
                  style={{ color: unknown ? "var(--ink-muted)" : "var(--ink-2)" }}
                >
                  {s.label}
                </span>
                <span className="h-3 rounded-full overflow-hidden" style={{ background: "var(--grid)" }}>
                  <span
                    data-bar
                    className="block h-full rounded-full"
                    style={{
                      width: `${Math.max(v > 0 ? 1.5 : 0, (v / max) * 100)}%`,
                      background: unknown ? BAR_UNKNOWN : BAR,
                      opacity: dim ? 0.45 : 1,
                      transition: "width 0.35s ease, opacity 0.15s",
                    }}
                  />
                </span>
                {/* Rótulo de dados em coluna fixa: nunca sobrepõe a barra vizinha. */}
                <span className="text-right whitespace-nowrap">
                  <span className="text-[13px] font-semibold tnum" style={{ color: "var(--ink)" }}>
                    {fmtMetric(metric, v)}
                  </span>
                  {metric !== "ctr" && (
                    <span className="text-[11.5px] tnum ml-1.5" style={{ color: "var(--ink-muted)" }}>
                      {fmtPct((v / total) * 100, 0)}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// Cliques e impressões por faixa etária e por gênero (abas separadas no Google
// Ads — não há cruzamento idade × gênero, por isso são duas listas).
export default function AgeGenderChart({ rows }: { rows: DemoRow[] }) {
  const [metric, setMetric] = useState<Metric>("cliques");
  const [tip, setTip] = useState<TipState | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const ages = useMemo(() => build(rows.filter((r) => r.kind === "idade"), AGE_ORDER), [rows]);
  const genders = useMemo(() => build(rows.filter((r) => r.kind === "genero"), GENDER_ORDER), [rows]);

  const totals = useMemo(() => {
    const cl = ages.reduce((a, s) => a + s.cliques, 0) || 1;
    const im = ages.reduce((a, s) => a + s.impressoes, 0) || 1;
    const clG = genders.reduce((a, s) => a + s.cliques, 0) || 1;
    const imG = genders.reduce((a, s) => a + s.impressoes, 0) || 1;
    return { idade: { cl, im }, genero: { cl: clG, im: imG } };
  }, [ages, genders]);

  // Barras horizontais: tooltip na ponta da barra. Colunas: ao lado da
  // coluna (direita, ou esquerda quando passa da metade do cartão).
  function focus(key: string, bar: HTMLElement | null, vertical = false) {
    const wrap = wrapRef.current;
    if (!wrap || !bar) return;
    const wr = wrap.getBoundingClientRect();
    const r = bar.getBoundingClientRect();
    let x = r.right - wr.left;
    let y = r.top - wr.top + r.height / 2;
    if (vertical) {
      const center = r.left + r.width / 2 - wr.left;
      x = center > wr.width * 0.55 ? r.left - wr.left : r.right - wr.left;
      y = r.bottom - wr.top - Math.max(r.height, 24) / 2 - 12;
    }
    setTip({ key, x, y, w: wr.width });
  }
  const blur = () => setTip(null);

  const [kind, code] = tip ? tip.key.split("|") : [null, null];
  const seg = kind === "idade" ? ages.find((s) => s.code === code) : genders.find((s) => s.code === code);
  const t = kind === "genero" ? totals.genero : totals.idade;

  return (
    <section className="cs-card cs-hover cs-rise p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between mb-4">
        <div>
          <h2 className="text-[15px] font-semibold" style={{ color: "var(--ink)" }}>
            Público por idade e gênero
          </h2>
          <p className="text-[12.5px]" style={{ color: "var(--ink-muted)" }}>
            {metric === "ctr"
              ? "CTR (cliques ÷ impressões) de cada público"
              : `${METRIC_LABEL[metric]} por faixa etária e por gênero · % do total`}
          </p>
        </div>
        <Segmented
          label="Métrica do público"
          value={metric}
          onChange={setMetric}
          options={(Object.keys(METRIC_LABEL) as Metric[]).map((k) => ({ key: k, label: METRIC_LABEL[k] }))}
        />
      </div>

      <div ref={wrapRef} className="relative grid grid-cols-1 gap-6 lg:grid-cols-[3fr_2fr] lg:gap-10">
        <ColumnChart title="Faixa etária" segs={ages} metric={metric} prefix="idade" tip={tip} onFocus={focus} onBlur={blur} />
        <BarList title="Gênero" segs={genders} metric={metric} prefix="genero" tip={tip} onFocus={focus} onBlur={blur} />

        {tip && seg && (
          <ChartTooltip
            x={tip.x}
            y={tip.y}
            width={tip.w}
            title={kind === "idade" ? `Idade · ${seg.label}` : `Gênero · ${seg.label}`}
            rows={[
              { label: "Cliques", value: fmtNum(seg.cliques) },
              { label: "Impressões", value: fmtNum(seg.impressoes) },
              { label: "CTR", value: fmtPct(seg.ctr, 2) },
              { label: "% dos cliques", value: fmtPct((seg.cliques / t.cl) * 100, 1) },
              { label: "% das impressões", value: fmtPct((seg.impressoes / t.im) * 100, 1) },
            ]}
          />
        )}
      </div>

      <p className="text-[11.5px] mt-4" style={{ color: "var(--ink-muted)" }}>
        &ldquo;Não identificado&rdquo; reúne quem o Google não conseguiu classificar por idade ou gênero.
      </p>
    </section>
  );
}

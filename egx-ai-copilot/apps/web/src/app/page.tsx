import Link from "next/link";
import { getIndices, getTopOpportunities } from "@/lib/api";
import { arabicGreeting } from "@/lib/greeting";

export const revalidate = 0;

export default async function HomePage() {
  const [indices, opportunities] = await Promise.all([getIndices(), getTopOpportunities(6)]);
  const top = opportunities[0];
  const avgChange =
    indices.reduce((sum, i) => sum + i.change_pct, 0) / (indices.length || 1);
  const marketTone = avgChange > 0.2 ? "إيجابي" : avgChange < -0.2 ? "سلبي" : "مستقر";

  return (
    <div className="pb-[88px]">
      <header className="flex items-center gap-3 px-[18px] pb-1 pt-[18px]">
        <div>
          <div className="text-[15px] font-bold">
            EGX AI <span className="text-brass">Copilot</span>
          </div>
          <div className="mt-0.5 text-xs text-ink-muted">{arabicGreeting()}</div>
        </div>
      </header>

      <div className="flex gap-2.5 overflow-x-auto px-[18px] pb-1 pt-4">
        {indices.map((index) => {
          const isUp = index.change_pct >= 0;
          return (
            <div
              key={index.index_code}
              className="min-w-[104px] flex-1 rounded-[10px] border border-hairline bg-bg-panel px-3 py-2.5"
            >
              <div className="text-[11px] text-ink-muted">{index.index_code}</div>
              <div className="mt-[3px] font-mono text-[15px] font-semibold">
                {index.value.toLocaleString("en-US", { maximumFractionDigits: 0 })}
              </div>
              <div className={`mt-0.5 font-mono text-[11px] ${isUp ? "text-signal-up" : "text-signal-down"}`}>
                {isUp ? "▲" : "▼"} {Math.abs(index.change_pct).toFixed(1)}%
              </div>
            </div>
          );
        })}
      </div>

      <section className="px-[18px] pt-[22px]">
        <div className="mb-3 flex items-center gap-1.5 text-[14.5px] font-bold">🔥 أهم الفرص اليوم</div>
        <div className="-mx-[18px] flex gap-3 overflow-x-auto px-[18px] pb-1">
          {opportunities.map((opp) => (
            <Link
              key={opp.ticker}
              href={`/stock/${opp.ticker}`}
              className="relative flex-shrink-0 basis-[148px] overflow-hidden rounded-card border border-hairline bg-bg-panel p-3.5"
            >
              <span
                className="absolute inset-x-0 top-0 h-0.5"
                style={{ background: "linear-gradient(90deg,#C9A165,transparent)" }}
              />
              <div className="font-mono text-[13px] tracking-wide text-ink-muted">{opp.ticker}</div>
              <div
                className="mt-1.5 font-mono text-[34px] font-bold leading-none text-brass"
                style={{ textShadow: "0 0 22px rgba(201,161,101,0.35)" }}
              >
                {Math.round(opp.smart_score)}
                <sub className="text-[13px] font-normal text-ink-muted">/100</sub>
              </div>
              <div className="mt-2 text-xs tracking-widest text-brass">
                {"★".repeat(opp.stars)}
                <span className="text-bg-panel-raised">{"★".repeat(5 - opp.stars)}</span>
              </div>
              <div className="mt-2 text-[11px] leading-[1.5] text-ink-muted">{opp.reason_ar}</div>
            </Link>
          ))}
        </div>
      </section>

      <section className="px-[18px] pt-[22px]">
        <div
          className="rounded-card border border-hairline p-4"
          style={{ background: "linear-gradient(160deg,#15171B 0%,#1D2025 100%)" }}
        >
          <div className="text-[11px] font-semibold text-brass">الملخص الصباحي</div>
          <p className="mt-2 text-[13.5px] leading-[1.85]">
            السوق افتتح {marketTone} اليوم.
            {top ? ` ${top.ticker} وصل لأعلى Smart Score حاليًا (${Math.round(top.smart_score)}/100).` : ""}
          </p>
        </div>
      </section>
    </div>
  );
}

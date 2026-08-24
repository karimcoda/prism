import Link from "next/link";
import { notFound } from "next/navigation";
import { getCompany } from "@/lib/api";
import { SmartScoreGauge } from "@/components/SmartScoreGauge";
import { Disclaimer } from "@/components/Disclaimer";

export const revalidate = 0;

const TREND_LABEL_AR: Record<string, string> = {
  uptrend: "اتجاه صاعد",
  downtrend: "اتجاه هابط",
  sideways: "اتجاه عرضي",
};

const HEALTH_ROWS: Array<{ key: "profitability" | "debt" | "cash_flow" | "growth"; label: string }> = [
  { key: "profitability", label: "ربحية" },
  { key: "debt", label: "ديون" },
  { key: "cash_flow", label: "تدفقات" },
  { key: "growth", label: "نمو" },
];

export default async function StockPage({ params }: { params: Promise<{ ticker: string }> }) {
  const { ticker } = await params;
  const company = await getCompany(ticker);
  if (!company) notFound();

  return (
    <div className="pb-[88px]">
      <header className="flex items-center gap-3 px-[18px] pb-1 pt-[18px]">
        <Link
          href="/"
          className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border border-hairline bg-bg-panel"
        >
          ←
        </Link>
        <div>
          <div className="font-mono text-[17px] font-bold">{company.ticker}</div>
          <div className="mt-0.5 text-[11.5px] text-ink-muted">
            {company.sector ?? "—"} · EGX
          </div>
        </div>
      </header>

      <section className="px-[18px] pt-[22px]">
        {company.summary_ar && (
          <div className="mb-3.5 rounded-card border border-hairline bg-bg-panel p-4">
            <p className="text-[13px] leading-[1.8]">{company.summary_ar}</p>
          </div>
        )}

        <div className="mb-3.5 rounded-card border border-hairline bg-bg-panel p-4">
          <div className="flex items-center justify-center gap-[22px]">
            <SmartScoreGauge score={company.smart_score} />
            <div className="flex flex-1 flex-col gap-[9px]">
              {HEALTH_ROWS.map((row) => {
                const value = company.company_health[row.key];
                return (
                  <div key={row.key} className="flex items-center gap-2">
                    <span className="w-14 flex-shrink-0 text-[11px] text-ink-muted">{row.label}</span>
                    <span className="h-[5px] flex-1 overflow-hidden rounded-full bg-bg-panel-raised">
                      <span
                        className="block h-full rounded-full bg-brass"
                        style={{ width: `${Math.max(0, Math.min(10, value)) * 10}%` }}
                      />
                    </span>
                    <span className="w-5 flex-shrink-0 text-left font-mono text-[11px]">{value}</span>
                  </div>
                );
              })}
            </div>
          </div>
          <p className="mt-4 text-[13px] leading-[1.8] text-ink">{company.smart_score_explanation_ar}</p>
        </div>

        {company.valuation && (
          <div className="mb-3.5 rounded-card border border-hairline bg-bg-panel p-4">
            <div className="mb-2 text-[11px] font-semibold text-brass">القيمة العادلة</div>
            <div className="mt-1.5 flex justify-between">
              <div>
                <div className="text-[10.5px] text-ink-muted">السعر الحالي</div>
                <div className="mt-[3px] font-mono text-[14px] font-semibold">
                  {company.valuation.current_price}
                </div>
              </div>
              <div>
                <div className="text-[10.5px] text-ink-muted">القيمة العادلة</div>
                <div className="mt-[3px] font-mono text-[14px] font-semibold text-signal-up">
                  {company.valuation.fair_value}
                </div>
              </div>
              <div>
                <div className="text-[10.5px] text-ink-muted">الفجوة</div>
                <div
                  className={`mt-[3px] font-mono text-[14px] font-semibold ${
                    company.valuation.gap_pct >= 0 ? "text-signal-up" : "text-signal-down"
                  }`}
                >
                  {company.valuation.gap_pct >= 0 ? "+" : ""}
                  {company.valuation.gap_pct}%
                </div>
              </div>
            </div>
          </div>
        )}

        {company.technical && (
          <div className="mb-3.5 rounded-card border border-hairline bg-bg-panel p-4">
            <div className="mb-2 text-[11px] font-semibold text-brass">التحليل الفني</div>
            <p className="text-[13px] leading-[1.8]">
              السهم في {TREND_LABEL_AR[company.technical.trend] ?? company.technical.trend}. أقرب دعم
              عند {company.technical.support}، وأقرب مقاومة عند {company.technical.resistance}.
            </p>
          </div>
        )}

        <Disclaimer />
      </section>
    </div>
  );
}

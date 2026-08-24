import { CompanyListItem } from "@/lib/api";

// The signature visual element from 12-Design-Tokens.md: a continuously
// scrolling brass-accented tape, first thing the user sees. Pure CSS
// animation (Tailwind's animate-ticker-scroll), no client JS needed.
export function TickerTape({ items }: { items: CompanyListItem[] }) {
  const withPrices = items.filter((item) => item.last_price !== null);
  if (withPrices.length === 0) return null;

  // Duplicate the list so the -50% translateX loop is seamless.
  const looped = [...withPrices, ...withPrices];

  return (
    <div className="overflow-hidden whitespace-nowrap border-b border-hairline bg-bg-panel py-[9px]">
      <div className="inline-flex animate-ticker-scroll">
        {looped.map((item, i) => {
          const isUp = (item.change_pct ?? 0) >= 0;
          return (
            <span
              key={`${item.ticker}-${i}`}
              className="inline-flex items-baseline gap-[7px] border-l border-hairline px-[22px] font-mono text-[12.5px]"
            >
              <span className="tracking-wide text-ink-muted">{item.ticker}</span>
              <span className={isUp ? "text-signal-up" : "text-signal-down"}>
                {isUp ? "▲" : "▼"} {Math.abs(item.change_pct ?? 0).toFixed(1)}%
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

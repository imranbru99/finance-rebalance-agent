import { formatMoney } from "@/lib/money";

export function BarList({
  caption,
  items,
  money = false,
}: {
  caption: string;
  items: { label: string; value: number }[];
  money?: boolean;
}) {
  const max = Math.max(1, ...items.map((item) => Math.abs(item.value)));
  const summary = items.map((item) => `${item.label} ${money ? formatMoney(item.value) : item.value}`).join(", ");
  if (items.length === 0) return <p className="text-muted">Nothing to chart yet.</p>;
  return (
    <div role="img" aria-label={`${caption}. ${summary}`}>
      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.label}>
            <div className="mb-1 flex justify-between gap-3 text-sm">
              <span>{item.label}</span>
              <span className="num">{money ? formatMoney(item.value) : item.value}</span>
            </div>
            <div className="h-2 rounded-full bg-bg">
              <div
                className="h-2 rounded-full bg-navy"
                style={{ width: `${Math.max(item.value === 0 ? 0 : 2, (Math.abs(item.value) / max) * 100)}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

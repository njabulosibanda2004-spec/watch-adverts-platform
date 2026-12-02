export function formatMoney(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

export function toMillis(value: unknown): number {
  if (typeof value === "number") return value;
  if (value && typeof value === "object" && "toMillis" in value) {
    return (value as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

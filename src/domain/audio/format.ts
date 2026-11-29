const oneDecimal = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const noDecimal = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

/** 1100 → "1,1 s" */
export function formatDuration(ms: number): string {
  return `${oneDecimal.format(Math.max(0, ms) / 1000)} s`;
}

/** 4100 → "4 Ko", 3 300 000 → "3,1 Mo" (1 Ko = 1024 octets). */
export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${noDecimal.format(Math.max(1, Math.round(bytes / 1024)))} Ko`;
  return `${oneDecimal.format(bytes / (1024 * 1024))} Mo`;
}

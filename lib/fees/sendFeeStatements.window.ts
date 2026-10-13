// Pure helper split out of sendFeeStatements.ts so it can be unit-tested without server-only imports.

/** The statement goes out on the 1st; days 2-3 only catch up a missed cron run. */
export function isStatementWindow(now: Date): boolean {
  const day = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Amsterdam', day: 'numeric' }).format(now))
  return day <= 3
}

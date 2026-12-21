// Review item #15: every caught error is logged with context instead of being
// swallowed. The last 50 entries are kept in memory for the Settings screen.
export interface LogEntry { at: string; level: "info" | "warn" | "error"; area: string; message: string }

const entries: LogEntry[] = []
let infoShown = new Set<string>()

function push(level: LogEntry["level"], area: string, message: string, err?: unknown) {
  const detail = err instanceof Error ? `${message}: ${err.message}` : err ? `${message}: ${String(err)}` : message
  entries.unshift({ at: new Date().toISOString(), level, area, message: detail })
  entries.length = Math.min(entries.length, 50)
  const fn = level === "error" ? console.error : level === "warn" ? console.warn : console.info
  fn(`[${area}] ${detail}`)
}

export const log = {
  info(area: string, message: string) {
    if (infoShown.has(area + message)) return // avoid repeating the same note
    infoShown.add(area + message)
    push("info", area, message)
  },
  warn: (area: string, message: string, err?: unknown) => push("warn", area, message, err),
  error: (area: string, message: string, err?: unknown) => push("error", area, message, err),
  recent: (): readonly LogEntry[] => entries,
  _reset() { entries.length = 0; infoShown = new Set() },
}

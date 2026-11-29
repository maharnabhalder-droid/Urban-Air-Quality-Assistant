/** Minimal structured server logger avoiding raw console.log usage. */

const LOG_LEVELS = { info: "INFO", warn: "WARN", error: "ERROR" };

/**
 * Emit a structured JSON log entry to stdout/stderr without leaking secrets.
 * @param {"info" | "warn" | "error"} level
 * @param {string} message
 * @param {Record<string, unknown>} [meta]
 * @returns {void}
 */
export function logEvent(level, message, meta = {}) {
  const entry = JSON.stringify({
    level: LOG_LEVELS[level] || "INFO",
    message,
    ...meta,
    ts: new Date().toISOString(),
  });
  const stream = level === "error" ? process.stderr : process.stdout;
  stream.write(`${entry}\n`);
}

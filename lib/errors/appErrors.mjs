/** Typed application error hierarchy and single HTTP response mapper. */

import { HTTP_STATUS } from "../config/constants.mjs";
import { logEvent } from "../utils/logger.mjs";

export class AppError extends Error {
  /**
   * @param {string} message
   * @param {number} status
   */
  constructor(message, status) {
    super(message);
    this.name = this.constructor.name;
    this.status = status;
  }
}

export class ValidationError extends AppError {
  constructor(message = "Invalid input.", status = HTTP_STATUS.UNPROCESSABLE_ENTITY) {
    super(message, status);
  }
}

export class PayloadTooLargeError extends AppError {
  constructor(message = "Request payload too large.") {
    super(message, HTTP_STATUS.PAYLOAD_TOO_LARGE);
  }
}

export class RateLimitError extends AppError {
  constructor(message = "Too many requests. Please wait a minute before trying again.") {
    super(message, HTTP_STATUS.TOO_MANY_REQUESTS);
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Requested resource was not found.") {
    super(message, HTTP_STATUS.NOT_FOUND);
  }
}

export class UpstreamError extends AppError {
  constructor(message = "Upstream service unavailable.") {
    super(message, HTTP_STATUS.BAD_GATEWAY);
  }
}

export class ConfigurationError extends AppError {
  constructor(message = "Server configuration is incomplete.") {
    super(message, HTTP_STATUS.SERVICE_UNAVAILABLE);
  }
}

/**
 * Map any thrown error into a safe HTTP status and JSON-serializable body.
 * Never exposes stack traces or internal details to clients.
 * @param {unknown} error
 * @returns {{ status: number, body: { detail: string } }}
 */
export function toHttpResponse(error) {
  if (error instanceof AppError) {
    return { status: error.status, body: { detail: error.message } };
  }
  logEvent("error", "unhandled_error", {
    name: error instanceof Error ? error.name : "unknown",
  });
  return {
    status: HTTP_STATUS.INTERNAL_ERROR,
    body: { detail: "An unexpected error occurred." },
  };
}

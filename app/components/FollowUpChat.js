/** Scoped 3-turn follow-up chat component with AbortController timeout and cleanup. */
"use client";

import { useEffect, useRef, useState } from "react";
import {
  ADVICE_FETCH_TIMEOUT_MS,
  FOLLOWUP_MAX_LENGTH,
  FOLLOWUP_MIN_LENGTH,
} from "../../lib/config/constants.mjs";

const MAX_TURNS = 3;

/**
 * @param {{ locationPayload: object, profile: object }} props
 * @returns {JSX.Element}
 */
export default function FollowUpChat({ locationPayload, profile }) {
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const abortControllerRef = useRef(null);

  useEffect(() => {
    return () => abortControllerRef.current?.abort("unmount");
  }, []);

  const remainingTurns = MAX_TURNS - turns.filter((t) => t.role === "user").length;

  const handleAsk = async (event) => {
    event.preventDefault();
    const trimmed = question.trim();
    if (trimmed.length < FOLLOWUP_MIN_LENGTH || remainingTurns <= 0 || sending) return;

    abortControllerRef.current?.abort("superseded");
    const controller = new AbortController();
    abortControllerRef.current = controller;
    let timedOut = false;
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort("timeout");
    }, ADVICE_FETCH_TIMEOUT_MS);

    setError("");
    setSending(true);

    try {
      const res = await fetch("/api/followup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...locationPayload,
          profile,
          question: trimmed,
          history: turns,
        }),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || "Unable to answer right now.");
      }
      setTurns((prev) => [
        ...prev,
        { role: "user", text: trimmed },
        { role: "assistant", text: data.answer },
      ]);
      setQuestion("");
    } catch (err) {
      if (controller.signal.aborted && !timedOut) return;
      setError(
        timedOut
          ? "Request timed out. Please try again."
          : err instanceof Error
            ? err.message
            : "Unable to answer right now.",
      );
    } finally {
      window.clearTimeout(timeoutId);
      if (abortControllerRef.current === controller) {
        setSending(false);
      }
    }
  };

  return (
    <section className="glass-panel followup-panel" aria-labelledby="followup-heading">
      <h2 id="followup-heading" className="panel-title">
        Ask About Your Plan
      </h2>
      <p className="panel-subtitle">
        Ask up to {MAX_TURNS} quick follow-up questions ({remainingTurns} remaining). Example:
        &ldquo;We cook on LPG without a chimney, adjust my indoor hacks.&rdquo;
      </p>

      {turns.length > 0 && (
        <div className="chat-thread" aria-live="polite">
          {turns.map((msg, idx) => (
            <div
              key={`${msg.role}-${idx}-${msg.text.slice(0, 12)}`}
              className={`chat-bubble chat-${msg.role}`}
            >
              <strong className="chat-role">{msg.role === "user" ? "You" : "Advisor"}:</strong>{" "}
              <span>{msg.text}</span>
            </div>
          ))}
        </div>
      )}

      {error && (
        <p className="chat-error" role="alert">
          {error}
        </p>
      )}

      <form className="chat-form" onSubmit={handleAsk}>
        <label htmlFor="followup-input" className="sr-only">
          Follow-up question
        </label>
        <input
          id="followup-input"
          type="text"
          maxLength={FOLLOWUP_MAX_LENGTH}
          disabled={remainingTurns <= 0 || sending}
          placeholder={
            remainingTurns > 0
              ? `Ask a follow-up (max ${FOLLOWUP_MAX_LENGTH} chars)...`
              : "Follow-up limit reached for this plan"
          }
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
        <button
          type="submit"
          className="btn btn-secondary"
          disabled={remainingTurns <= 0 || sending || question.trim().length < FOLLOWUP_MIN_LENGTH}
        >
          {sending ? "Sending..." : "Ask"}
        </button>
      </form>
    </section>
  );
}

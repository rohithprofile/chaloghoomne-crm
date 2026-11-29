"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  Compass,
  Loader2,
  MessageCircle,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { formatInr } from "@/lib/utils";
import type {
  PublicChatResponsePayload,
  PublicChatSuggestedAction,
  PublicChatTurn,
} from "@/types/crm";
import type { PublicTourPackage } from "./types";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  inDomain?: boolean;
  suggestedAction?: PublicChatSuggestedAction;
  recommendedPackageSlug?: string | null;
  isError?: boolean;
}

export interface LandingChatWidgetProps {
  packages: PublicTourPackage[];
  onSelectPackage: (pkg: PublicTourPackage) => void;
  onStartVisaOnly: () => void;
  onStartEnquiry: () => void;
}

const STARTER_PROMPTS = [
  "Dubai visa SLA & 48h rule?",
  "Packages under ₹50,000?",
  "5-document visa checklist?",
  "Best Bali or Kashmir itinerary?",
] as const;

const WELCOME_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "assistant",
  inDomain: true,
  suggestedAction: "none",
  text: "Namaste! I am ChaloGhoomne's Travel & Visa AI Concierge. Ask me about our Dubai, Bali, Europe, Kashmir, Kerala, or Ladakh packages, INR pricing, visa documents, or our 3-4 day Dubai SLA.",
};

export function LandingChatWidget({
  packages,
  onSelectPackage,
  onStartVisaOnly,
  onStartEnquiry,
}: LandingChatWidgetProps) {
  const prefersReduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const msgCounterRef = useRef(0);

  const nextId = (prefix: string) => {
    msgCounterRef.current += 1;
    return `${prefix}-${msgCounterRef.current}`;
  };

  useEffect(() => {
    if (open) {
      scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, open, sending]);

  useEffect(() => {
    if (open) {
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 150);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;

    const userMessage: ChatMessage = {
      id: nextId("u"),
      role: "user",
      text: trimmed,
    };

    const history: PublicChatTurn[] = messages
      .filter((m) => m.id !== "welcome" && !m.isError)
      .slice(-8)
      .map((m) => ({
        role: m.role,
        text: m.text.slice(0, 600),
      }));

    setMessages((prev) => [...prev, userMessage]);
    setDraft("");
    setSending(true);

    try {
      const res = await fetch("/api/public/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed, history }),
      });

      const body = (await res.json().catch(() => ({}))) as Partial<
        PublicChatResponsePayload
      > & { error?: { code?: string; message?: string } };

      if (!res.ok || !body.reply) {
        const errorText =
          res.status === 429
            ? (body.error?.message ??
              "Rate limit reached to protect our concierge service. Please wait a moment or message us directly on WhatsApp.")
            : (body.error?.message ??
              "Our AI concierge is temporarily busy. You can submit an enquiry below or chat with us on WhatsApp (+91 95555 35252).");

        setMessages((prev) => [
          ...prev,
          {
            id: nextId("err"),
            role: "assistant",
            text: errorText,
            isError: true,
            suggestedAction: "enquire",
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: nextId("a"),
          role: "assistant",
          text: body.reply ?? "",
          inDomain: body.inDomain ?? true,
          suggestedAction: body.suggestedAction ?? "none",
          recommendedPackageSlug: body.recommendedPackageSlug ?? null,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: nextId("err"),
          role: "assistant",
          text: "Network connection interrupted. Please try again or reach our New Delhi desk on WhatsApp (+91 95555 35252).",
          isError: true,
          suggestedAction: "enquire",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void sendMessage(draft);
  };

  const handleReset = () => {
    setMessages([WELCOME_MESSAGE]);
    setDraft("");
  };

  return (
    <div className="fixed bottom-4 right-4 z-50 sm:bottom-6 sm:right-6">
      <AnimatePresence>
        {open && (
          <motion.section
            aria-label="ChaloGhoomne Travel and Visa AI Chatbot"
            initial={
              prefersReduced
                ? { opacity: 1 }
                : { opacity: 0, y: 16, scale: 0.96 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReduced
                ? { opacity: 0 }
                : { opacity: 0, y: 12, scale: 0.97 }
            }
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="mb-3 flex h-[min(76dvh,560px)] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-[24px] border border-[var(--fy-line-strong)] bg-[var(--fy-card)] shadow-[var(--fy-shadow-lg)] sm:w-[396px]"
          >
            {/* Chat Header */}
            <div className="fy-hero fy-swirl flex items-center justify-between gap-2 px-4 py-3.5 text-white">
              <div className="relative z-10 flex min-w-0 items-center gap-2.5">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/20">
                  <Sparkles className="h-4 w-4 text-emerald-200" strokeWidth={1.75} />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="truncate text-sm font-bold tracking-tight text-white">
                      ChaloGhoomne AI
                    </h2>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-emerald-100">
                      <ShieldCheck className="h-2.5 w-2.5" strokeWidth={2} />
                      Travel Only
                    </span>
                  </div>
                  <p className="truncate text-[11px] text-white/80">
                    Tour packages, INR quotes &amp; visa compliance
                  </p>
                </div>
              </div>

              <div className="relative z-10 flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={handleReset}
                  title="New chat"
                  aria-label="Reset conversation"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white/85 transition-colors hover:bg-white/20 hover:text-white cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  title="Minimize chat"
                  aria-label="Close chatbot"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white/85 transition-colors hover:bg-white/20 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </div>
            </div>

            {/* Messages Stream */}
            <div className="flex-1 space-y-3 overflow-y-auto bg-[var(--fy-panel)]/55 p-4 fy-noscroll">
              {messages.map((msg) => {
                const matchedPkg =
                  msg.recommendedPackageSlug
                    ? packages.find((p) => p.slug === msg.recommendedPackageSlug)
                    : undefined;

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.role === "user" ? "items-end" : "items-start"
                    }`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                        msg.role === "user"
                          ? "rounded-br-md bg-[var(--fy-a)] font-medium text-white shadow-sm"
                          : msg.isError
                            ? "rounded-bl-md border border-[var(--fy-warn-bd)] bg-[var(--fy-warn-bg)] text-[var(--fy-warn-fg)]"
                            : "rounded-bl-md border border-[var(--fy-line)] bg-[var(--fy-card)] text-[var(--fy-ink)] shadow-sm"
                      }`}
                    >
                      {msg.role === "assistant" && msg.inDomain === false && (
                        <div className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-[var(--fy-warn-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--fy-warn-fg)]">
                          <ShieldCheck className="h-3 w-3" strokeWidth={1.75} />
                          <span>Travel &amp; Visa Domain Only</span>
                        </div>
                      )}

                      <p className="whitespace-pre-line break-words">{msg.text}</p>

                      {matchedPkg && (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectPackage(matchedPkg);
                            setOpen(false);
                          }}
                          className="mt-2.5 flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--fy-line-strong)] bg-[var(--fy-panel)] px-3 py-2 text-left transition-colors hover:border-[var(--fy-a)] hover:bg-[var(--fy-100)] cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-[11px] font-bold text-[var(--fy-ink)]">
                              {matchedPkg.title}
                            </div>
                            <div className="text-[10px] font-medium text-[var(--fy-a)] fy-nums">
                              {matchedPkg.durationDays}D/{matchedPkg.durationNights}N ·{" "}
                              {formatInr(matchedPkg.basePriceInr)}
                            </div>
                          </div>
                          <ArrowRight
                            className="h-3.5 w-3.5 shrink-0 text-[var(--fy-a)]"
                            strokeWidth={1.75}
                          />
                        </button>
                      )}

                      {msg.role === "assistant" &&
                        !matchedPkg &&
                        msg.suggestedAction === "visa_check" && (
                          <button
                            type="button"
                            onClick={() => {
                              onStartVisaOnly();
                              setOpen(false);
                            }}
                            className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--fy-a)] hover:underline cursor-pointer"
                          >
                            <span>Start Express Visa Request</span>
                            <ArrowRight className="h-3 w-3" strokeWidth={1.75} />
                          </button>
                        )}

                      {msg.role === "assistant" &&
                        !matchedPkg &&
                        msg.suggestedAction === "enquire" && (
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onStartEnquiry();
                                setOpen(false);
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--fy-a)] hover:underline cursor-pointer"
                            >
                              <span>Open Enquiry Form</span>
                              <ArrowRight className="h-3 w-3" strokeWidth={1.75} />
                            </button>
                            <a
                              href="https://wa.me/919555535252"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                            >
                              <MessageCircle className="h-3 w-3" strokeWidth={1.75} />
                              <span>WhatsApp Desk</span>
                            </a>
                          </div>
                        )}
                    </div>
                  </div>
                );
              })}

              {messages.length <= 1 && !sending && (
                <div className="space-y-1.5 pt-1">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--fy-soft)]">
                    Quick Questions
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {STARTER_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendMessage(prompt)}
                        className="rounded-full border border-[var(--fy-line-strong)] bg-[var(--fy-card)] px-2.5 py-1 text-[11px] font-medium text-[var(--fy-ink-2)] transition-colors hover:border-[var(--fy-a)] hover:bg-[var(--fy-100)] hover:text-[var(--fy-ink)] cursor-pointer"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {sending && (
                <div className="flex items-start">
                  <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-md border border-[var(--fy-line)] bg-[var(--fy-card)] px-3.5 py-2.5 text-xs text-[var(--fy-muted)] shadow-sm">
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin text-[var(--fy-a)]"
                      strokeWidth={1.75}
                    />
                    <span>Checking catalog &amp; visa rules...</span>
                  </div>
                </div>
              )}

              <div ref={scrollEndRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSubmit}
              className="border-t border-[var(--fy-line)] bg-[var(--fy-card)] p-3"
            >
              <div className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  maxLength={500}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Ask about tours, visas, INR prices..."
                  aria-label="Ask ChaloGhoomne Travel and Visa AI"
                  className="h-10 min-w-0 flex-1 rounded-full border border-[var(--fy-line)] bg-[var(--fy-panel)] px-3.5 text-xs text-[var(--fy-ink)] placeholder:text-[var(--fy-soft)] focus:border-[var(--fy-a)] focus:bg-[var(--fy-card)] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || sending}
                  aria-label="Send message"
                  className="fy-primary h-10 w-10 shrink-0 p-0"
                >
                  <Send className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              </div>
              <div className="mt-1.5 flex items-center justify-between px-1 text-[10px] text-[var(--fy-soft)]">
                <span className="inline-flex items-center gap-1">
                  <Compass className="h-3 w-3 text-[var(--fy-a)]" strokeWidth={1.75} />
                  <span>Tours, Visas &amp; Enquiries only</span>
                </span>
                {draft.length > 350 && (
                  <span className="fy-nums">{draft.length}/500</span>
                )}
              </div>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Floating Launcher Pill */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-label={open ? "Minimize Travel AI chat" : "Open Travel and Visa AI chat"}
          className="fy-primary h-12 px-4 text-xs font-bold shadow-[var(--fy-shadow-lg)] sm:px-5 sm:text-[13px]"
        >
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-200 opacity-80" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
          </span>
          <Sparkles className="h-4 w-4" strokeWidth={1.75} />
          <span>{open ? "Close AI Concierge" : "Ask Travel & Visa AI"}</span>
        </button>
      </div>
    </div>
  );
}

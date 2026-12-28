"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FormEvent, Fragment, ReactNode, useEffect, useRef, useState } from "react";
import { SUPPORT_EMAIL } from "@/lib/support-copy";

type Msg = { role: "user" | "assistant"; text: string };

const GREETING =
  "Hi, I'm Zippy! Ready to work. Ask me about services, prices, booking, or becoming a Zippy mechanic.";

const QUICK_REPLIES = [
  "Services & prices",
  "Book a mechanic",
  "Roadside help",
  "Become a mechanic",
] as const;

const FALLBACK_REPLY =
  "Sorry, I can't chat right now, but here's where to go:\n" +
  "- Services: [Common services](/#common-services) or [Emergency roadside](/roadside)\n" +
  "- Book a mechanic: [Book a mechanic](/customer/book)\n" +
  "- Help: email [" + SUPPORT_EMAIL + "](mailto:" + SUPPORT_EMAIL + ") or [open a support ticket](/support).";

const MAX_SEND = 10;

function shouldHide(pathname: string): boolean {
  if (!pathname) return false;
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return true;
  if (pathname.startsWith("/mechanic/jobs/") && pathname.includes("/service")) return true;
  return false;
}

/** Renders plain text with safe internal links and support mailto links only. */
function renderInline(line: string, onNavigate: () => void): ReactNode[] {
  const parts: ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)|(mailto:zippymechanicsupport@gmail\.com|zippymechanicsupport@gmail\.com)/gi;
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = re.exec(line)) !== null) {
    if (match.index > last) parts.push(line.slice(last, match.index));
    if (match[1] && match[2]) {
      const label = match[1];
      const href = match[2];
      if (href.startsWith("/") && !href.startsWith("//")) {
        parts.push(
          <Link key={key++} href={href} className="zchat-link" onClick={onNavigate}>
            {label}
          </Link>,
        );
      } else if (href.toLowerCase() === "mailto:" + SUPPORT_EMAIL) {
        parts.push(
          <a key={key++} href={"mailto:" + SUPPORT_EMAIL} className="zchat-link">
            {label}
          </a>,
        );
      } else {
        parts.push(label);
      }
    } else if (match[3]) {
      parts.push(
        <a key={key++} href={"mailto:" + SUPPORT_EMAIL} className="zchat-link">
          {SUPPORT_EMAIL}
        </a>,
      );
    }
    last = match.index + match[0].length;
  }
  if (last < line.length) parts.push(line.slice(last));
  return parts;
}

function MessageText({ text, onNavigate }: { text: string; onNavigate: () => void }) {
  const lines = text.split("\n");
  return (
    <>
      {lines.map((line, i) => (
        <Fragment key={i}>
          {i > 0 ? <br /> : null}
          {renderInline(line, onNavigate)}
        </Fragment>
      ))}
    </>
  );
}

function Avatar({ size }: { size: number }) {
  const small = size <= 44;
  return (
    <picture className="zchat-pic">
      <source
        type="image/webp"
        srcSet={
          small
            ? "/mascot/zippy-chat-avatar-128.webp 1x, /mascot/zippy-chat-avatar.webp 2x"
            : "/mascot/zippy-chat-avatar.webp"
        }
      />
      <img
        src="/mascot/zippy-chat-avatar.png"
        width={size}
        height={size}
        alt="Zippy holding his scanner, ready to work"
        className="zchat-avatar"
        loading="eager"
        decoding="async"
      />
    </picture>
  );
}

export function ZippyChatWidget() {
  const pathname = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([{ role: "assistant", text: GREETING }]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [lifted, setLifted] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (open && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [open, messages, busy]);

  useEffect(() => {
    if (open) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(id);
    }
  }, [open]);

  // Lift the button above the fixed bottom app nav when the page has one.
  useEffect(() => {
    const check = () => setLifted(Boolean(document.querySelector("nav.nav")));
    check();
    const t1 = window.setTimeout(check, 300);
    const t2 = window.setTimeout(check, 1200);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [pathname]);

  if (shouldHide(pathname)) return null;
  const showChips = messages.length === 1 && !busy;

  async function send(text: string) {
    const trimmed = text.trim().slice(0, 600);
    if (!trimmed || busy) return;
    const next: Msg[] = [...messages, { role: "user", text: trimmed }];
    setMessages(next);
    setInput("");
    setBusy(true);
    try {
      // Send only real turns (skip the initial greeting) capped to the last 10 messages.
      const payload = next.slice(1).slice(-MAX_SEND);
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: payload }),
      });
      const data = (await res.json().catch(() => null)) as { reply?: string; error?: string } | null;
      const reply = data?.reply?.trim() || data?.error?.trim() || FALLBACK_REPLY;
      setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
    } catch {
      setMessages((prev) => [...prev, { role: "assistant", text: FALLBACK_REPLY }]);
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(input);
  }

  return (
    <div className={"zchat-root" + (lifted ? " zchat-lifted" : "")}>
      {open ? (
        <section
          className="zchat-panel"
          role="dialog"
          aria-label="Zippy AI – here to help"
          aria-modal="false"
        >
          <header className="zchat-head">
            <div className="zchat-head-id">
              <span className="zchat-ring">
                <Avatar size={40} />
              </span>
              <div>
                <div className="zchat-title">Zippy AI – here to help</div>
                <div className="zchat-sub">Ready to work</div>
              </div>
            </div>
            <button
              type="button"
              className="zchat-close"
              onClick={() => {
                setOpen(false);
                triggerRef.current?.focus();
              }}
              aria-label="Close Zippy AI chat"
            >
              ✕
            </button>
          </header>

          <div className="zchat-body" ref={listRef} role="log" aria-live="polite">
            {messages.map((m, idx) => (
              <div key={idx} className={"zchat-msg zchat-msg-" + m.role}>
                {m.role === "assistant" ? (
                  <span className="zchat-msg-av" aria-hidden="true">
                    <Avatar size={28} />
                  </span>
                ) : null}
                <div className="zchat-bubble">
                  <MessageText text={m.text} onNavigate={() => setOpen(false)} />
                </div>
              </div>
            ))}

            {showChips ? (
              <div className="zchat-chips" role="group" aria-label="Quick questions">
                {QUICK_REPLIES.map((q) => (
                  <button
                    key={q}
                    type="button"
                    className="zchat-chip"
                    onClick={() => void send(q)}
                  >
                    {q}
                  </button>
                ))}
              </div>
            ) : null}

            {busy ? (
              <div className="zchat-msg zchat-msg-assistant" aria-label="Zippy is typing">
                <span className="zchat-msg-av" aria-hidden="true">
                  <Avatar size={28} />
                </span>
                <div className="zchat-bubble zchat-typing">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            ) : null}
          </div>

          <form className="zchat-form" onSubmit={onSubmit}>
            <input
              ref={inputRef}
              type="text"
              className="zchat-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Zippy a question..."
              maxLength={600}
              disabled={busy}
              aria-label="Message Zippy AI"
            />
            <button type="submit" className="zchat-send" disabled={busy || !input.trim()}>
              Send
            </button>
          </form>

          <p className="zchat-note">
            AI helper – answers may not be perfect. For account help email{" "}
            <a href={"mailto:" + SUPPORT_EMAIL}>{SUPPORT_EMAIL}</a>.
          </p>
        </section>
      ) : null}

      <button
        ref={triggerRef}
        type="button"
        className="zchat-fab"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? "Close Ask Zippy chat" : "Open Ask Zippy chat"}
      >
        <span className="zchat-fab-ring">
          <Avatar size={42} />
        </span>
        <span className="zchat-fab-label">{open ? "Close" : "Ask Zippy"}</span>
      </button>
    </div>
  );
}

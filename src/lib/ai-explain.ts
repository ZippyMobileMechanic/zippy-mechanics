/**
 * Server-side AI-assisted DTC explanations and "Ask Zippy" answers.
 *
 * Calls the configured AI service when GEMINI_API_KEY is set. Grounds each code with the built-in
 * library entry when there is one, and falls back to the built-in library on any error, timeout
 * (~8 s) or missing key. Includes a small in-memory cache and per-IP rate limiting.
 * The API key is read from the environment and never logged.
 */

import { explainDtc, type DtcExplanation, type Severity } from "./dtc-explain";
import { normalizeDtc } from "./dtc-codes";

const MODEL = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
const TIMEOUT_MS = 8000;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CACHE_MAX = 500;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 20;

export type AiExplanation = {
  code: string;
  title: string;
  meaning: string;
  causes: string[];
  severity: Severity;
  note: string;
  known: boolean;
};

export type ExplainResult = { source: "ai" | "library"; explanations: AiExplanation[] };

const SEVERITIES: Severity[] = ["Low", "Moderate", "High", "Critical"];

type CacheEntry = { at: number; value: AiExplanation };
const cache = new Map<string, CacheEntry>();
const askCache = new Map<string, { at: number; value: string }>();
const hits = new Map<string, number[]>();

export function clientIp(request: Request): string {
  const h = request.headers;
  const fwd = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || h.get("cf-connecting-ip") || h.get("x-real-ip") || "unknown";
}

/** Returns true when the request is allowed. */
export function allowRequest(ip: string): boolean {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (list.length >= RATE_MAX) {
    hits.set(ip, list);
    return false;
  }
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (v.every((t) => now - t >= RATE_WINDOW_MS)) hits.delete(k);
  }
  return true;
}

function fromLibrary(code: string): AiExplanation | null {
  const e: DtcExplanation | null = explainDtc(code);
  if (!e) return null;
  return { code: e.code, title: e.title, meaning: e.meaning, causes: e.causes, severity: e.severity, note: e.severityNote, known: e.known };
}

export function cleanVehicle(raw: unknown): string {
  return String(raw ?? "").replace(/[^A-Za-z0-9 .\-/]/g, "").trim().slice(0, 80);
}

export function cleanCodes(raw: unknown): string[] {
  const list = Array.isArray(raw) ? raw : [];
  const out: string[] = [];
  for (const item of list) {
    const c = normalizeDtc(String(item ?? ""));
    if (c && !out.includes(c)) out.push(c);
    if (out.length >= 20) break;
  }
  return out;
}

function aiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

async function callAi(prompt: string, schema: unknown): Promise<unknown> {
  const key = process.env.GEMINI_API_KEY?.trim() ?? "";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", responseSchema: schema, temperature: 0.2, maxOutputTokens: 2048 },
      }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error("AI service returned " + res.status);
    const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    if (!text.trim()) throw new Error("Empty AI response");
    return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ""));
  } finally {
    clearTimeout(timer);
  }
}

const EXPLAIN_SCHEMA = {
  type: "OBJECT",
  properties: {
    explanations: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          code: { type: "STRING" },
          meaning: { type: "STRING" },
          causes: { type: "ARRAY", items: { type: "STRING" } },
          severity: { type: "STRING", enum: SEVERITIES },
          note: { type: "STRING" },
        },
        required: ["code", "meaning", "causes", "severity", "note"],
      },
    },
  },
  required: ["explanations"],
};

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function cacheGet(key: string): AiExplanation | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return hit.value;
}

function cacheSet(key: string, value: AiExplanation) {
  if (cache.size >= CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { at: Date.now(), value });
}

export async function explainCodes(codes: string[], vehicle: string): Promise<ExplainResult> {
  const library = codes.map(fromLibrary).filter((e): e is AiExplanation => e !== null);
  if (!aiConfigured() || library.length === 0) return { source: "library", explanations: library };

  const vKey = vehicle.toLowerCase();
  const found = new Map<string, AiExplanation>();
  const missing: AiExplanation[] = [];
  for (const e of library) {
    const hit = cacheGet(e.code + "|" + vKey);
    if (hit) found.set(e.code, hit);
    else missing.push(e);
  }

  if (missing.length) {
    const prompt = [
      "You explain OBD-II diagnostic trouble codes to car owners in plain English.",
      vehicle ? `Vehicle: ${vehicle}.` : "Vehicle: unknown.",
      "For each code below, return: meaning (1-2 plain sentences), causes (2-5 short likely causes, most likely first), severity (Low, Moderate, High or Critical), and note (one short sentence on what to do and how urgent it is).",
      "Use the reference information when given; you may improve the wording but do not contradict it. Do not invent manufacturer-specific meanings you are unsure of.",
      "Codes:",
      ...missing.map((e) =>
        e.known
          ? `- ${e.code}: reference "${e.title}". Reference meaning: ${e.meaning} Reference causes: ${e.causes.join("; ")}. Reference severity: ${e.severity}.`
          : `- ${e.code}: not in the reference list. Reference (general, by code family): ${e.meaning}`,
      ),
      "Return JSON only.",
    ].join("\n");
    try {
      const out = (await callAi(prompt, EXPLAIN_SCHEMA)) as { explanations?: unknown[] };
      const list = Array.isArray(out?.explanations) ? out.explanations : [];
      for (const raw of list) {
        const item = (raw ?? {}) as Record<string, unknown>;
        const code = normalizeDtc(String(item.code ?? ""));
        const base = missing.find((m) => m.code === code);
        if (!base) continue;
        const severity = SEVERITIES.includes(item.severity as Severity) ? (item.severity as Severity) : base.severity;
        const causes = Array.isArray(item.causes) ? item.causes.map((c) => str(c, 160)).filter(Boolean).slice(0, 6) : [];
        const meaning = str(item.meaning, 600);
        if (!meaning) continue;
        const value: AiExplanation = {
          code,
          title: base.title,
          meaning,
          causes: causes.length ? causes : base.causes,
          severity,
          note: str(item.note, 300) || base.note,
          known: base.known,
        };
        found.set(code, value);
        cacheSet(code + "|" + vKey, value);
      }
    } catch (err) {
      console.warn("AI explanation unavailable, using built-in library:", err instanceof Error ? err.name + " " + err.message.slice(0, 120) : "error");
    }
  }

  let usedAi = false;
  const explanations = library.map((e) => {
    const ai = found.get(e.code);
    if (ai) usedAi = true;
    return ai ?? e;
  });
  return { source: usedAi ? "ai" : "library", explanations };
}

const ASK_SCHEMA = {
  type: "OBJECT",
  properties: { answer: { type: "STRING" } },
  required: ["answer"],
};

export async function askZippy(question: string, codes: string[], vehicle: string): Promise<{ source: "ai" | "library"; answer: string }> {
  const lib = codes.map(fromLibrary).filter((e): e is AiExplanation => e !== null);
  const fallback =
    (lib.length
      ? "Here is what your codes mean: " + lib.map((e) => `${e.code}: ${e.meaning}`).join(" ") + " "
      : "Thanks for describing the problem. ") +
    "A Zippy mechanic can check it in person. Book a Zippy mechanic to get it diagnosed and fixed at your location.";
  if (!aiConfigured()) return { source: "library", answer: fallback };
  const key = (question + "|" + codes.join(",") + "|" + vehicle).toLowerCase();
  const hit = askCache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return { source: "ai", answer: hit.value };
  const prompt = [
    "You are Zippy, a friendly assistant for a mobile mechanic service. Answer the car owner in plain English, in 2-5 short sentences.",
    "Be practical and safe: if the symptoms suggest danger (brakes, steering, overheating, oil pressure, smoke, fuel smell), say so.",
    "Do not give prices. End by suggesting they book a Zippy mechanic to check it in person.",
    vehicle ? `Vehicle: ${vehicle}.` : "",
    lib.length ? "Codes: " + lib.map((e) => `${e.code} (${e.title}; severity ${e.severity})`).join("; ") : "Codes: none given.",
    "Owner's question or symptoms: " + question,
    "Return JSON only.",
  ].filter(Boolean).join("\n");
  try {
    const out = (await callAi(prompt, ASK_SCHEMA)) as { answer?: unknown };
    let answer = str(out?.answer, 1200);
    if (!answer) throw new Error("Empty answer");
    if (!/book a zippy mechanic/i.test(answer)) answer += " Book a Zippy mechanic to have it checked in person.";
    if (askCache.size >= CACHE_MAX) askCache.clear();
    askCache.set(key, { at: Date.now(), value: answer });
    return { source: "ai", answer };
  } catch (err) {
    console.warn("Ask Zippy unavailable, using built-in answer:", err instanceof Error ? err.name : "error");
    return { source: "library", answer: fallback };
  }
}

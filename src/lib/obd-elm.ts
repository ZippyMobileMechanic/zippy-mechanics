/**
 * ELM327 response decoding for the Zippy AI Scanner (Bluetooth Low Energy OBD-II plug).
 * Pure functions, no browser APIs, so they can be unit tested.
 *
 * Handles the common reply shapes:
 *  - spaces on or off (ATS1 / ATS0)
 *  - single-line replies and multi-line replies
 *  - ISO-TP multi-frame replies, with or without the "0:", "1:" frame index
 *  - a leading total-length line such as "014"
 *  - CAN replies that include a DTC count byte (ISO 15765-4)
 *  - replies with headers on (ATH1), e.g. "7E8 06 43 ..."
 */

export type DtcKind = "stored" | "pending" | "permanent";

export type ScannedDtc = { code: string; kind: DtcKind };

const NOISE = /^(SEARCHING\.\.\.|BUS INIT:.*|BUSINIT:.*|OK|>|)$/i;

/** Split a raw ELM reply into cleaned lines. */
export function elmLines(raw: string): string[] {
  return String(raw ?? "")
    .replace(/>/g, "\n")
    .split(/[\r\n]+/)
    .map((l) => l.trim())
    .filter((l) => !NOISE.test(l));
}

/** True when the adapter says the vehicle or the mode gave nothing back. */
export function elmNoData(raw: string): boolean {
  return /NO DATA|UNABLE TO CONNECT|CAN ERROR|BUS ERROR|STOPPED|ERROR|\?/i.test(String(raw ?? ""));
}

/**
 * Turn an ELM reply into a flat list of data bytes.
 * Drops length lines, frame indexes and (when present) CAN headers.
 */
export function elmBytes(raw: string): number[] {
  const out: number[] = [];
  for (let line of elmLines(raw)) {
    // Frame index "0:" / "1:" ...
    line = line.replace(/^[0-9A-F]:\s*/i, "");
    const compact = line.replace(/\s+/g, "");
    // A lone 3-hex-digit line is the ISO-TP total length (e.g. "014").
    if (/^[0-9A-F]{3}$/i.test(compact) && /\s/.test(line) === false && line.length === 3) continue;
    let tokens = line.split(/\s+/).filter(Boolean);
    if (tokens.length === 1 && /^[0-9A-F]+$/i.test(tokens[0])) {
      // No spaces: split into byte pairs. An odd leading nibble would be a frame index already removed.
      const hex = tokens[0];
      tokens = [];
      for (let i = 0; i + 1 < hex.length; i += 2) tokens.push(hex.slice(i, i + 2));
    }
    // Headers on: "7E8 06 41 0C ..." or 29-bit "18 DA F1 10 06 41 ...".
    if (tokens.length > 2 && /^[0-9A-F]{3}$/i.test(tokens[0]) && /^7[0-9A-F]{2}$/i.test(tokens[0])) tokens = tokens.slice(1);
    else if (tokens.length > 4 && tokens.slice(0, 4).every((t) => /^[0-9A-F]{2}$/i.test(t)) && /^18$/i.test(tokens[0])) tokens = tokens.slice(4);
    for (const t of tokens) {
      if (/^[0-9A-F]{2}$/i.test(t)) out.push(parseInt(t, 16));
    }
  }
  return out;
}

const VIN_CHAR = /^[A-HJ-NPR-Z0-9]$/;

/** Decode the VIN from a mode 09 PID 02 reply. Returns "" when no valid 17-character VIN is present. */
export function parseVinResponse(raw: string): string {
  if (elmNoData(raw) && !/49\s*02/i.test(raw)) return "";
  const bytes = elmBytes(raw);
  // Find "49 02".
  let start = -1;
  for (let i = 0; i + 1 < bytes.length; i++) {
    if (bytes[i] === 0x49 && bytes[i + 1] === 0x02) {
      start = i + 2;
      break;
    }
  }
  if (start < 0) {
    // Some clones print the VIN as plain text.
    const text = elmLines(raw).join("").replace(/[^A-Z0-9]/gi, "").toUpperCase();
    const m = text.match(/[A-HJ-NPR-Z0-9]{17}/);
    return m ? m[0] : "";
  }
  const rest = bytes.slice(start);
  // Skip the message count byte (01) and any padding / frame counters that are not VIN characters.
  const chars: string[] = [];
  for (const b of rest) {
    const c = String.fromCharCode(b).toUpperCase();
    if (b >= 0x20 && VIN_CHAR.test(c)) chars.push(c);
    if (chars.length === 17) break;
  }
  return chars.length === 17 ? chars.join("") : "";
}

const LETTERS = ["P", "C", "B", "U"];

/** Decode one 2-byte DTC. Returns "" for 0000 padding. */
export function decodeDtcBytes(a: number, b: number): string {
  if (a === 0 && b === 0) return "";
  const letter = LETTERS[(a >> 6) & 0x03];
  const d1 = (a >> 4) & 0x03;
  const d2 = (a & 0x0f).toString(16).toUpperCase();
  const d3 = ((b >> 4) & 0x0f).toString(16).toUpperCase();
  const d4 = (b & 0x0f).toString(16).toUpperCase();
  return `${letter}${d1}${d2}${d3}${d4}`;
}

const MODE_RESPONSE: Record<DtcKind, number> = { stored: 0x43, pending: 0x47, permanent: 0x4a };

/** Remove a CAN header (11-bit "7E8" or 29-bit "18 DA F1 10") from the start of a line, if present. */
function stripHeader(line: string): { line: string; header: boolean } {
  const tokens = line.trim().split(/\s+/);
  if (tokens.length > 1 && /^7[0-9A-F]{2}$/i.test(tokens[0])) return { line: tokens.slice(1).join(" "), header: true };
  if (tokens.length > 4 && /^18$/i.test(tokens[0]) && /^DA$/i.test(tokens[1])) return { line: tokens.slice(4).join(" "), header: true };
  // Headers on with spaces off: "7E806430201330420".
  const compact = line.replace(/\s+/g, "");
  if (/^7E[0-9A-F]/i.test(compact) && compact.length >= 7 && compact.length % 2 === 1) return { line: compact.slice(3), header: true };
  return { line, header: false };
}

function hexPairs(text: string): number[] {
  const out: number[] = [];
  let tokens = text.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 1 && /^[0-9A-F]+$/i.test(tokens[0])) {
    const hex = tokens[0];
    tokens = [];
    for (let i = 0; i + 1 < hex.length; i += 2) tokens.push(hex.slice(i, i + 2));
  }
  for (const t of tokens) if (/^[0-9A-F]{2}$/i.test(t)) out.push(parseInt(t, 16));
  return out;
}

type Frame = { pci: "single" | "first" | "next" | "none"; len: number; data: number[] };

/** Read one reply line as an ISO-TP frame (when the PCI byte is visible) or plain data. */
function readFrame(line: string, pciVisible: boolean): Frame {
  const b = hexPairs(line);
  if (b.length === 0) return { pci: "none", len: 0, data: [] };
  const first = b[0];
  if (pciVisible && (first & 0xf0) === 0x00 && first > 0) return { pci: "single", len: first, data: b.slice(1, 1 + first) };
  if ((first & 0xf0) === 0x10 && b.length > 2 && [0x43, 0x47, 0x4a, 0x49].includes(b[2])) {
    return { pci: "first", len: ((first & 0x0f) << 8) | b[1], data: b.slice(2) };
  }
  if (pciVisible && (first & 0xf0) === 0x20) return { pci: "next", len: 0, data: b.slice(1) };
  return { pci: "none", len: 0, data: b };
}

/**
 * Decode DTCs from a mode 03 (stored), 07 (pending) or 0A (permanent) reply.
 * Multiple ECUs can answer; each answer starts with its own response byte.
 */
export function parseDtcResponse(raw: string, kind: DtcKind): string[] {
  const resp = MODE_RESPONSE[kind];
  const codes: string[] = [];
  type Msg = { data: number[]; expect: number };
  const messages: Msg[] = [];
  let open: Msg | null = null;
  let afterLength = false;
  let declared = 0;

  for (const rawLine of elmLines(raw)) {
    if (/^[0-9A-F]{3}$/i.test(rawLine)) {
      // Total length line printed before a multi-frame reply.
      afterLength = true;
      declared = parseInt(rawLine, 16);
      open = null;
      continue;
    }
    let line = rawLine;
    let hasIndex = false;
    const frameIndex = line.match(/^[0-9A-F]:\s*/i);
    if (frameIndex) {
      hasIndex = true;
      line = line.slice(frameIndex[0].length);
    }
    const h = stripHeader(line);
    const f = readFrame(h.line, h.header || hasIndex || afterLength);
    const frameNo = hasIndex ? parseInt(frameIndex![0], 16) : -1;

    if (open && frameNo > 0) {
      // "1:", "2:" ... continuation frames: everything after the index is data.
      open.data.push(...hexPairs(h.line));
      if (open.expect > 0 && open.data.length >= open.expect) open = null;
      continue;
    }
    if (f.pci === "next" && open) {
      open.data.push(...f.data);
      if (open.expect > 0 && open.data.length >= open.expect) open = null;
      continue;
    }
    if (f.pci === "first") {
      const msg = { data: [...f.data], expect: f.len };
      messages.push(msg);
      open = msg;
      continue;
    }
    if (open && (f.pci === "none" || f.pci === "single") && !f.data.includes(resp) && !(f.pci === "single" && f.data[0] === resp)) {
      // Continuation printed without an index or PCI byte.
      open.data.push(...(f.pci === "single" ? hexPairs(h.line) : f.data));
      if (open.expect > 0 && open.data.length >= open.expect) open = null;
      continue;
    }
    const started = { data: [...f.data], expect: 0 };
    messages.push(started);
    // Multi-frame reply whose first frame has no "10 LL" PCI (ELM prints the length on its own line).
    open = declared > 0 && started.data.length < declared ? { ...started } : null;
    if (open) {
      started.expect = declared;
      open = started;
    }
    declared = 0;
    if (!hasIndex) afterLength = false;
  }

  for (const m of messages) {
    const idx = m.data.indexOf(resp);
    if (idx !== 0) continue;
    let data = m.data.slice(1);
    if (m.expect > 0) data = data.slice(0, Math.max(0, m.expect - 1));
    // CAN replies carry a count byte: an odd number of data bytes means the first is the count.
    if (data.length % 2 === 1) data = data.slice(1);
    for (let i = 0; i + 1 < data.length; i += 2) {
      const code = decodeDtcBytes(data[i], data[i + 1]);
      if (code && !codes.includes(code)) codes.push(code);
    }
  }
  return codes;
}

/** Decode ATRV battery voltage, e.g. "12.6V". Returns null when not readable. */
export function parseVoltageResponse(raw: string): number | null {
  const m = String(raw ?? "").match(/(\d{1,2}(?:\.\d+)?)\s*V/i);
  if (!m) return null;
  const v = Number(m[1]);
  return Number.isFinite(v) && v > 0 && v < 40 ? Math.round(v * 100) / 100 : null;
}

/** Supported-mode check from 0100 / 0101 is not needed; ATDP tells the protocol in use. */
export function parseProtocol(raw: string): string {
  return elmLines(raw).join(" ").replace(/^AUTO,?\s*/i, "").trim();
}

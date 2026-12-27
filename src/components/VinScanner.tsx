"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, when } from "@/lib/client";
import { createBarcodeReader, preloadDecoder, type BarcodeReader } from "@/lib/barcode";
import { cleanVin, decodedVehicleLabel, validateVin } from "@/lib/vin";
import { isNativeApp } from "@/lib/native";

export type VinJob = {
  status: string;
  vehicle_year: number;
  vehicle_make: string;
  vehicle_model: string;
  scanned_vin?: string;
  scanned_vin_year?: string;
  scanned_vin_make?: string;
  scanned_vin_model?: string;
  scanned_vin_trim?: string;
  scanned_vin_engine?: string;
  vin_scanned_at?: string | null;
  vin_entry_method?: string;
  vin_check_digit_ok?: boolean | null;
  vin_decoded?: boolean;
  /** 'nhtsa', 'offline' (year/make read from the VIN while the lookup was down), 'none' or ''. */
  vin_decode_source?: string;
  vin_mismatch?: boolean;
  vin_mismatch_note?: string;
  is_inspection?: boolean;
};

type DecodeResult = {
  vin: string;
  decoded: boolean;
  year: string;
  make: string;
  model: string;
  trim: string;
  engine: string;
  mismatch: boolean;
  mismatchNote: string;
  decodeError: string;
  checkDigitOk: boolean;
  source?: "nhtsa" | "offline" | "none";
};

type TorchCaps = MediaTrackCapabilities & { torch?: boolean };
type TorchConstraint = MediaTrackConstraintSet & { torch?: boolean };

async function successFeedback() {
  try {
    if (isNativeApp()) {
      const { Haptics, NotificationType } = await import("@capacitor/haptics");
      await Haptics.notification({ type: NotificationType.Success });
      return;
    }
  } catch {
    // fall back to vibration
  }
  try {
    navigator.vibrate?.([80, 40, 80]);
  } catch {
    // vibration unsupported (iPhone Safari)
  }
}

export const VIN_PENDING_MESSAGE = "Vehicle details pending, VIN lookup service unavailable. We'll fill these in automatically.";

/** A confirmed VIN whose full NHTSA details are not saved yet. */
export function vinDetailsPending(job: VinJob): boolean {
  return Boolean(job.scanned_vin) && job.vin_decoded === false;
}

/** Offline year/make, e.g. "2019 Honda (from VIN)". */
export function offlineVehicleLabel(v: { year?: string; make?: string }): string {
  const parts = [v.year, v.make].filter(Boolean).join(" ");
  return parts ? `${parts} (from VIN)` : "";
}

export function scannedVehicleLabel(job: VinJob): string {
  return decodedVehicleLabel({
    year: job.scanned_vin_year,
    make: job.scanned_vin_make,
    model: job.scanned_vin_model,
    trim: job.scanned_vin_trim,
  });
}

/** Summary of a confirmed VIN scan, reused on mechanic, customer and owner views. */
export function VinSummary({ job, audience }: { job: VinJob; audience: "mechanic" | "customer" | "owner" }) {
  if (!job.scanned_vin) return null;
  const label = scannedVehicleLabel(job);
  const pending = vinDetailsPending(job);
  const offline = pending ? offlineVehicleLabel({ year: job.scanned_vin_year, make: job.scanned_vin_make }) : "";
  return (
    <div className={`notice ${job.vin_mismatch ? "vin-mismatch" : "vin-ok"}`} data-testid="vin-summary">
      <strong>VIN {audience === "mechanic" ? "confirmed" : "scanned on site"}: {job.scanned_vin}</strong>
      {pending ? (
        <div data-testid="vin-pending">
          {offline ? <div>Vehicle: {offline} · model pending</div> : null}
          <div className="muted">{VIN_PENDING_MESSAGE}</div>
        </div>
      ) : label ? <div>Vehicle: {label}{job.scanned_vin_engine ? ` · ${job.scanned_vin_engine}` : ""}</div> : <div className="muted">Vehicle details could not be decoded from this VIN.</div>}
      <div className="muted">
        {job.vin_scanned_at ? when(job.vin_scanned_at) : ""}
        {job.vin_entry_method === "manual" ? " · entered manually (barcode unreadable)" : job.vin_entry_method === "obd" ? " · read from the OBD-II port" : " · scanned from barcode"}
        {job.vin_check_digit_ok === false ? " · check digit warning" : ""}
      </div>
      {job.vin_mismatch ? (
        <div className="vin-mismatch-text" style={{ marginTop: 6 }}>
          <strong>⚠ Vehicle mismatch:</strong> the scanned VIN decodes to a different vehicle than booked ({job.vin_mismatch_note}).
          {audience === "customer" ? " Please check with your mechanic." : ""}
        </div>
      ) : null}
    </div>
  );
}

export function VinScanPanel({ jobId, job, onSaved, obdVin }: { jobId: string; job: VinJob; onSaved: () => Promise<void> | void; obdVin?: { vin: string; seq: number } | null }) {
  const [mode, setMode] = useState<"idle" | "camera" | "manual">("idle");
  const [pending, setPending] = useState<{ raw: string; method: "scan" | "manual" | "obd" } | null>(null);
  const [decoded, setDecoded] = useState<DecodeResult | null>(null);
  const [decoding, setDecoding] = useState(false);
  const [error, setError] = useState("");
  const [scanNote, setScanNote] = useState("");
  const [cameraFailed, setCameraFailed] = useState(false);
  const [manualAllowed, setManualAllowed] = useState(false);
  const [manualVin, setManualVin] = useState("");
  const [saving, setSaving] = useState(false);
  const [flash, setFlash] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [engine, setEngine] = useState("");

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const loopRef = useRef<number | null>(null);
  const stoppedRef = useRef(false);
  const cameraStartedAt = useRef(0);

  const stopCamera = useCallback(() => {
    stoppedRef.current = true;
    if (loopRef.current) window.clearTimeout(loopRef.current);
    loopRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setTorchOn(false);
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const lookup = useCallback(
    async (raw: string, method: "scan" | "manual" | "obd") => {
      setError("");
      const check = validateVin(raw);
      if (!check.valid) {
        setError((method === "scan" ? `Scanned "${check.vin || raw}". ` : "") + check.error + (method === "scan" ? " Scan the VIN barcode again." : ""));
        return false;
      }
      setPending({ raw: check.vin, method });
      setDecoding(true);
      try {
        const result = await api<DecodeResult>(`/api/jobs/${jobId}/vin`, { method: "POST", body: JSON.stringify({ vin: check.vin }) });
        setDecoded(result);
        setMode("idle");
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not decode the VIN.");
        setPending(null);
        return false;
      } finally {
        setDecoding(false);
      }
    },
    [jobId],
  );

  // VIN read from the OBD-II port by the Zippy AI Scanner: look it up so the mechanic can confirm it.
  const obdSeq = obdVin?.seq ?? 0;
  useEffect(() => {
    if (!obdVin || !obdSeq || job.scanned_vin) return;
    stopCamera();
    setMode("idle");
    void lookup(obdVin.vin, "obd");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [obdSeq]);

  const onDetected = useCallback(
    async (raw: string) => {
      const cleaned = cleanVin(raw);
      const check = validateVin(cleaned);
      if (!check.valid) {
        // Some other barcode (e.g. a stock label). Keep scanning but tell the mechanic.
        setScanNote(`Read "${cleaned.slice(0, 24)}", which is not a 17-character VIN. Point at the VIN barcode.`);
        return false;
      }
      stopCamera();
      setFlash(true);
      void successFeedback();
      window.setTimeout(() => setFlash(false), 700);
      await lookup(check.vin, "scan");
      return true;
    },
    [lookup, stopCamera],
  );

  async function startCamera() {
    setError("");
    setScanNote("");
    setDecoded(null);
    setPending(null);
    setMode("camera");
    stoppedRef.current = false;
    preloadDecoder();
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraFailed(true);
      setManualAllowed(true);
      setMode("idle");
      setError("This browser cannot open the camera. Use the fallback below if the barcode cannot be scanned.");
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
    } catch {
      setCameraFailed(true);
      setManualAllowed(true);
      setMode("idle");
      setError("Camera unavailable or permission denied. Allow camera access and try again, or use the fallback below.");
      return;
    }
    if (stoppedRef.current) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    streamRef.current = stream;
    cameraStartedAt.current = Date.now();
    // The <video> mounts when mode becomes "camera"; wait a few frames if permission resolved immediately.
    for (let i = 0; i < 30 && !videoRef.current; i++) await new Promise((r) => window.setTimeout(r, 50));
    const video = videoRef.current;
    if (video) {
      video.srcObject = stream;
      video.setAttribute("playsinline", "true");
      await video.play().catch(() => undefined);
    }
    const track = stream.getVideoTracks()[0];
    const caps = (track?.getCapabilities?.() ?? {}) as TorchCaps;
    setTorchSupported(Boolean(caps.torch));

    let reader: BarcodeReader;
    try {
      reader = await createBarcodeReader();
    } catch {
      setError("The barcode reader could not load. Check your connection and try again.");
      setManualAllowed(true);
      return;
    }
    setEngine(reader.engine === "native" ? "Built-in scanner" : "Scanner");

    const canvas = document.createElement("canvas");
    const tick = async () => {
      if (stoppedRef.current) return;
      const v = videoRef.current;
      if (v && v.readyState >= 2 && v.videoWidth) {
        // Scan the middle band of the frame where the guide box is, at full resolution.
        const sw = v.videoWidth;
        const sh = Math.round(v.videoHeight * 0.5);
        const sy = Math.round((v.videoHeight - sh) / 2);
        const scale = Math.min(1, 1280 / sw);
        canvas.width = Math.round(sw * scale);
        canvas.height = Math.round(sh * scale);
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(v, 0, sy, sw, sh, 0, 0, canvas.width, canvas.height);
          try {
            const found = await reader.read(canvas);
            for (const b of found) {
              if (stoppedRef.current) return;
              if (await onDetected(b.rawValue)) return;
            }
          } catch {
            // ignore a failed frame
          }
        }
      }
      if (Date.now() - cameraStartedAt.current > 20000) setManualAllowed(true);
      if (!stoppedRef.current) loopRef.current = window.setTimeout(() => void tick(), 180);
    };
    void tick();
  }

  async function toggleTorch() {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    try {
      await track.applyConstraints({ advanced: [{ torch: !torchOn } as TorchConstraint] });
      setTorchOn(!torchOn);
    } catch {
      setTorchSupported(false);
    }
  }

  function closeCamera() {
    stopCamera();
    setMode("idle");
  }

  async function confirm() {
    if (!pending) return;
    setSaving(true);
    setError("");
    try {
      await api(`/api/jobs/${jobId}/vin`, { method: "PUT", body: JSON.stringify({ vin: pending.raw, method: pending.method }) });
      setDecoded(null);
      setPending(null);
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the VIN.");
    } finally {
      setSaving(false);
    }
  }

  function rescan() {
    setDecoded(null);
    setPending(null);
    setManualVin("");
    void startCamera();
  }

  const canScan = ["accepted", "en_route"].includes(job.status) || (job.status === "in_progress" && !job.scanned_vin);
  if (!canScan && !job.scanned_vin) return null;

  if (job.scanned_vin && !decoded) {
    return (
      <div style={{ marginTop: 12 }}>
        <VinSummary job={job} audience="mechanic" />
        {job.status === "en_route" || job.status === "accepted" ? (
          <button className="btn secondary block" style={{ marginTop: 8 }} onClick={() => void startCamera()}>Rescan VIN</button>
        ) : null}
        {error ? <div className="error" style={{ marginTop: 8 }}>{error}</div> : null}
        {mode === "idle" && (cameraFailed || manualAllowed) ? (
          <button className="linklike" onClick={() => setMode("manual")}>Barcode damaged? Enter VIN</button>
        ) : null}
        {mode === "manual" ? (
          <div className="stack" style={{ marginTop: 8 }}>
            <label>
              Enter the 17-character VIN
              <input
                value={manualVin}
                onChange={(e) => setManualVin(e.target.value.toUpperCase())}
                maxLength={18}
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                placeholder="VIN from the door jamb or windshield"
              />
            </label>
            <button className="btn primary block" disabled={decoding} onClick={() => void lookup(manualVin, "manual")}>{decoding ? "Looking up…" : "Look up VIN"}</button>
            <button className="btn secondary block" onClick={() => { setMode("idle"); void startCamera(); }}>Back to scanner</button>
          </div>
        ) : null}
        {mode === "camera" ? renderCamera() : null}
      </div>
    );
  }

  function renderCamera() {
    return (
      <div className="vin-overlay" role="dialog" aria-label="Scan VIN barcode">
        <div className="vin-overlay-inner">
          <div className="spread">
            <strong>Scan the VIN barcode</strong>
            <button className="btn secondary" onClick={closeCamera}>Cancel</button>
          </div>
          <div className={`vin-video-wrap ${flash ? "vin-flash" : ""}`}>
            <video ref={videoRef} muted playsInline autoPlay />
            <div className="vin-guide" />
            {flash ? <div className="vin-flash-check">✓ VIN read</div> : null}
          </div>
          <p className="muted" style={{ margin: "8px 0" }}>
            Point the camera at the VIN barcode on the driver door jamb or at the base of the windshield.
            {engine ? ` · ${engine}` : ""}
          </p>
          {scanNote ? <div className="notice">{scanNote}</div> : null}
          {error ? <div className="error">{error}</div> : null}
          {decoding ? <div className="notice">VIN read. Looking up year, make and model…</div> : null}
          <div className="stack">
            {torchSupported ? (
              <button className="btn secondary block" onClick={() => void toggleTorch()}>{torchOn ? "Turn flashlight off" : "Turn flashlight on"}</button>
            ) : null}
            {manualAllowed ? (
              <button
                className="linklike"
                onClick={() => {
                  stopCamera();
                  setMode("manual");
                }}
              >
                Barcode damaged? Enter VIN
              </button>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="card stack vin-step" style={{ marginTop: 12 }} data-testid="vin-step">
      <div className="spread">
        <strong>Required: Scan VIN</strong>
        <span className="pill gold-badge">Before {job.is_inspection ? "finishing" : "starting work"}</span>
      </div>
      <p className="muted" style={{ margin: 0 }}>
        On site, scan the VIN barcode on the vehicle. The year, make and model fill in automatically, so you don&apos;t type anything.
      </p>
      {error ? <div className="error">{error}</div> : null}

      {decoded ? (
        <div className="stack" data-testid="vin-confirm">
          <div className={`notice ${decoded.mismatch ? "vin-mismatch" : "vin-ok"}`}>
            <div className="muted">{pending?.method === "manual" ? "VIN entered manually" : pending?.method === "obd" ? "VIN read from the OBD-II port by the scanner" : "VIN scanned"}</div>
            <strong style={{ fontSize: 18, letterSpacing: 1 }}>{decoded.vin}</strong>
            {decoded.decoded ? (
              <div style={{ marginTop: 6 }}>
                <div><strong>{decoded.year} {decoded.make} {decoded.model}</strong>{decoded.trim ? ` · ${decoded.trim}` : ""}</div>
                {decoded.engine ? <div className="muted">Engine: {decoded.engine}</div> : null}
              </div>
            ) : (
              <div style={{ marginTop: 6 }} data-testid="vin-offline">
                {offlineVehicleLabel(decoded) ? <div><strong>{offlineVehicleLabel(decoded)}</strong> · model pending</div> : null}
                <div className="muted">{VIN_PENDING_MESSAGE} You can still confirm the VIN.</div>
              </div>
            )}
            <div className="muted" style={{ marginTop: 4 }}>Booked vehicle: {job.vehicle_year} {job.vehicle_make} {job.vehicle_model}</div>
          </div>
          {!decoded.checkDigitOk ? (
            <div className="notice vin-mismatch">
              <strong>Check digit warning:</strong> position 9 does not match the North American check digit. This is normal for some imported vehicles. Check the VIN on the car, then confirm or rescan.
            </div>
          ) : null}
          {decoded.mismatch ? (
            <div className="notice vin-mismatch">
              <strong>⚠ Vehicle mismatch:</strong> this VIN is a {decoded.decoded ? `${decoded.year} ${decoded.make} ${decoded.model}` : offlineVehicleLabel(decoded) || "different vehicle"}, but the booking says {job.vehicle_year} {job.vehicle_make} {job.vehicle_model} ({decoded.mismatchNote}). You can continue; the customer and Zippy will see this flag.
            </div>
          ) : null}
          <button className="btn primary block" disabled={saving} onClick={() => void confirm()}>
            {saving ? "Saving…" : "Confirm this vehicle"}
          </button>
          <button className="btn secondary block" disabled={saving} onClick={rescan}>Rescan</button>
        </div>
      ) : mode === "manual" ? (
        <div className="stack">
          <label>
            Enter the 17-character VIN
            <input
              value={manualVin}
              onChange={(e) => setManualVin(e.target.value.toUpperCase())}
              maxLength={18}
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              placeholder="VIN from the door jamb or windshield"
            />
          </label>
          <button className="btn primary block" disabled={decoding} onClick={() => void lookup(manualVin, "manual")}>{decoding ? "Looking up…" : "Look up VIN"}</button>
          <button className="btn secondary block" onClick={() => { setMode("idle"); void startCamera(); }}>Back to scanner</button>
        </div>
      ) : (
        <div className="stack">
          <button className="btn primary block" disabled={decoding} onClick={() => void startCamera()}>{decoding ? "Looking up vehicle…" : "Scan VIN barcode"}</button>
          {cameraFailed || manualAllowed ? (
            <button className="linklike" onClick={() => setMode("manual")}>Barcode damaged? Enter VIN</button>
          ) : null}
        </div>
      )}
      {mode === "camera" ? renderCamera() : null}
    </div>
  );
}

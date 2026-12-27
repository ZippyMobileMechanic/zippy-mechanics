"use client";

import { useEffect, useRef, useState } from "react";
import { ObdBleScanner, isAppleMobile, webBluetoothSupported, type ObdScanResult } from "@/lib/obd-ble";

export const BLUETOOTH_FALLBACK =
  "Scanner pairing works in Chrome on Android and on computers (Chrome or Edge). iPhone and iPad browsers, including Safari, can't connect to Bluetooth scanners. You can still enter codes by hand.";

type Props = {
  onResult: (result: ObdScanResult) => void;
  compact?: boolean;
};

/** Connect to a Zippy AI Scanner (BLE ELM327 plug) and read VIN, codes and battery voltage. */
export function ObdScannerPanel({ onResult, compact }: Props) {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [apple, setApple] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [device, setDevice] = useState("");
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const scannerRef = useRef<ObdBleScanner | null>(null);

  useEffect(() => {
    setSupported(webBluetoothSupported());
    setApple(isAppleMobile());
    return () => scannerRef.current?.disconnect();
  }, []);

  async function connectAndScan() {
    setError("");
    setBusy(true);
    try {
      let scanner = scannerRef.current;
      if (!scanner || !scanner.connected) {
        scanner = new ObdBleScanner();
        scannerRef.current = scanner;
        setStatus("Pick your Zippy AI Scanner in the Bluetooth list…");
        const name = await scanner.connect(() => {
          setConnected(false);
          setStatus("Scanner disconnected.");
        });
        setDevice(name);
        setConnected(true);
      }
      const result = await scanner.scanAll((s) => setStatus(s));
      setStatus("Scan complete.");
      onResult(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not connect to the scanner.";
      if (/cancel|chooser|User cancelled/i.test(msg)) setError("No scanner was picked. Tap Connect scanner to try again.");
      else setError(msg);
      setStatus("");
    } finally {
      setBusy(false);
    }
  }

  function disconnect() {
    scannerRef.current?.disconnect();
    setConnected(false);
    setStatus("Scanner disconnected.");
  }

  return (
    <div className="card stack obd-panel" data-obd-panel>
      <div className="spread">
        <strong>Zippy<sup className="tm">™</sup> AI Scanner</strong>
        {connected ? <span className="pill gold-badge">Connected{device ? " · " + device : ""}</span> : null}
      </div>
      {!compact ? (
        <p className="muted" style={{ margin: 0 }}>
          Plug the Bluetooth scanner into the car's OBD-II port (usually under the dashboard on the driver's side) and turn the ignition to ON. Then tap Connect scanner and pick it from the list.
        </p>
      ) : null}
      {supported === false ? (
        <div className="notice" data-obd-fallback>
          {apple ? "This iPhone or iPad browser can't connect to Bluetooth scanners. " : ""}
          {BLUETOOTH_FALLBACK}
        </div>
      ) : null}
      {supported ? (
        <div className="row">
          <button type="button" className="btn primary" disabled={busy} onClick={() => void connectAndScan()} data-obd-connect>
            {busy ? "Scanning…" : connected ? "Scan again" : "Connect scanner"}
          </button>
          {connected ? <button type="button" className="btn secondary" disabled={busy} onClick={disconnect}>Disconnect</button> : null}
        </div>
      ) : null}
      {status ? <div className="muted" data-obd-status>{status}</div> : null}
      {error ? <div className="error" role="alert">{error}</div> : null}
    </div>
  );
}

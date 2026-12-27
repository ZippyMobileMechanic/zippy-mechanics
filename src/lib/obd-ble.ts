/**
 * Web Bluetooth connection to common ELM327-compatible Bluetooth Low Energy OBD-II adapters
 * (the "BLE327" type plug sold as the Zippy AI Scanner).
 *
 * Browser support: Chrome and Edge on Android, Windows, macOS, Linux and ChromeOS.
 * Not supported: iPhone/iPad browsers (Safari, Chrome on iOS), Firefox, and most in-app web views.
 */

import { parseDtcResponse, parseProtocol, parseVinResponse, parseVoltageResponse, type DtcKind } from "./obd-elm";

type GattCharacteristic = {
  uuid: string;
  properties: { write: boolean; writeWithoutResponse: boolean; notify: boolean; indicate: boolean; read: boolean };
  value?: DataView;
  startNotifications(): Promise<GattCharacteristic>;
  writeValue?(data: BufferSource): Promise<void>;
  writeValueWithResponse?(data: BufferSource): Promise<void>;
  writeValueWithoutResponse?(data: BufferSource): Promise<void>;
  addEventListener(type: string, listener: (event: Event) => void): void;
  removeEventListener(type: string, listener: (event: Event) => void): void;
};
type GattService = {
  uuid: string;
  getCharacteristics(): Promise<GattCharacteristic[]>;
};
type GattServer = {
  connected: boolean;
  connect(): Promise<GattServer>;
  disconnect(): void;
  getPrimaryServices(): Promise<GattService[]>;
};
type BtDevice = {
  name?: string;
  gatt?: GattServer;
  addEventListener(type: string, listener: () => void): void;
};
type BluetoothApi = {
  requestDevice(options: { acceptAllDevices?: boolean; filters?: unknown[]; optionalServices?: string[] }): Promise<BtDevice>;
  getAvailability?(): Promise<boolean>;
};

const uuid16 = (short: string) => "0000" + short + "-0000-1000-8000-00805f9b34fb";

/** Services used by common BLE ELM327 adapters. Listed as optionalServices so they can be read after pairing. */
export const OBD_SERVICES: string[] = [
  uuid16("ffe0"), // HM-10 style (FFE0 / FFE1)
  uuid16("ffe5"),
  uuid16("fff0"), // FFF0 / FFF1 / FFF2
  uuid16("18f0"), // Vgate iCar and similar (18F0 / 2AF0 / 2AF1)
  uuid16("fff0".toLowerCase()),
  uuid16("ae00"),
  uuid16("fee0"),
  uuid16("fd00"),
  "6e400001-b5a3-f393-e0a9-e50e24dcca9e", // Nordic UART
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2", // some Vgate / Viecar units
  "49535343-fe7d-4ae5-8fa9-9fafd205e455", // ISSC transparent UART
];

/** Known write/notify pairs, tried first. */
const KNOWN_PAIRS: { service: string; write: string; notify: string }[] = [
  { service: uuid16("ffe0"), write: uuid16("ffe1"), notify: uuid16("ffe1") },
  { service: uuid16("fff0"), write: uuid16("fff2"), notify: uuid16("fff1") },
  { service: uuid16("fff0"), write: uuid16("fff1"), notify: uuid16("fff2") },
  { service: uuid16("18f0"), write: uuid16("2af1"), notify: uuid16("2af0") },
  { service: uuid16("18f0"), write: uuid16("2af0"), notify: uuid16("2af1") },
  { service: "6e400001-b5a3-f393-e0a9-e50e24dcca9e", write: "6e400002-b5a3-f393-e0a9-e50e24dcca9e", notify: "6e400003-b5a3-f393-e0a9-e50e24dcca9e" },
  { service: "49535343-fe7d-4ae5-8fa9-9fafd205e455", write: "49535343-8841-43f4-a8d4-ecbe34729bb3", notify: "49535343-1e4d-4bd9-ba61-23c647249616" },
];

function bluetooth(): BluetoothApi | null {
  if (typeof navigator === "undefined") return null;
  const bt = (navigator as Navigator & { bluetooth?: BluetoothApi }).bluetooth;
  return bt ?? null;
}

export function webBluetoothSupported(): boolean {
  return bluetooth() !== null && typeof window !== "undefined" && window.isSecureContext;
}

export function isAppleMobile(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
}

export type ObdScanResult = {
  deviceName: string;
  protocol: string;
  vin: string;
  voltage: number | null;
  stored: string[];
  pending: string[];
  permanent: string[];
  milOn: boolean | null;
  raw: Record<string, string>;
};

export class ObdBleScanner {
  private device: BtDevice | null = null;
  private writeChar: GattCharacteristic | null = null;
  private notifyChar: GattCharacteristic | null = null;
  private buffer = "";
  private waiter: { resolve: (text: string) => void; timer: number } | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  deviceName = "";

  private onValue = (event: Event) => {
    const ch = event.target as unknown as GattCharacteristic;
    const view = ch.value;
    if (!view) return;
    let text = "";
    for (let i = 0; i < view.byteLength; i++) text += String.fromCharCode(view.getUint8(i));
    this.buffer += text;
    if (this.buffer.includes(">") && this.waiter) {
      const w = this.waiter;
      this.waiter = null;
      window.clearTimeout(w.timer);
      const out = this.buffer;
      this.buffer = "";
      w.resolve(out);
    }
  };

  /** Must be called from a tap: opens the browser's Bluetooth device picker. */
  async connect(onDisconnect?: () => void): Promise<string> {
    const bt = bluetooth();
    if (!bt) throw new Error("Bluetooth pairing isn't available in this browser.");
    const device = await bt.requestDevice({ acceptAllDevices: true, optionalServices: [...new Set(OBD_SERVICES)] });
    this.device = device;
    this.deviceName = device.name || "OBD-II adapter";
    if (onDisconnect) device.addEventListener("gattserverdisconnected", onDisconnect);
    if (!device.gatt) throw new Error("That device doesn't offer a Bluetooth connection.");
    const server = await device.gatt.connect();
    const services = await server.getPrimaryServices();

    const charsByService = new Map<string, GattCharacteristic[]>();
    for (const s of services) {
      try {
        charsByService.set(s.uuid.toLowerCase(), await s.getCharacteristics());
      } catch {
        // Service not readable; skip.
      }
    }

    let write: GattCharacteristic | null = null;
    let notify: GattCharacteristic | null = null;
    for (const pair of KNOWN_PAIRS) {
      const chars = charsByService.get(pair.service);
      if (!chars) continue;
      const w = chars.find((c) => c.uuid.toLowerCase() === pair.write);
      const n = chars.find((c) => c.uuid.toLowerCase() === pair.notify);
      if (w && n && (w.properties.write || w.properties.writeWithoutResponse) && (n.properties.notify || n.properties.indicate)) {
        write = w;
        notify = n;
        break;
      }
    }
    if (!write || !notify) {
      // Unknown adapter: use any service that has a writable characteristic and a notify characteristic.
      for (const chars of charsByService.values()) {
        const n = chars.find((c) => c.properties.notify || c.properties.indicate);
        const w = chars.find((c) => c.properties.write || c.properties.writeWithoutResponse);
        if (n && w) {
          write = w;
          notify = n;
          break;
        }
      }
    }
    if (!write || !notify) {
      this.disconnect();
      throw new Error("Connected, but this device doesn't look like an ELM327 OBD-II adapter. Pick the scanner in the list and try again.");
    }
    this.writeChar = write;
    this.notifyChar = notify;
    notify.addEventListener("characteristicvaluechanged", this.onValue);
    await notify.startNotifications();
    return this.deviceName;
  }

  disconnect() {
    try {
      this.notifyChar?.removeEventListener("characteristicvaluechanged", this.onValue);
    } catch {
      // ignore
    }
    try {
      if (this.device?.gatt?.connected) this.device.gatt.disconnect();
    } catch {
      // ignore
    }
    this.writeChar = null;
    this.notifyChar = null;
  }

  get connected(): boolean {
    return Boolean(this.device?.gatt?.connected && this.writeChar);
  }

  /** Send one command and wait for the ">" prompt. Commands run one at a time. */
  command(cmd: string, timeoutMs = 6000): Promise<string> {
    const run = async () => {
      const ch = this.writeChar;
      if (!ch) throw new Error("The scanner is not connected.");
      this.buffer = "";
      const done = new Promise<string>((resolve) => {
        const timer = window.setTimeout(() => {
          if (this.waiter) {
            this.waiter = null;
            const out = this.buffer;
            this.buffer = "";
            resolve(out);
          }
        }, timeoutMs);
        this.waiter = { resolve, timer };
      });
      const bytes = new TextEncoder().encode(cmd + "\r");
      if (ch.properties.write && ch.writeValueWithResponse) await ch.writeValueWithResponse(bytes);
      else if (ch.properties.writeWithoutResponse && ch.writeValueWithoutResponse) await ch.writeValueWithoutResponse(bytes);
      else if (ch.writeValue) await ch.writeValue(bytes);
      else throw new Error("The scanner connection can't send commands.");
      return done;
    };
    const next = this.queue.then(run, run);
    this.queue = next.catch(() => undefined);
    return next;
  }

  /** ATZ, ATE0, ATL0, ATS0, ATH0, ATSP0. */
  async init(): Promise<void> {
    await this.command("ATZ", 5000);
    await sleep(800);
    await this.command("ATE0");
    await this.command("ATL0");
    await this.command("ATS0");
    await this.command("ATH0");
    await this.command("ATSP0");
  }

  /** Full read: protocol, VIN, voltage, stored, pending and permanent codes, check-engine light status. */
  async scanAll(progress?: (step: string) => void): Promise<ObdScanResult> {
    const raw: Record<string, string> = {};
    progress?.("Setting up the scanner…");
    await this.init();

    progress?.("Connecting to the car's computer…");
    // 0100 wakes the protocol search (can take several seconds the first time).
    raw["0100"] = await this.command("0100", 15000);
    if (/UNABLE TO CONNECT|BUS INIT:.*ERROR/i.test(raw["0100"])) {
      throw new Error("The scanner is paired, but it can't talk to the car. Turn the ignition to ON (engine can be off) and try again.");
    }
    raw["ATDP"] = await this.command("ATDP");

    progress?.("Reading battery voltage…");
    raw["ATRV"] = await this.command("ATRV");

    progress?.("Reading the VIN…");
    raw["0902"] = await this.command("0902", 10000);

    progress?.("Reading stored codes…");
    raw["03"] = await this.command("03", 10000);
    progress?.("Reading pending codes…");
    raw["07"] = await this.command("07", 10000);
    progress?.("Reading permanent codes…");
    raw["0A"] = await this.command("0A", 10000);
    raw["0101"] = await this.command("0101", 8000);

    const codes = (kind: DtcKind, key: string) => parseDtcResponse(raw[key] ?? "", kind);
    return {
      deviceName: this.deviceName,
      protocol: parseProtocol(raw["ATDP"] ?? ""),
      vin: parseVinResponse(raw["0902"] ?? ""),
      voltage: parseVoltageResponse(raw["ATRV"] ?? ""),
      stored: codes("stored", "03"),
      pending: codes("pending", "07"),
      permanent: codes("permanent", "0A"),
      milOn: parseMil(raw["0101"] ?? ""),
      raw,
    };
  }
}

/** Mode 01 PID 01: first data byte bit 7 is the check engine light. */
export function parseMil(raw: string): boolean | null {
  const hex = raw.replace(/[\s\r\n>]/g, "").toUpperCase();
  const i = hex.indexOf("4101");
  if (i < 0 || hex.length < i + 6) return null;
  const a = parseInt(hex.slice(i + 4, i + 6), 16);
  return Number.isFinite(a) ? (a & 0x80) !== 0 : null;
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

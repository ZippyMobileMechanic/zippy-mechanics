// Barcode reading for the VIN scanner.
// Uses the browser's native BarcodeDetector when it supports the VIN formats, otherwise zxing-wasm
// (ZXing-C++ compiled to WebAssembly), which works on iPhone Safari and other browsers without BarcodeDetector.

export const VIN_FORMATS_NATIVE = ["code_39", "code_128", "data_matrix", "qr_code"];
const VIN_FORMATS_ZXING = ["Code39", "Code128", "DataMatrix", "QRCode"] as const;

type DetectedBarcode = { rawValue: string; format: string };
interface NativeDetector {
  detect(source: CanvasImageSource): Promise<DetectedBarcode[]>;
}
type NativeDetectorCtor = {
  new (options?: { formats?: string[] }): NativeDetector;
  getSupportedFormats?: () => Promise<string[]>;
};

export type BarcodeReader = {
  engine: "native" | "zxing";
  read(source: HTMLCanvasElement): Promise<DetectedBarcode[]>;
};

type ZxingModule = typeof import("zxing-wasm/reader");
let zxingPromise: Promise<ZxingModule> | null = null;

async function loadZxing(): Promise<ZxingModule> {
  zxingPromise ??= (async () => {
    const mod = await import("zxing-wasm/reader");
    // Serve the .wasm from our own site instead of the default jsDelivr CDN.
    mod.prepareZXingModule({
      overrides: {
        locateFile: (path: string, prefix: string) => (path.endsWith(".wasm") ? "/zxing_reader.wasm" : prefix + path),
      },
    });
    return mod;
  })();
  return zxingPromise;
}

/** Preload the fallback decoder so the first scan is quick. */
export function preloadDecoder(): void {
  void loadZxing().catch(() => undefined);
}

export async function createBarcodeReader(preferNative = true): Promise<BarcodeReader> {
  const Ctor = (globalThis as unknown as { BarcodeDetector?: NativeDetectorCtor }).BarcodeDetector;
  if (preferNative && Ctor) {
    try {
      const supported = Ctor.getSupportedFormats ? await Ctor.getSupportedFormats() : VIN_FORMATS_NATIVE;
      const formats = VIN_FORMATS_NATIVE.filter((f) => supported.includes(f));
      // Code 39 is the usual VIN barcode format; without it the native detector is not enough.
      if (formats.includes("code_39")) {
        const detector = new Ctor({ formats });
        // Make sure the fallback is ready in case native detection throws at runtime.
        return {
          engine: "native",
          async read(source) {
            try {
              return await detector.detect(source);
            } catch {
              const z = await zxingRead(source);
              return z;
            }
          },
        };
      }
    } catch {
      // fall through to zxing
    }
  }
  await loadZxing();
  return { engine: "zxing", read: (source) => zxingRead(source) };
}

async function zxingRead(source: HTMLCanvasElement): Promise<DetectedBarcode[]> {
  const mod = await loadZxing();
  const ctx = source.getContext("2d", { willReadFrequently: true });
  if (!ctx || !source.width || !source.height) return [];
  const image = ctx.getImageData(0, 0, source.width, source.height);
  const results = await mod.readBarcodes(image, {
    formats: [...VIN_FORMATS_ZXING],
    tryHarder: true,
    tryRotate: true,
    tryInvert: true,
    maxNumberOfSymbols: 3,
  });
  return results.filter((r) => r.isValid && r.text).map((r) => ({ rawValue: r.text, format: String(r.format) }));
}

/** Owner's payment QR, labeled only "Scan to pay". Shown on the Zelle option of each payment form. */
export function ScanToPayQr() {
  return (
    <figure className="scan-to-pay" data-scan-to-pay>
      <figcaption>Scan to pay</figcaption>
      <img src="/pay/zelle-qr.png" width={648} height={648} alt="Scan to pay QR code" />
    </figure>
  );
}

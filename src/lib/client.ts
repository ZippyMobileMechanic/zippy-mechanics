export function apiBaseUrl(): string {
  const fromEnv = process.env.NEXT_PUBLIC_API_BASE_URL?.trim().replace(/\/$/, "") ?? "";
  if (typeof window === "undefined") return fromEnv;
  const stored = window.localStorage.getItem("zippy_api_base")?.trim().replace(/\/$/, "") ?? "";
  return stored || fromEnv;
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBaseUrl()}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "content-type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

export function money(cents: number): string {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

/**
 * Payment status text. Customer-facing pages pass customerFacing = true so the "zelle" method
 * (paid by scanning the payment QR) is shown as "Scan to pay" instead of "Zelle".
 */
export function paymentText(status: string, provider?: string, reference?: string, customerFacing = false): string {
  const labels: Record<string, string> = {
    unpaid: "Waiting for payment",
    mock_authorized: "Demo card authorized",
    mock_paid: "Demo payment captured",
    mock_refunded: "Demo hold released",
    stripe_requires_payment: "Waiting for card payment",
    stripe_authorized: "Card authorized",
    stripe_paid: "Card paid to Zippy",
    stripe_canceled: "Card hold released",
    zelle_pending: "Payment pending owner confirmation (Zelle)",
    cashapp_pending: "Payment pending owner confirmation (Cash App)",
    zelle_authorized: "Zelle confirmed",
    zelle_paid: "Zelle payment recorded",
    reward_covered: "Paid with Zippy Rewards points",
    zelle_refunded: "Zelle payment released",
    cashapp_authorized: "Cash App confirmed",
    cashapp_paid: "Cash App payment recorded",
    cashapp_refunded: "Cash App payment released",
  };
  if (customerFacing) {
    Object.assign(labels, {
      zelle_pending: "Payment pending owner confirmation (Scan to pay)",
      zelle_authorized: "Payment confirmed",
      zelle_paid: "Payment recorded",
      zelle_refunded: "Payment released",
    });
  }
  const label = labels[status] ?? status.replaceAll("_", " ");
  const method = provider === "zelle" ? (customerFacing ? "Scan to pay" : "Zelle") : provider === "cashapp" ? "Cash App" : "";
  const detail = reference ? ` · ${reference}` : "";
  return method && !label.startsWith(method) ? `${method}: ${label}${detail}` : `${label}${detail}`;
}

export function homeFor(role: string): string {
  if (role === "admin" || role === "staff") return "/admin";
  if (role === "mechanic") return "/mechanic";
  if (role === "dealership") return "/dealership";
  if (role === "fleet") return "/fleet";
  if (role === "insurer") return "/insurer";
  return "/customer";
}

export function when(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

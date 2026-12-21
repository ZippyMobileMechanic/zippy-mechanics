/** Where a requester (driver, dealership, or fleet owner) tracks one of their jobs. */
export function requesterJobPath(kind: string, id: string): string {
  if (kind === "dealership") return "/dealership/jobs/" + id;
  if (kind === "fleet") return "/fleet/jobs/" + id;
  if (kind === "insurer") return "/insurer/jobs/" + id;
  return "/customer/jobs/" + id;
}

export function requesterPath(role: string, id: string): string {
  return requesterJobPath(role, id);
}

export function requesterHome(kind: string): string {
  if (kind === "dealership") return "/dealership";
  if (kind === "fleet") return "/fleet";
  if (kind === "insurer") return "/insurer";
  return "/customer";
}

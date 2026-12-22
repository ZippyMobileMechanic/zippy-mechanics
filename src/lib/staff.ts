import { currentUser, type SessionUser } from "./auth";
import { sql } from "./db";

export type StaffRole = "account_manager" | "sales_manager" | "admin";
export type DeskRole = "owner" | StaffRole;

export const STAFF_ROLES: StaffRole[] = ["account_manager", "sales_manager", "admin"];
export const STAFF_ROLE_LABEL: Record<StaffRole, string> = {
  account_manager: "Account Manager",
  sales_manager: "Sales Manager",
  admin: "Admin",
};

/** Areas of the owner desk. */
export type DeskArea =
  | "mechanics" // mechanic applications, screening, approvals, mechanic list
  | "customers" // customer accounts
  | "customers_edit" // edit customer contact details
  | "bookings" // jobs / bookings list
  | "bookings_edit" // assign mechanics, cancel bookings
  | "business" // dealership, fleet and insurance accounts
  | "leads" // full-time hire requests and Join-for-free sign-ups
  | "stats" // page visits and sign-up stats
  | "finance" // payouts, owner earnings, payout overrides, fees
  | "staff" // manage staff
  | "support"; // support tickets from the /support form

const PERMISSIONS: Record<DeskRole, DeskArea[]> = {
  owner: ["mechanics", "customers", "customers_edit", "bookings", "bookings_edit", "business", "leads", "stats", "finance", "staff", "support"],
  admin: ["mechanics", "customers", "customers_edit", "bookings", "bookings_edit", "business", "leads", "stats", "support"],
  account_manager: ["mechanics", "customers", "customers_edit", "bookings", "bookings_edit", "support"],
  sales_manager: ["customers", "business", "leads", "stats"],
};

export const DESK_LABEL: Record<DeskRole, string> = { owner: "Owner", ...STAFF_ROLE_LABEL };

export type DeskAccess = {
  user: SessionUser;
  deskRole: DeskRole;
  areas: DeskArea[];
};

export function areasFor(role: DeskRole): DeskArea[] {
  return PERMISSIONS[role];
}

export function can(access: DeskAccess, area: DeskArea): boolean {
  return access.areas.includes(area);
}

/** The signed-in owner or active staff member, with their desk role. Null for anyone else. */
export async function currentDesk(): Promise<DeskAccess | null> {
  const user = await currentUser();
  if (!user) return null;
  if (user.role === "admin") return { user, deskRole: "owner", areas: PERMISSIONS.owner };
  if (user.role !== "staff") return null;
  const rows = await sql<{ staff_role: StaffRole; status: string }>(
    "select staff_role, status from staff_members where user_id = $1",
    [user.id],
  );
  const staff = rows[0];
  if (!staff || staff.status !== "active" || !STAFF_ROLES.includes(staff.staff_role)) return null;
  return { user, deskRole: staff.staff_role, areas: PERMISSIONS[staff.staff_role] };
}

/** Require a signed-in owner or staff member who may use `area`. */
export async function requireDesk(area: DeskArea): Promise<DeskAccess | Response> {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const access = await currentDesk();
  if (!access || !can(access, area)) {
    return Response.json({ error: "You do not have access to that." }, { status: 403 });
  }
  return access;
}

export function isDeskResponse(value: DeskAccess | Response): value is Response {
  return value instanceof Response;
}

/** Normalize a US phone number to 10 digits, or null if it is not a valid US number. */
export function normalizePhone(input: string): string | null {
  let digits = String(input ?? "").replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) digits = digits.slice(1);
  if (digits.length !== 10) return null;
  if (/^[01]/.test(digits) || /^\d{3}[01]/.test(digits)) return null;
  return digits;
}

export function formatPhone(digits: string): string {
  if (digits.length !== 10) return digits;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

export function isStaffRole(value: unknown): value is StaffRole {
  return typeof value === "string" && (STAFF_ROLES as string[]).includes(value);
}

/** Placeholder email for staff accounts (staff sign in by phone). */
export function staffEmail(phone: string): string {
  return `staff-${phone}@staff.zippy.invalid`;
}

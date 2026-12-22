/** Support contact details shared by server and client components (no database imports). */
export const SUPPORT_EMAIL = "zippymechanicsupport@gmail.com";
export const SERVICE_EMAIL = "zippymechanicservice@gmail.com";

export const SUPPORT_TOPICS = ["Booking", "Payment", "Mechanic account", "App problem", "Other"] as const;
export type SupportTopic = (typeof SUPPORT_TOPICS)[number];

export const SUPPORT_CONFIRMATION = "Thanks — we'll reply from " + SUPPORT_EMAIL;


import { redirect } from "next/navigation";

/**
 * The customer monthly membership plan was removed; customers pay per repair.
 * Old links and bookmarks to this page go to the customer home instead.
 */
export default function MembershipRemovedPage() {
  redirect("/customer");
}

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { AGREEMENT_SIGN_PATH } from "@/lib/agreement-copy";

/** Dashboard banner shown to approved contractors who have not signed the current agreement. */
export function AgreementBanner() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    api<{ signed: boolean; profileStatus: string }>("/api/mechanic/agreement")
      .then((s) => setShow(s.profileStatus === "approved" && !s.signed))
      .catch(() => undefined);
  }, []);
  if (!show) return null;
  return (
    <div className="notice agreement-banner" id="agreement-banner" style={{ marginTop: 12 }}>
      <strong>Please sign your Independent Contractor Agreement.</strong> You can accept jobs once it is signed.
      <div style={{ marginTop: 8 }}>
        <Link className="btn primary" href={AGREEMENT_SIGN_PATH}>Sign agreement</Link>
      </div>
    </div>
  );
}

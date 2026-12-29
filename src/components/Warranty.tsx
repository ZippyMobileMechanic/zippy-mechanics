"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./Warranty.module.css";

function Shield() {
  return (
    <svg className={styles.shield} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

export function WarrantyBanner() {
  const pathname = usePathname() || "/";
  const hidden = ["/admin", "/staff", "/mechanic", "/partner"];
  if (hidden.some((prefix) => pathname === prefix || pathname.startsWith(prefix + "/"))) return null;
  return (
    <Link href="/warranty" className={styles.banner} data-warranty-banner>
      <span className={styles.full}><span aria-hidden="true">★ </span>36-Month / 36,000-Mile Parts Warranty: every part we replace is guaranteed to work<span aria-hidden="true"> ★</span></span>
      <span className={styles.medium}><span aria-hidden="true">★ </span>36-Month / 36,000-Mile Parts Warranty<span aria-hidden="true"> ★</span></span>
      <span className={styles.short}><span aria-hidden="true">★ </span>36-Month / 36K-Mile Parts Warranty<span aria-hidden="true"> ★</span></span>
    </Link>
  );
}

export function WarrantyNote() {
  return (
    <div className={styles.note} data-warranty-note>
      <Shield />
      <div>
        <Link href="/warranty">Covered by our 36-month / 36,000-mile parts warranty</Link>
        <span className={styles.detail}>Applies to parts Zippy replaces during the repair. Labor to reinstall is not included.</span>
      </div>
    </div>
  );
}

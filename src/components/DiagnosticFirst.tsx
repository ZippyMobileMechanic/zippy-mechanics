import Link from "next/link";
import { SERVICE_BY_ID } from "@/lib/catalog";
import { StartsAtPrice } from "@/components/StartsAtPrice";
import { DIAGNOSTIC_FIRST_HREF, DIAGNOSTIC_FIRST_LABEL, DIAGNOSTIC_FIRST_TEXT } from "@/lib/diagnostic-first";
import styles from "./DiagnosticFirst.module.css";

export function DiagnosticFirstOption({ onSelect, selected = false, disabled = false }: {
  onSelect?: () => void;
  selected?: boolean;
  disabled?: boolean;
}) {
  const price = SERVICE_BY_ID.diagnostics.startingPriceCents;
  return (
    <div className={styles.box} data-diagnostic-first>
      {onSelect ? (
        <button type="button" className={`btn primary block ${styles.action}`} aria-pressed={selected} disabled={disabled} onClick={onSelect}>
          {selected ? "✓ " : ""}{DIAGNOSTIC_FIRST_LABEL}
        </button>
      ) : (
        <Link className={`btn primary block ${styles.action}`} href={DIAGNOSTIC_FIRST_HREF}>
          {DIAGNOSTIC_FIRST_LABEL}
        </Link>
      )}
      <div className={styles.note}>
        {DIAGNOSTIC_FIRST_TEXT}
        {typeof price === "number" ? (
          <span className={styles.price}>Diagnostics labor: <StartsAtPrice cents={price} /></span>
        ) : null}
      </div>
    </div>
  );
}

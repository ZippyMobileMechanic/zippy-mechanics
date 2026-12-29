"use client";

import Link from "next/link";
import type { MouseEvent } from "react";
import { money } from "@/lib/client";

/**
 * Customer-facing service price, shown as "Starts at $X*".
 * The small asterisk links to the Pricing section of the Terms page.
 * The explanation itself is only on that page, never next to the price.
 */
export function StartsAtPrice({ cents }: { cents: number }) {
  return (
    <span className="starts-at-price">
      Starts at {money(cents)}
      <Link
        href="/terms#pricing"
        className="starts-at-star"
        aria-label="Pricing details"
        onClick={(event: MouseEvent<HTMLAnchorElement>) => event.stopPropagation()}
      >
        *
      </Link>
    </span>
  );
}

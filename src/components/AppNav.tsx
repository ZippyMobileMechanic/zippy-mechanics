"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function AppNav({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav className="nav" style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}>
      {items.map((item) => (
        <Link key={item.href} href={item.href} className={path === item.href || path.startsWith(item.href + "/") ? "active" : ""}>
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

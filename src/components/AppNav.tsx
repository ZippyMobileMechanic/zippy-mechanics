"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

function isActive(path: string, href: string): boolean {
  if (path === href) return true;
  if (href === "/customer" || href === "/dealership" || href === "/mechanic") {
    return path.startsWith(`${href}/jobs`);
  }
  if (href === "/customer/membership") return path.startsWith("/customer/membership");
  return path.startsWith(`${href}/`);
}

export function AppNav({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav className="nav" style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}>
      {items.map((item) => (
        <Link key={item.href} href={item.href} className={isActive(path, item.href) ? "active" : ""}>
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

import Link from "next/link";

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link className="brand" href={href}>
      <span className="brand-mark" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <path d="M13 2 4 14h7l-1 8 10-14h-7l0-6Z" fill="currentColor" />
        </svg>
      </span>
      <span>
        Zippy Mechanics
        <small>Lake County, on the way</small>
      </span>
    </Link>
  );
}

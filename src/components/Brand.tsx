import Link from "next/link";

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link className="brand" href={href}>
      <span className="brand-mark" aria-hidden="true">
        <img src="/mascot/zippy-128.webp" width={38} height={38} alt="" />
      </span>
      <span>
        Zippy Mechanics<sup className="tm">™</sup>
        <small>Illinois, on the way</small>
      </span>
    </Link>
  );
}

export function DemoBanner({ email }: { email: string }) {
  if (!email.endsWith("@zippy.demo")) return null;
  return <div className="notice">Demo account. This login is for trying Zippy Mechanics. It is not a real customer, mechanic, dealership, or fleet owner.</div>;
}

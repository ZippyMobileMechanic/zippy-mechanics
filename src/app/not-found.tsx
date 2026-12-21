import Link from "next/link";
import { Brand } from "@/components/Brand";
import { Mascot } from "@/components/Mascot";

export default function NotFound() {
  return (
    <main className="shell">
      <Brand />
      <div className="card empty-state" style={{ marginTop: 24 }}>
        <Mascot size={200} priority />
        <h1>That page took a wrong turn</h1>
        <p className="muted">Zippy could not find this page. Head back home to book a mechanic.</p>
        <Link className="btn primary block" href="/">Back to Zippy Mechanics</Link>
      </div>
    </main>
  );
}

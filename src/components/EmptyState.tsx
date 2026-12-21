import { Mascot } from "./Mascot";

export function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <div className="card muted empty-state">
      <Mascot size={84} />
      <div>{children}</div>
    </div>
  );
}

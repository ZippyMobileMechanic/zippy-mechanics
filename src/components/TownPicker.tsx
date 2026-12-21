"use client";

import { useMemo, useState } from "react";
import { TOWNS } from "@/lib/catalog";

export function TownPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (town: string) => void;
}) {
  const [query, setQuery] = useState("");
  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const pool = needle ? TOWNS.filter((town) => town.name.toLowerCase().includes(needle)) : TOWNS;
    return pool.slice(0, 8);
  }, [query]);

  return (
    <div className="town-picker">
      <label>
        {label}
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search an Illinois town"
          autoComplete="off"
        />
      </label>
      <div className="muted">Selected: {value}, IL</div>
      <div className="town-results">
        {matches.length === 0 ? <div className="muted">No Illinois town matches that search.</div> : null}
        {matches.map((town) => (
          <button
            type="button"
            key={town.name}
            className={`chip ${town.name === value ? "on" : ""}`}
            onClick={() => {
              onChange(town.name);
              setQuery("");
            }}
          >
            {town.name}
          </button>
        ))}
      </div>
    </div>
  );
}

"use client";

import { isInPersonService } from "@/lib/in-person-quotes";
import { DiagnosticFirstOption } from "@/components/DiagnosticFirst";
import { DIAGNOSTIC_FIRST_TEXT, diagnosticSubmission, leaveDiagnosticFirst, startDiagnosticFirst, type DiagnosticFirst } from "@/lib/diagnostic-first";

import { WarrantyNote } from "@/components/Warranty";
import { StartsAtPrice } from "@/components/StartsAtPrice";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AppNav } from "@/components/AppNav";
import { Brand } from "@/components/Brand";
import { MapView } from "@/components/MapView";
import { findTown, isServiceId, SERVICE_BY_ID, SERVICES, TOWNS, type ServiceId } from "@/lib/catalog";
import { api, money, when } from "@/lib/client";
import { TownPicker } from "@/components/TownPicker";
import { formatMiles } from "@/lib/geo";
import { currentPosition, nearestTown } from "@/lib/native";

type Mechanic = {
  id: string;
  name: string;
  bio: string;
  city: string;
  lat: number;
  lng: number;
  skills: string[];
  certifications: string[];
  rating: number;
  ratingCount: number;
  miles: number;
  quote: {
    laborCents: number;
    travelCents: number;
    partsCents: number;
    totalCents: number;
    platformFeeCents: number;
    platformFeePercent?: number;
    mechanicPayoutCents: number;
    laborCoveredCents: number;
    customerLaborCents: number;
  };
};

export default function BookPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [town, setTown] = useState("Libertyville");
  const [year, setYear] = useState("2018");
  const [make, setMake] = useState("Toyota");
  const [model, setModel] = useState("Camry");
  const [service, setService] = useState("battery");
  const [problem, setProblem] = useState("The car will not start and the battery seems dead.");
  const [diagnostic, setDiagnostic] = useState<DiagnosticFirst | null>(null);
  const [chosenService, setChosenService] = useState(false);
  const [mechanics, setMechanics] = useState<Mechanic[]>([]);
  const [unassignedQuote, setUnassignedQuote] = useState<Mechanic["quote"] | null>(null);
  const [openSlots, setOpenSlots] = useState<string[]>([]);
  const [picked, setPicked] = useState<Mechanic | null>(null);
  const [slots, setSlots] = useState<string[]>([]);
  const [slot, setSlot] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reward, setReward] = useState<"" | "oil_change" | "multipoint">("");
  const [rewardBalance, setRewardBalance] = useState<number | null>(null);
  const rewardInfo = reward === "oil_change"
    ? { label: "Free Oil Change", points: 10000, service: "oil" }
    : reward === "multipoint"
      ? { label: "Free Routine Service Multi-Point Inspection", points: 25000, service: "multipoint" }
      : null;

  const place = findTown(town) ?? TOWNS.find((item) => item.name === "Libertyville") ?? TOWNS[0];
  const pins = useMemo(
    () => [
      { lat: place.lat, lng: place.lng, label: "Your car", kind: "you" as const },
      ...mechanics.map((mechanic) => ({ lat: mechanic.lat, lng: mechanic.lng, label: mechanic.name, kind: "mechanic" as const })),
    ],
    [place, mechanics],
  );

  useEffect(() => {
    void (async () => {
      const me = await api<{ user: { role: string } | null }>("/api/me");
      if (!me.user || me.user.role !== "customer") {
        // Keep the requested service (for example from a home page Common Services tile) through sign-up.
        // Logged-out visitors are mostly new customers, so send them to customer sign-up (which links to log in)
        // instead of the "Welcome back" log-in page. Someone signed in with another role still goes to log in.
        const here = window.location.pathname + window.location.search;
        if (me.user) {
          router.replace("/login");
          return;
        }
        router.replace("/signup?role=customer&next=" + encodeURIComponent(here));
        return;
      }
      const params = new URLSearchParams(window.location.search);
      const wantedService = params.get("service") ?? "";
      if (params.get("diagnosticFirst") === "1" && !params.get("reward")) {
        const next = startDiagnosticFirst(null, "");
        setDiagnostic(next);
        setService("diagnostics");
        setProblem(next.generated);
      } else if (isServiceId(wantedService) && !params.get("reward")) {
        setService(wantedService);
        setChosenService(true);
        setProblem(SERVICE_BY_ID[wantedService as ServiceId].blurb);
      }
      const wanted = new URLSearchParams(window.location.search).get("reward");
      if (wanted === "oil_change" || wanted === "multipoint") {
        setReward(wanted);
        setService(wanted === "oil_change" ? "oil" : "multipoint");
        setProblem(wanted === "oil_change"
          ? "Zippy Rewards: free oil change redeemed with loyalty points."
          : "Zippy Rewards: free routine service multi-point inspection redeemed with loyalty points.");
        const rewards = await api<{ balance: number }>("/api/rewards");
        setRewardBalance(rewards.balance);
      }
    })().catch(() => router.replace("/signup?role=customer&next=" + encodeURIComponent(window.location.pathname + window.location.search)));
  }, [router]);

  function chooseDiagnosticFirst() {
    if (diagnostic || busy || reward) return;
    const next = startDiagnosticFirst(
      chosenService ? service : null,
      problem,
      chosenService ? "" : "The car will not start and the battery seems dead.",
    );
    setDiagnostic(next);
    setService("diagnostics");
    setProblem(next.generated);
    setPicked(null);
  }

  function selectService(id: ServiceId) {
    if (diagnostic) {
      setProblem(leaveDiagnosticFirst(diagnostic, problem, id));
      setDiagnostic(null);
    }
    setChosenService(true);
    setService(id);
  }

  async function useMyLocation() {
    setError("");
    setBusy(true);
    try {
      const position = await currentPosition();
      const townMatch = nearestTown(TOWNS, position.lat, position.lng);
      setTown(townMatch.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read your location.");
    } finally {
      setBusy(false);
    }
  }

  async function findMechanics() {
    setError("");
    setBusy(true);
    try {
      const data = await api<{ mechanics: Mechanic[]; unassignedQuote?: Mechanic["quote"]; openSlots?: string[] }>(
        `/api/mechanics?lat=${place.lat}&lng=${place.lng}&service=${service}`,
      );
      setMechanics(data.mechanics);
      setUnassignedQuote(data.unassignedQuote ?? null);
      setOpenSlots(data.openSlots ?? []);
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not find mechanics.");
    } finally {
      setBusy(false);
    }
  }

  async function choose(mechanic: Mechanic) {
    setPicked(mechanic);
    setError("");
    const data = await api<{ slots: string[] }>(`/api/mechanics/${mechanic.id}/slots`);
    setSlots(data.slots);
    setSlot(data.slots[0] ?? "");
    setStep(3);
  }

  /** Nobody approved covers this spot or service: continue without picking a mechanic. Zippy assigns one. */
  function continueUnassigned() {
    if (!unassignedQuote) return;
    setError("");
    setPicked({
      id: "",
      name: "A mechanic is being assigned shortly",
      bio: "",
      city: town,
      lat: place.lat,
      lng: place.lng,
      skills: [],
      certifications: [],
      rating: 0,
      ratingCount: 0,
      miles: 0,
      quote: unassignedQuote,
    });
    setSlots(openSlots);
    setSlot(openSlots[0] ?? "");
    setStep(3);
  }

  async function book() {
    if (!picked || !slot) return;
    setBusy(true);
    setError("");
    try {
      if (reward) {
        const result = await api<{ id: string }>("/api/rewards/redeem", {
          method: "POST",
          body: JSON.stringify({
            reward,
            mechanicId: picked.id || undefined,
            problem,
            vehicleYear: Number(year),
            vehicleMake: make,
            vehicleModel: model,
            locationLabel: `${town}, IL`,
            lat: place.lat,
            lng: place.lng,
            scheduledAt: slot,
          }),
        });
        router.push(`/customer/jobs/${result.id}`);
        return;
      }
      const result = await api<{ id: string }>("/api/jobs", {
        method: "POST",
        body: JSON.stringify({
          mechanicId: picked.id || undefined,
          serviceType: service,
          problem: diagnosticSubmission(diagnostic, problem),
          vehicleYear: Number(year),
          vehicleMake: make,
          vehicleModel: model,
          locationLabel: `${town}, IL`,
          lat: place.lat,
          lng: place.lng,
          scheduledAt: slot,
        }),
      });
      if (isInPersonService(service)) {
        router.push("/customer/jobs/" + result.id);
        return;
      }
      router.push(`/pay/${result.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not book.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <Brand href="/customer" />
      {step === 1 && !reward ? (
        <div style={{ marginTop: 14 }}>
          <DiagnosticFirstOption onSelect={chooseDiagnosticFirst} selected={Boolean(diagnostic)} disabled={busy} />
        </div>
      ) : null}
      <h1 style={{ marginTop: 16 }}>{rewardInfo ? "Redeem your reward" : step === 1 ? "What does the car need?" : step === 2 ? "Nearby mechanics" : "Confirm the visit"}</h1>
      {rewardInfo ? (
        <div className="notice" id="reward-booking">
          <strong>Zippy Rewards: {rewardInfo.label}</strong> for {rewardInfo.points.toLocaleString("en-US")} points.
          {rewardBalance !== null ? ` Your balance: ${rewardBalance.toLocaleString("en-US")} points.` : ""}
          {" "}You pay $0 for this visit. Pick a mechanic, time, and place like a normal booking. The mechanic is still paid; Zippy covers the cost.
          {rewardBalance !== null && rewardBalance < rewardInfo.points ? <div className="error">You don&apos;t have enough points for this reward yet.</div> : null}
        </div>
      ) : null}
      {error ? <div className="error">{error}</div> : null}

      {step !== 3 || !picked ? <WarrantyNote /> : null}

      {step === 1 ? (
        <form className="card stack" onSubmit={(event) => { event.preventDefault(); void findMechanics(); }}>
          <TownPicker label="Where is the car?" value={town} onChange={setTown} />
          <button type="button" className="btn secondary block" disabled={busy} onClick={() => void useMyLocation()}>
            Use my location
          </button>
          <div className="row">
            <label style={{ flex: 1 }}>Year<input value={year} onChange={(e) => setYear(e.target.value)} inputMode="numeric" /></label>
            <label style={{ flex: 1 }}>Make<input value={make} onChange={(e) => setMake(e.target.value)} /></label>
          </div>
          <label>Model<input value={model} onChange={(e) => setModel(e.target.value)} /></label>
          {reward ? null : (
          <div className="chips">
            {SERVICES.map((item) => (
              <button type="button" key={item.id} className={`chip ${service === item.id ? "on" : ""}`} onClick={() => selectService(item.id)}>
                {item.label}
                {item.quoteInPerson ? <span className="muted"> · Quote in person</span> : null}
              </button>
            ))}
          </div>
          )}
          <label>Describe the problem
            <textarea value={problem} onChange={(e) => setProblem(e.target.value)} />
          </label>
          <button className="btn primary block" disabled={busy}>{busy ? "Looking…" : "See nearby mechanics"}</button>
        </form>
      ) : null}

      {step === 2 ? (
        <div className="stack">
          <MapView pins={pins} />
          {mechanics.length === 0 ? (
            <div className="card stack" id="assigning-soon">
              <strong>A mechanic is being assigned shortly</strong>
              <div className="muted">You can still request this service here. Zippy will assign a mechanic for your visit.</div>
              {unassignedQuote ? (
                <div className="spread">
                  <span className="muted">{isInPersonService(service) ? SERVICE_BY_ID[service as ServiceId].label : "Estimate"}</span>
                  <span className="price">{isInPersonService(service) ? "Quote in person" : service === "key_programming" || service === "towing" ? "Quote on request" : <StartsAtPrice cents={unassignedQuote.laborCents} />}</span>
                </div>
              ) : null}
              <button type="button" className="btn primary block" disabled={!unassignedQuote} onClick={() => continueUnassigned()}>
                {reward ? "Continue with this reward" : "Continue to request"}
              </button>
            </div>
          ) : null}
          {mechanics.map((mechanic) => (
            <div key={mechanic.id} role="button" tabIndex={0} className="card mechanic" onClick={() => void choose(mechanic)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); void choose(mechanic); } }} style={{ textAlign: "left", cursor: "pointer" }}>
              <div className="spread">
                <strong>{mechanic.name}</strong>
                <span className="stars">{mechanic.rating.toFixed(1)} ★</span>
              </div>
              <div className="muted">{mechanic.city} · {formatMiles(mechanic.miles)} · {mechanic.ratingCount} ratings</div>
              <div className="chips">
                {mechanic.certifications.map((cert) => <span className="pill ink" key={cert}>{cert}</span>)}
              </div>
              <div className="muted">{mechanic.skills.join(" · ")}</div>
              <div className="spread">
                <span className="muted">{isInPersonService(service) ? SERVICE_BY_ID[service as ServiceId].label : "Estimate"}</span>
                <span className="price">{isInPersonService(service) ? "Quote in person" : service === "key_programming" || service === "towing" ? "Quote on request" : <StartsAtPrice cents={mechanic.quote.laborCents} />}</span>
              </div>
            </div>
          ))}
          <button className="btn secondary block" onClick={() => setStep(1)}>Back</button>
        </div>
      ) : null}

      {step === 3 && picked ? (
        <div className="stack">
          {diagnostic ? (
            <div className="notice">
              <strong>{SERVICE_BY_ID.diagnostics.label}</strong>
              <div>{DIAGNOSTIC_FIRST_TEXT}</div>
              <div style={{ whiteSpace: "pre-wrap", marginTop: 4 }}>{diagnosticSubmission(diagnostic, problem)}</div>
            </div>
          ) : null}
          <div className="card stack">
            <div className="spread">
              <strong>{picked.name}</strong>
              {picked.id ? <span>{formatMiles(picked.miles)}</span> : null}
            </div>
            <p className="muted">{picked.bio}</p>
            <label>Arrival window
              <select value={slot} onChange={(e) => setSlot(e.target.value)}>
                {slots.map((item) => <option key={item} value={item}>{when(item)}</option>)}
              </select>
            </label>
          </div>
          {service === "key_programming" || service === "towing" ? (
            <div className="notice">Quote on request: the technician will confirm the price for this {service === "towing" ? "towing" : "key programming"} job.</div>
          ) : null}
          {isInPersonService(service) ? (
            <div className="card split">
              <div className="spread"><strong>{SERVICE_BY_ID[service as ServiceId].label}</strong><strong className="price">Quote in person</strong></div>
              <div className="notice">No payment is needed to request this visit. Your mechanic will send the final price after seeing the vehicle for you to approve.</div>
            </div>
          ) : (
          <div className="card split">
            <div className="spread"><span>Labor</span><span>{money(picked.quote.laborCents)}</span></div>
            <div className="spread"><span>Travel</span><span>{money(picked.quote.travelCents)}</span></div>
            <div className="spread"><span>Parts</span><span>{picked.quote.partsCents > 0 ? money(picked.quote.partsCents) : "Quoted after diagnosis"}</span></div>
            {rewardInfo ? (
              <>
                <div className="spread"><span>Normal price</span><span><StartsAtPrice cents={picked.quote.laborCents + picked.quote.travelCents + picked.quote.partsCents} /></span></div>
                <div className="spread"><span>Zippy Rewards ({rewardInfo.points.toLocaleString("en-US")} points)</span><span>-{money(picked.quote.laborCents + picked.quote.travelCents + picked.quote.partsCents)}</span></div>
                <div className="spread"><strong>Customer total</strong><strong>{money(0)}</strong></div>
              </>
            ) : (
              <div className="spread"><strong>Customer total</strong><strong>{money(picked.quote.totalCents)}</strong></div>
            )}
            <div className="spread"><span>Mechanic payout</span><span>{money(picked.quote.mechanicPayoutCents)}</span></div>
            <div className="muted" style={{ fontSize: "0.75rem", lineHeight: 1.3 }}>Mechanic payout is based on labor and travel. Zippy buys the parts after payment.</div>
            <div className="spread"><span>User fee (25% of labor + markup)</span><span>{money(picked.quote.platformFeeCents)}</span></div>
          <div className="muted" data-user-fee-note style={{ fontSize: "0.75rem", lineHeight: 1.3 }}>Keeps Zippy up and running.</div>
            <div className="notice">{rewardInfo ? "No payment is needed. The points are deducted when you book, and the mechanic is notified right away." : "Next you pay Zippy directly: scan to pay or Cash App $ZippyMechanics. The mechanic sees the request after payment is confirmed."}</div>
          </div>
          )}
          <WarrantyNote />
          <button className="btn primary block" disabled={busy || !slot} onClick={() => void book()}>
            {busy ? "Booking…" : isInPersonService(service) ? "Request in-person quote visit" : rewardInfo ? `Redeem ${rewardInfo.points.toLocaleString("en-US")} points and book` : "Continue to payment"}
          </button>
          <button className="btn secondary block" onClick={() => setStep(2)}>Back</button>
        </div>
      ) : null}

      <AppNav items={[{ href: "/customer", label: "Home" }, { href: "/customer/book", label: "Book" }]} />
    </main>
  );
}

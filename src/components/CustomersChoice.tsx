"use client";

import { useEffect, useState } from "react";

type ReviewType = "Customer" | "Dealership" | "Mechanic";
type IllustrativeReview = { type: ReviewType; name: string; town: string; text: string };

const REVIEWS: IllustrativeReview[] = [
  { type: "Customer", name: "Sarah M.", town: "Naperville", text: "The mechanic came to my driveway before work and had my brakes done by the time I finished my coffee." },
  { type: "Customer", name: "Daniel R.", town: "Schaumburg", text: "Booked a battery replacement on my phone and got a clear price up front. No tow truck needed." },
  { type: "Customer", name: "Alicia P.", town: "Evanston", text: "Loved getting photos of what was worn before any work started. Felt honest and easy." },
  { type: "Customer", name: "Tom H.", town: "Oak Park", text: "My check engine light came on and a Zippy tech diagnosed it in my office parking lot the same day." },
  { type: "Customer", name: "Renee C.", town: "Aurora", text: "The oil change was quick, tidy, and I never had to leave the house." },
  { type: "Dealership", name: "Mike T.", town: "Libertyville", text: "Having a mobile tech diagnose trade-ins right on our lot saves us a trip to the service bay." },
  { type: "Dealership", name: "Karen L.", town: "Orland Park", text: "We hired two full-time techs through Zippy and scheduling has been simple from day one." },
  { type: "Dealership", name: "James W.", town: "Downers Grove", text: "Quick turnaround on lot prep, and the stock numbers keep every job organized." },
  { type: "Dealership", name: "Nina F.", town: "Elgin", text: "The pre-sale inspections on our used inventory come back with clear photos and notes." },
  { type: "Mechanic", name: "Andre K.", town: "Waukegan", text: "I set my own radius and hours, and I like seeing the payout on each job before I accept." },
  { type: "Mechanic", name: "Tanya G.", town: "Arlington Heights", text: "Steady calls close to home, and the app keeps quotes and job notes in one place." },
  { type: "Mechanic", name: "Kevin D.", town: "Joliet", text: "Working as a 1099 on my own schedule lets me fit side jobs around my main work." },
  { type: "Mechanic", name: "Sofia R.", town: "Palatine", text: "The sign-on bonus progress bar keeps me motivated, and customers are usually ready when I arrive." },
  { type: "Mechanic", name: "Omar J.", town: "Skokie", text: "I like that the VIN scan and job details are all there before I head out." },
];

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function Card({ review, hidden }: { review: IllustrativeReview; hidden?: boolean }) {
  return (
    <figure className="card cc-card" aria-hidden={hidden || undefined}>
      <div className="cc-card-top">
        <span className={"cc-type cc-type-" + review.type.toLowerCase()}>{review.type}</span>
        <span className="cc-stars" aria-label="5 out of 5 stars">★★★★★</span>
      </div>
      <blockquote>{review.text}</blockquote>
      <figcaption>
        <strong>{review.name}</strong> <span className="muted">· {review.town}, IL</span>
      </figcaption>
    </figure>
  );
}

export function CustomersChoice() {
  // Start in a fixed order so server and first client render match, then shuffle on each page load.
  const [reviews, setReviews] = useState(REVIEWS);
  useEffect(() => {
    setReviews(shuffle(REVIEWS));
  }, []);

  return (
    <section className="stack customers-choice" id="customers-choice" aria-labelledby="customers-choice-heading" style={{ marginTop: 22 }}>
      <div className="cc-head">
        <h2 id="customers-choice-heading">Zippy Reviews</h2>
        <span className="cc-badge">Example of reviews</span>
      </div>
      <p className="muted cc-note">Illustrative reviews written to show the kinds of experiences Zippy is built for. They are not from real customers, dealerships, or mechanics.</p>
      <div className="cc-marquee" aria-label="Illustrative reviews from customers, dealerships, and mechanics">
        <div className="cc-track">
          {reviews.map((review) => <Card key={review.name} review={review} />)}
          {reviews.map((review) => <Card key={"dup-" + review.name} review={review} hidden />)}
        </div>
      </div>
      <div className="cc-google">
        <a
          className="btn primary cc-google-btn"
          href="https://g.page/r/CWg4WKZPFFfpEBM/review"
          target="_blank"
          rel="noopener noreferrer"
        >
          <span className="cc-google-star" aria-hidden="true">★</span>
          Review us on Google
        </a>
        <p className="muted cc-google-note">Had Zippy come to you? Tell others how it went.</p>
      </div>
    </section>
  );
}

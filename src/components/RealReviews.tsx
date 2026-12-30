"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { GOOGLE_REVIEW_URL, type PublicReviews } from "@/lib/review-types";
import styles from "./RealReviews.module.css";

function dateText(value: string): string {
  const d = new Date(value + "T12:00:00Z");
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });
}

export function RealReviews({ initial }: { initial?: PublicReviews | null }) {
  const [data, setData] = useState<PublicReviews | null>(initial ?? null);
  const [failed, setFailed] = useState(initial === null);

  useEffect(() => {
    if (initial !== undefined) return;
    let stop = false;
    api<PublicReviews>("/api/reviews")
      .then((result) => { if (!stop) setData(result); })
      .catch(() => { if (!stop) setFailed(true); });
    return () => { stop = true; };
  }, [initial]);

  return (
    <section className={styles.section} id="customer-opinions" aria-labelledby="customer-opinions-heading">
      <h2 id="customer-opinions-heading">From actual customer opinions</h2>
      <p className={styles.note}>Real reviews from completed, paid Zippy jobs and from Google.</p>
      {data && data.count > 0 ? (
        <>
          <p className={styles.summary}>
            {data.average?.toFixed(1)} out of 5 · {data.count} {data.count === 1 ? "review" : "reviews"}
          </p>
          <div className={styles.list}>
            {data.reviews.map((review) => (
              <figure className={styles.card} key={review.id}>
                <div className={styles.top}>
                  <span className={styles.stars} role="img" aria-label={review.rating + " out of 5 stars"}>
                    {"★".repeat(review.rating)}
                    <span className={styles.emptyStar}>{"★".repeat(5 - review.rating)}</span>
                  </span>
                  {review.source === "google" ? <span className={styles.badge}>Google review</span> : null}
                </div>
                {review.text ? <blockquote className={styles.text}>{review.text}</blockquote> : null}
                <figcaption className={styles.meta}>
                  <strong>{review.name}</strong>
                  {review.service ? " · " + review.service : ""}
                  {" · "}<time dateTime={review.date}>{dateText(review.date)}</time>
                </figcaption>
              </figure>
            ))}
          </div>
        </>
      ) : data ? (
        <div className={styles.empty}>
          <h3 style={{ margin: 0 }}>Be the first to review Zippy</h3>
        </div>
      ) : (
        <p className={styles.note} role="status">{failed ? "Reviews could not be loaded right now." : "Loading reviews…"}</p>
      )}
      <div className={styles.actions}>
        <a className={"btn primary " + styles.googleBtn} href={GOOGLE_REVIEW_URL} target="_blank" rel="noopener noreferrer">
          <span className={styles.stars} aria-label="5 stars">★★★★★</span>
          Review us on Google
        </a>
        <p>We strive for 5</p>
        <a className={styles.link} href={GOOGLE_REVIEW_URL} target="_blank" rel="noopener noreferrer">See all our Google reviews</a>
      </div>
    </section>
  );
}

export function ReviewsDivider() {
  return <hr className={styles.divider} />;
}

export type PublicReview = {
  id: string;
  source: "job" | "google";
  name: string;
  rating: number;
  text: string;
  service: string;
  date: string;
};

export type PublicReviews = {
  reviews: PublicReview[];
  count: number;
  average: number | null;
};

export const GOOGLE_REVIEW_URL = "https://g.page/r/CWg4WKZPFFfpEBM/review";

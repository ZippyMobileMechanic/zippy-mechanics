import { TOWNS_PART_1 } from "./townsPart1";
import { TOWNS_PART_2 } from "./townsPart2";
import { COUNTIES } from "./counties";

export const SITE_URL = "https://www.zippymobilemechanic.com";
export const BRAND_NAME = "Zippy Mobile Mechanic";
export const SITE_TITLE = "Zippy Mechanics™";
export const BUSINESS_PHONE = "708-446-7041";
export const BUSINESS_PHONE_E164 = "+1-708-446-7041";
export const BUSINESS_EMAIL = "zippymechanicsupport@gmail.com";
export const BASE_CITY = "Bartlett";
export const BASE_STATE = "IL";
export const BASE_ZIP = "60103";

export interface AreaFaq {
  question: string;
  answer: string;
}

export interface TownArea {
  slug: string;
  name: string;
  state: "IL";
  stateName: "Illinois";
  countySlugs: string[];
  countyLabel: string;
  metaDescription: string;
  intro: string;
  localContext: string;
  roadsAndLandmarks: string[];
  nearbyTownSlugs: string[];
  serviceFocus: string[];
  faqs: AreaFaq[];
}

export interface CountyArea {
  slug: string;
  name: string;
  shortName: string;
  state: "IL" | "WI" | "IN";
  stateName: "Illinois" | "Wisconsin" | "Indiana";
  regionLabel: string;
  isCoreArea: boolean;
  metaDescription: string;
  intro: string;
  expansionNote: string;
  corridors: string[];
  townNames: string[];
  faqs: AreaFaq[];
}

export const TOWNS: TownArea[] = [...TOWNS_PART_1, ...TOWNS_PART_2];
export { COUNTIES };

export const TOWN_BY_SLUG = new Map<string, TownArea>(
  TOWNS.map((t) => [t.slug, t]),
);

export const COUNTY_BY_SLUG = new Map<string, CountyArea>(
  COUNTIES.map((c) => [c.slug, c]),
);

export const TOWN_BY_NAME = new Map<string, TownArea>(
  TOWNS.map((t) => [t.name.toLowerCase(), t]),
);

export function getTownBySlug(slug: string): TownArea | undefined {
  return TOWN_BY_SLUG.get(slug);
}

export function getCountyBySlug(slug: string): CountyArea | undefined {
  return COUNTY_BY_SLUG.get(slug);
}

export function getTownsForCounty(countySlug: string): TownArea[] {
  return TOWNS.filter((t) => t.countySlugs.includes(countySlug));
}

export function getNearbyTowns(town: TownArea): TownArea[] {
  return town.nearbyTownSlugs
    .map((slug) => TOWN_BY_SLUG.get(slug))
    .filter((t): t is TownArea => Boolean(t));
}

export function getCountiesForTown(town: TownArea): CountyArea[] {
  return town.countySlugs
    .map((slug) => COUNTY_BY_SLUG.get(slug))
    .filter((c): c is CountyArea => Boolean(c));
}

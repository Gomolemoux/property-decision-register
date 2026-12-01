// ─── Listing import ──────────────────────────────────────────────────────────
// Extracts the free, publicly rendered data from a listing page (Property24)
// and maps it onto the engine's intake model. This is the live market layer:
// what sellers are asking NOW — distinct from deeds records (what was paid)
// and valuation rolls (fiscal intent).
//
// Honest scope: single user-supplied URLs only, no bulk crawling. Listing
// pages are outside Property24's robots.txt disallow list, but scraping at
// scale would breach terms of use — this importer exists so a user can say
// "read THIS property", not so the system can hoover the portal.

import type {
  Archetype,
  ListingSnapshot,
  PropertyInput,
  TitleStatus,
} from "@contracts/engine/types";
import { DEFAULT_INPUT } from "@contracts/engine/engine";

type FetchLike = typeof fetch;

// City slug in the listing URL → engine municipality key.
const CITY_TO_MUNICIPALITY: Record<string, string> = {
  "cape-town": "cape-town",
  johannesburg: "johannesburg",
  durban: "ethekwini",
  ethekwini: "ethekwini",
  pretoria: "tshwane",
  tshwane: "tshwane",
  "port-elizabeth": "nelson-mandela-bay",
  gqeberha: "nelson-mandela-bay",
  "east-london": "buffalo-city",
  bloemfontein: "mangaung",
  polokwane: "polokwane",
  nelspruit: "mbombela",
  mbombela: "mbombela",
  george: "george",
  stellenbosch: "stellenbosch",
  rustenburg: "rustenburg",
  pietermaritzburg: "msunduzi",
  "richards-bay": "umhlathuze",
  saldanha: "saldanha-bay",
};

export interface ListingUrlParts {
  suburb: string | null;
  citySlug: string | null;
  province: string | null;
  listingNumber: string | null;
}

/** /for-sale/{suburb}/{city}/{province}/{areaId}/{listingId} */
export function parseListingUrl(url: string): ListingUrlParts {
  const m = url.match(
    /\/for-sale\/([^/]+)\/([^/]+)\/([^/]+)\/\d+\/(\d+)/i,
  );
  if (!m) return { suburb: null, citySlug: null, province: null, listingNumber: null };
  return {
    suburb: m[1].replace(/-/g, " "),
    citySlug: m[2],
    province: m[3].replace(/-/g, " "),
    listingNumber: m[4],
  };
}

interface JsonLdListing {
  "@type"?: string;
  numberOfBedrooms?: number;
  numberOfBathroomsTotal?: number;
  floorSize?: { value?: number; unitCode?: string };
  petsAllowed?: boolean;
  address?: {
    streetAddress?: string;
    addressLocality?: string;
    addressRegion?: string;
  };
  latitude?: number;
  longitude?: number;
  description?: string;
  name?: string;
  image?: string;
  url?: string;
  offers?: {
    priceSpecification?: { price?: string | number; priceCurrency?: string };
    offeredBy?: { name?: string; worksFor?: { name?: string } };
  };
}

/** Walk parsed JSON-LD (array or nested graph) and return the listing object. */
function findListingNode(node: unknown): JsonLdListing | null {
  if (Array.isArray(node)) {
    for (const item of node) {
      const hit = findListingNode(item);
      if (hit) return hit;
    }
    return null;
  }
  if (!node || typeof node !== "object") return null;
  const obj = node as Record<string, unknown> & JsonLdListing;
  // Children first: a wrapper (WebPage, RealEstateListing) carries the actual
  // property node in about/mainEntity/@graph — the deeper, more specific node
  // always wins over the wrapper.
  for (const key of ["about", "mainEntity", "itemListElement", "graph", "@graph"]) {
    if (key in obj) {
      const hit = findListingNode(obj[key]);
      if (hit) return hit;
    }
  }
  const type = String(obj["@type"] ?? "");
  if (
    /Apartment|House|Residence|SingleFamily/i.test(type) ||
    (obj.offers && obj.floorSize)
  ) {
    return obj as JsonLdListing;
  }
  // Wrapper fallback: RealEstateListing with no richer child found.
  if (/RealEstateListing/i.test(type)) return obj as JsonLdListing;
  return null;
}

/** First node carrying `offers` — often the RealEstateListing wrapper, not the
 *  property node itself. Price and agent provenance live here. */
function findOffersNode(node: unknown): JsonLdListing | null {
  if (Array.isArray(node)) {
    for (const item of node) {
      const hit = findOffersNode(item);
      if (hit) return hit;
    }
    return null;
  }
  if (!node || typeof node !== "object") return null;
  const obj = node as Record<string, unknown> & JsonLdListing;
  if (obj.offers) return obj as JsonLdListing;
  for (const key of ["about", "mainEntity", "itemListElement", "graph", "@graph"]) {
    if (key in obj) {
      const hit = findOffersNode(obj[key]);
      if (hit) return hit;
    }
  }
  return null;
}

interface ExtractedListing {
  property: JsonLdListing | null; // physical attributes (beds, floor size, address)
  offersNode: JsonLdListing | null; // commercial attributes (price, agent, name)
}

/** Extract the schema.org listing objects from any ld+json script in the page. */
export function extractJsonLd(html: string): ExtractedListing {
  const scripts = html.match(/<script[^>]*>([\s\S]*?)<\/script>/gi) ?? [];
  for (const block of scripts) {
    const content = block.replace(/<\/?script[^>]*>/gi, "").trim();
    if (!content.includes("@type") || !content.includes("offers")) continue;
    try {
      const parsed = JSON.parse(content);
      const property = findListingNode(parsed);
      const offersNode = findOffersNode(parsed);
      if (property || offersNode) return { property, offersNode };
    } catch {
      // not pure JSON — try the next script block
    }
  }
  return { property: null, offersNode: null };
}

/** First "R 1 234" amount found within 400 chars after a labelled field. */
export function extractRandValueNear(html: string, label: string): number | null {
  const idx = html.indexOf(label);
  if (idx < 0) return null;
  const window = html.slice(idx, idx + 400);
  const m = window.match(/R\s?([\d\s]{3,12})/);
  if (!m) return null;
  const n = Number(m[1].replace(/\s/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}

function num(v: string | number | undefined | null): number | null {
  if (v === undefined || v === null) return null;
  const n = Number(String(v).replace(/[\s,]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function buildSnapshot(
  html: string,
  url: string,
  fetchedAt: string,
): ListingSnapshot {
  const parts = parseListingUrl(url);
  const { property: ld, offersNode: off } = extractJsonLd(html);
  // Physical attributes come from the property node; commercial attributes
  // (price, agent, display name) may live on the wrapper — merge the two.
  const name = ld?.name ?? off?.name ?? null;
  const offers = off?.offers ?? ld?.offers ?? null;
  const warnings: string[] = [];

  const latitude = num(ld?.latitude) ?? null;
  const longitude = num(ld?.longitude) ?? null;
  // South Africa lies at latitude −22…−35. A positive "latitude" around 18 and
  // a "longitude" around −34 means the source markup swapped them (observed on
  // the reference listing). Flag it — silently fixing it would hide a defect.
  if (latitude !== null && latitude > 0 && longitude !== null) {
    warnings.push(
      "Latitude/longitude appear swapped in the source markup — coordinates not trusted",
    );
  }

  const floorSizeM2 =
    ld?.floorSize && num(ld.floorSize.value) !== null && ld.floorSize.unitCode === "MTK"
      ? num(ld.floorSize.value)
      : num(ld?.floorSize?.value);
  const ratesMonthlyZar = extractRandValueNear(html, "Rates and Taxes");
  const leviesMonthlyZar = extractRandValueNear(html, "Levies");

  const priceZar = num(offers?.priceSpecification?.price);
  if (priceZar === null) warnings.push("No price found in the listing markup");

  const propertyType = ld?.["@type"] ?? null;
  const isFlat = /apartment|flat/i.test(propertyType ?? "") || /apartment|flat/i.test(ld?.description ?? "");

  const archetype: Archetype = isFlat ? "inner-city-unit" : "suburban-formal";
  const titleStatus: TitleStatus = isFlat ? "sectional-title" : "full-title";

  const municipality = CITY_TO_MUNICIPALITY[parts.citySlug ?? ""] ?? "other";
  if (municipality === "other") {
    warnings.push(
      `City "${parts.citySlug ?? "unknown"}" is not in the municipality registry — treated as 'other' with the confidence cost that implies`,
    );
  }

  let erfSizeM2: number | null = null;
  if (!isFlat && floorSizeM2 !== null) {
    // Houses often carry no separate erf figure in the free markup; floor size
    // is the best available proxy and is flagged as such.
    erfSizeM2 = floorSizeM2;
    warnings.push("Erf size not published on the listing — floor size used as proxy");
  }

  const holdingCost = (ratesMonthlyZar ?? 0) + (leviesMonthlyZar ?? 0);
  if (holdingCost > 0) {
    warnings.push(
      `Monthly holding costs on the listing: rates+levies ≈ R${holdingCost.toLocaleString("en-ZA")} — the engine does not model these; subtract them from any yield you test`,
    );
  }

  const streetAddress = ld?.address?.streetAddress ?? null;
  const suburb = parts.suburb ?? ld?.address?.addressLocality ?? null;

  const suggestedInput: PropertyInput = {
    ...DEFAULT_INPUT,
    address: [streetAddress, suburb].filter(Boolean).join(", "),
    askingPrice: priceZar ?? 0,
    municipality,
    archetype,
    titleStatus,
    erfSizeM2,
  };

  return {
    url,
    listingNumber: parts.listingNumber,
    name,
    propertyType,
    streetAddress,
    suburb,
    citySlug: parts.citySlug,
    province: parts.province ?? ld?.address?.addressRegion ?? null,
    latitude,
    longitude,
    bedrooms: num(ld?.numberOfBedrooms) ?? null,
    bathrooms: num(ld?.numberOfBathroomsTotal) ?? null,
    floorSizeM2,
    priceZar,
    ratesMonthlyZar,
    leviesMonthlyZar,
    petsAllowed: typeof ld?.petsAllowed === "boolean" ? ld.petsAllowed : null,
    agentName: offers?.offeredBy?.name ?? null,
    agentAgency: offers?.offeredBy?.worksFor?.name ?? null,
    imageUrl: ld?.image ?? null,
    // datePosted lives on the wrapper (RealEstateListing), not the property
    // node — grab it from the raw markup. Days-on-market is a real signal.
    datePosted: html.match(/"datePosted"\s*:\s*"([^"]+)"/)?.[1] ?? null,
    fetchedAt,
    warnings,
    suggestedInput,
  };
}

export interface ImportResult {
  snapshot: ListingSnapshot | null;
  errors: string[];
}

/** Fetch a single user-supplied listing URL and extract the snapshot. */
export async function importListing(
  url: string,
  fetcher: FetchLike = fetch,
): Promise<ImportResult> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { snapshot: null, errors: ["Not a valid URL"] };
  }
  if (!/^(www\.)?property24\.com$/i.test(parsed.hostname)) {
    return {
      snapshot: null,
      errors: [
        `Unsupported host "${parsed.hostname}" — the importer currently reads Property24 listing pages only`,
      ],
    };
  }
  if (!/\/for-sale\//i.test(parsed.pathname)) {
    return { snapshot: null, errors: ["URL is not a /for-sale/ listing page"] };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20_000);
    const res = await fetcher(url, {
      signal: controller.signal,
      headers: {
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      },
      redirect: "follow",
    }).finally(() => clearTimeout(timeout));
    if (res.status !== 200) {
      return { snapshot: null, errors: [`Listing page returned HTTP ${res.status}`] };
    }
    const html = await res.text();
    if (html.length < 10_000) {
      return { snapshot: null, errors: ["Listing page payload too small — likely an error page"] };
    }
    const snapshot = buildSnapshot(html, url, new Date().toISOString());
    if (snapshot.priceZar === null) {
      return { snapshot, errors: ["Page fetched but no listing data could be extracted"] };
    }
    return { snapshot, errors: [] };
  } catch (err) {
    return {
      snapshot: null,
      errors: [`Fetch failed: ${err instanceof Error ? err.message : String(err)}`],
    };
  }
}

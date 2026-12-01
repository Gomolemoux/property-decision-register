// Listing-import tests: URL parsing, JSON-LD extraction, mapping, and
// data-quality warnings — all offline against a representative fixture taken
// from a real Property24 /for-sale/ page structure.

import { describe, it, expect } from "vitest";
import {
  parseListingUrl,
  extractJsonLd,
  extractRandValueNear,
  buildSnapshot,
  importListing,
} from "./listingImport";

const REAL_URL =
  "https://www.property24.com/for-sale/gardens/cape-town/western-cape/9145/117632003";

const FIXTURE_HTML = `
<html><head>
<script type="application/ld+json">
[{"@type":"RealEstateListing","datePosted":"2026-09-16","about":{"@type":"WebPage",
"mainEntity":{"@type":"Apartment","numberOfBedrooms":1,
"numberOfBathroomsTotal":1,"floorSize":{"@type":"QuantitativeValue","value":50,"unitCode":"MTK"},
"petsAllowed":true,"address":{"@type":"PostalAddress","streetAddress":"2 Roodehek Street",
"addressLocality":"Gardens","addressRegion":"Western Cape","addressCountry":"South Africa"},
"latitude":18.418763,"longitude":33.932281,"description":"Apartment / Flat",
"offers":{"@type":"Offer","priceSpecification":{"@type":"UnitPriceSpecification","price":"2295000",
"priceCurrency":"ZAR"},"offeredBy":{"@type":"Person","worksFor":{"@type":"RealEstateAgent",
"name":"The Storey Real Estate"},"name":"Jonathan Fell"}},
"name":"1 Bedroom Apartment / flat for sale in Gardens","image":"https://images.prop24.com/386792264",
"url":"${REAL_URL}"}}}]
</script>
</head><body>
<div>Rates and Taxes</div><span>R 800</span>
<div>Levies</div><span>R 2 200</span>
</body></html>`;

describe("parseListingUrl", () => {
  it("extracts suburb, city, province and listing number from the path", () => {
    const p = parseListingUrl(REAL_URL);
    expect(p.suburb).toBe("gardens");
    expect(p.citySlug).toBe("cape-town");
    expect(p.province).toBe("western cape");
    expect(p.listingNumber).toBe("117632003");
  });
  it("returns nulls for non-listing URLs", () => {
    const p = parseListingUrl("https://www.property24.com/about");
    expect(p.listingNumber).toBeNull();
  });
});

describe("extractJsonLd", () => {
  it("finds the listing node inside a WebPage wrapper array", () => {
    const { property } = extractJsonLd(FIXTURE_HTML);
    expect(property?.["@type"]).toBe("Apartment");
    expect(property?.numberOfBedrooms).toBe(1);
  });
});

describe("extractRandValueNear", () => {
  it("reads rates and levies amounts after their labels", () => {
    expect(extractRandValueNear(FIXTURE_HTML, "Rates and Taxes")).toBe(800);
    expect(extractRandValueNear(FIXTURE_HTML, "Levies")).toBe(2200);
  });
});

describe("buildSnapshot", () => {
  const snap = buildSnapshot(FIXTURE_HTML, REAL_URL, "2026-11-27T00:00:00Z");

  it("maps the free listing fields", () => {
    expect(snap.priceZar).toBe(2_295_000);
    expect(snap.streetAddress).toBe("2 Roodehek Street");
    expect(snap.floorSizeM2).toBe(50);
    expect(snap.bedrooms).toBe(1);
    expect(snap.bathrooms).toBe(1);
    expect(snap.ratesMonthlyZar).toBe(800);
    expect(snap.leviesMonthlyZar).toBe(2200);
    expect(snap.agentAgency).toBe("The Storey Real Estate");
    expect(snap.petsAllowed).toBe(true);
    expect(snap.datePosted).toBe("2026-09-16");
  });

  it("flags the swapped latitude/longitude instead of silently fixing it", () => {
    expect(snap.warnings.some((w) => w.includes("swapped"))).toBe(true);
  });

  it("declares holding costs the engine does not model", () => {
    expect(snap.warnings.some((w) => w.includes("holding costs"))).toBe(true);
  });

  it("maps an apartment to inner-city-unit / sectional-title / cape-town", () => {
    expect(snap.suggestedInput.archetype).toBe("inner-city-unit");
    expect(snap.suggestedInput.titleStatus).toBe("sectional-title");
    expect(snap.suggestedInput.municipality).toBe("cape-town");
    expect(snap.suggestedInput.askingPrice).toBe(2_295_000);
    // a sectional unit has no erf — left null so the engine declares it
    expect(snap.suggestedInput.erfSizeM2).toBeNull();
  });
});

describe("importListing guards", () => {
  it("rejects non-Property24 hosts", async () => {
    const res = await importListing("https://example.com/for-sale/x", async () => {
      throw new Error("should not fetch");
    });
    expect(res.snapshot).toBeNull();
    expect(res.errors[0]).toContain("Unsupported host");
  });

  it("rejects non-listing Property24 URLs", async () => {
    const res = await importListing("https://www.property24.com/about", async () => {
      throw new Error("should not fetch");
    });
    expect(res.errors[0]).toContain("/for-sale/");
  });

  it("reports HTTP failures cleanly", async () => {
    const res = await importListing(REAL_URL, (async () => new Response("err", { status: 404 })) as unknown as typeof fetch);
    expect(res.snapshot).toBeNull();
    expect(res.errors[0]).toContain("404");
  });

  it("extracts from a fetched page via the mock fetcher", async () => {
    const res = await importListing(REAL_URL, (async () => new Response(FIXTURE_HTML.repeat(1) + "<!-- pad -->".repeat(1000), { status: 200 })) as unknown as typeof fetch);
    expect(res.snapshot?.priceZar).toBe(2_295_000);
    expect(res.errors).toEqual([]);
  });
});

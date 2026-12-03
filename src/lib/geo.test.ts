import { describe, expect, it } from "vitest";
import { nearestPoints, shouldOfferPointRequest } from "./geo";

describe("nearby points", () => {
  it("returns the 3 closest points ordered by distance", () => {
    const origin = { lat: -34.6, lng: -58.4 };
    const pts = [
      { id: "far", lat: -34.7, lng: -58.4 },
      { id: "a", lat: -34.601, lng: -58.4 },
      { id: "none", lat: null, lng: null },
      { id: "b", lat: -34.605, lng: -58.4 },
      { id: "c", lat: -34.62, lng: -58.4 },
    ];
    expect(nearestPoints(origin, pts).map((p) => p.point.id)).toEqual(["a", "b", "c"]);
  });
  it("offers a point request only when nothing is within 500 m", () => {
    expect(shouldOfferPointRequest(0.5)).toBe(false);
    expect(shouldOfferPointRequest(0.72)).toBe(true);
    expect(shouldOfferPointRequest(null)).toBe(true);
  });
});

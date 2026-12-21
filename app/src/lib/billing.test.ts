import { expect, test } from "vitest";
import { countryFrom, parsePlanLookupKey, PLAN_PRICES, planLookupKey, priceSetForCountry, topUpLookupKey, usd } from "./billing";

test("yearly is ten months in every set", () => {
  for (const plan of Object.values(PLAN_PRICES)) for (const set of Object.values(plan)) expect(set.year).toBe(set.month * 10);
});

test("lookup keys round-trip and foreign keys are ignored", () => {
  expect(planLookupKey("creator", "year", "south-asia")).toBe("reels_creator_year_sa");
  expect(parsePlanLookupKey("reels_pro_month_std")).toEqual({ plan: "pro", interval: "month", set: "standard" });
  expect(parsePlanLookupKey("reels_topup_10_sa")).toBeNull();
  expect(parsePlanLookupKey("supoclipper_pro")).toBeNull();
  expect(topUpLookupKey("50", "standard")).toBe("reels_topup_50_std");
});

test("the CDN country picks the price set", () => {
  expect(countryFrom(new Headers({ "cloudfront-viewer-country": "np" }))).toBe("NP");
  expect(countryFrom(new Headers({ "cf-ipcountry": "XX1" }))).toBeNull();
  expect(countryFrom(new Headers())).toBeNull();
  expect(priceSetForCountry("IN")).toBe("south-asia");
  expect(priceSetForCountry("US")).toBe("standard");
  expect(priceSetForCountry(null)).toBe("standard");
});

test("usd prints whole dollars without cents", () => {
  expect(usd(900)).toBe("$9");
  expect(usd(399)).toBe("$3.99");
  expect(usd(150)).toBe("$1.50");
});

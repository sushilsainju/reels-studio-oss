import { expect, test } from "vitest";
import { isPremium, renderCost } from "./plans";

test("premium voices add one credit to any render; Microsoft and Kokoro voices add nothing", () => {
  expect(renderCost("template", "edge")).toBe(1);
  expect(renderCost("template", "kokoro")).toBe(1);
  expect(renderCost("template", "openai")).toBe(2);
  expect(renderCost("director", "gemini")).toBe(21);
  expect(isPremium("edge")).toBe(false);
});

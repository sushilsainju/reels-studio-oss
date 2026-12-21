import { expect, test } from "vitest";
import { frameSize } from "./script";

test("frameSize scales the short side to the plan's resolution and never up", () => {
  expect(frameSize("9:16", 720)).toEqual([720, 1280]);
  expect(frameSize("16:9", 720)).toEqual([1280, 720]);
  expect(frameSize("1:1", 720)).toEqual([720, 720]);
  expect(frameSize("9:16", 1080)).toEqual([1080, 1920]);
  expect(frameSize("9:16", 4000)).toEqual([1080, 1920]);
  expect(frameSize("9:16")).toEqual([1080, 1920]);
});

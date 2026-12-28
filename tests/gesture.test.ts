import { expect, test } from "vitest";
import { fit, overlay, speed, stretch, within } from "../src/lib/gesture";

test("a pull past the edge moves less and less, and never past the size", () => {
  expect(stretch(0, 400)).toBe(0);
  expect(stretch(100, 400)).toBeLessThan(100);
  expect(stretch(200, 400) - stretch(100, 400)).toBeLessThan(stretch(100, 400));
  expect(stretch(1e6, 400)).toBeLessThan(400);
  expect(within(50, 100, 400)).toBe(50);
  expect(within(-300, 100, 400)).toBeLessThan(-100);
});

test("a flick keeps its speed, and a hand that stopped has none", () => {
  const trail = [{ t: 0, x: 0, y: 0 }, { t: 50, x: 50, y: 0 }];
  expect(speed(trail, 55).x).toBeCloseTo(1000);
  expect(speed(trail, 400)).toEqual({ x: 0, y: 0 });
  expect(speed([], 0)).toEqual({ x: 0, y: 0 });
});

test("a photo laid over its small picture shows the same part at the same size", () => {
  expect(fit({ width: 3000, height: 2000 }, { width: 300, height: 600 })).toEqual({ width: 300, height: 200 });
  // An upright photo, cropped to 4:3 from a quarter of the way down.
  const picture = { x: 100, y: 50, width: 400, height: 600 };
  const thumb = { x: 10, y: 20, width: 200, height: 150 };
  const { x, y, scale, cut } = overlay(picture, thumb);
  const [top, right, bottom, left] = cut;
  const middle = { x: picture.x + 200 + x, y: picture.y + 300 + y };
  expect(middle.x + (left - 200) * scale).toBeCloseTo(thumb.x);
  expect(middle.y + (top - 300) * scale).toBeCloseTo(thumb.y);
  expect((400 - left - right) * scale).toBeCloseTo(200);
  expect((600 - top - bottom) * scale).toBeCloseTo(150);
  expect(top).toBeCloseTo((600 - 300) / 4);
});

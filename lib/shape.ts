type Point = [number, number];

/** Walks a polygon and softens each corner by `radius`. */
function softPolygon(points: Point[], radius: number) {
  const step = (from: Point, to: Point, distance: number): Point => {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
    const t = Math.min(distance / length, 0.5);
    return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
  };
  const f = (n: number) => Math.round(n * 100) / 100;

  return (
    points
      .map((corner, i) => {
        const before = points[(i - 1 + points.length) % points.length];
        const after = points[(i + 1) % points.length];
        const enter = step(corner, before, radius);
        const leave = step(corner, after, radius);
        return `${i === 0 ? "M" : "L"}${f(enter[0])} ${f(enter[1])}Q${f(corner[0])} ${f(corner[1])} ${f(leave[0])} ${f(leave[1])}`;
      })
      .join("") + "Z"
  );
}

/**
 * A hotel key tag lying on its side: straight edges with a point at each end.
 * The calendar draws every booking with it, so a booking that ends and one that
 * starts on the same day meet tip to tip at midday.
 */
export function tagPath(
  width: number,
  height: number,
  tip = 11,
  radius = 4,
  inset = 0,
) {
  const w = width - inset * 2;
  const h = height - inset * 2;
  const t = Math.min(tip, w / 2);
  const at = (x: number, y: number): Point => [x + inset, y + inset];
  return softPolygon(
    [
      at(0, h / 2),
      at(t, 0),
      at(w - t, 0),
      at(w, h / 2),
      at(w - t, h),
      at(t, h),
    ],
    radius,
  );
}

/** The same tag hanging from its ring: the points are at the top and bottom. */
export function hangingTagPath(
  width: number,
  height: number,
  tip: number,
  radius = 5,
  inset = 0,
) {
  const w = width - inset * 2;
  const h = height - inset * 2;
  const at = (x: number, y: number): Point => [x + inset, y + inset];
  return softPolygon(
    [
      at(w / 2, 0),
      at(w, tip),
      at(w, h - tip),
      at(w / 2, h),
      at(0, h - tip),
      at(0, tip),
    ],
    radius,
  );
}

/** Collects per-stage durations for a Server-Timing response header. */
export function createTimer() {
  const marks: Array<[string, number]> = [];
  let last = Date.now();
  const start = last;
  return {
    mark(name: string) {
      const now = Date.now();
      marks.push([name, now - last]);
      last = now;
    },
    header() {
      return [...marks, ["total", Date.now() - start] as [string, number]]
        .map(([n, d]) => `${n};dur=${d}`)
        .join(", ");
    },
  };
}

export function withTiming(res: Response, header: string) {
  res.headers.set("Server-Timing", header);
  res.headers.set("Access-Control-Expose-Headers", "Server-Timing, Retry-After");
  return res;
}

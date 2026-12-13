import { afterEach, describe, expect, it } from "vitest";
import type Lenis from "lenis";
import { getLenis, setLenis } from "@/lib/lenis";

describe("lenis singleton store", () => {
  afterEach(() => {
    setLenis(null);
  });

  it("returns null initially when no instance is registered", () => {
    expect(getLenis()).toBeNull();
  });

  it("stores and returns the registered Lenis instance", () => {
    const fakeLenis = { scrollTo: () => {}, stop: () => {}, start: () => {} } as unknown as Lenis;
    setLenis(fakeLenis);
    expect(getLenis()).toBe(fakeLenis);
  });

  it("clears the stored instance when set to null", () => {
    const fakeLenis = { scrollTo: () => {} } as unknown as Lenis;
    setLenis(fakeLenis);
    setLenis(null);
    expect(getLenis()).toBeNull();
  });
});

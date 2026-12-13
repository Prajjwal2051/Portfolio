import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

describe("cn utility", () => {
  it("merges simple class names cleanly", () => {
    expect(cn("px-2", "py-1", "text-sm")).toBe("px-2 py-1 text-sm");
  });

  it("ignores falsy values (undefined, null, false, empty string)", () => {
    const condition = false;
    expect(cn("base", undefined, null, condition && "hidden", "", "active")).toBe(
      "base active"
    );
  });

  it("resolves conflicting Tailwind utility classes in favor of the latest", () => {
    expect(cn("px-2 text-red-500", "px-4 text-blue-500")).toBe(
      "px-4 text-blue-500"
    );
  });

  it("supports object and array class syntax from clsx", () => {
    expect(cn(["flex", { "items-center": true, hidden: false }])).toBe(
      "flex items-center"
    );
  });

  it("returns empty string when called with no arguments", () => {
    expect(cn()).toBe("");
  });
});

import { describe, expect, it } from "vitest";
import { formatPrice } from "./format";

describe("formatPrice", () => {
  it("formats whole-dollar amounts without decimals", () => {
    expect(formatPrice(34900)).toBe("$349");
    expect(formatPrice(44900)).toBe("$449");
    expect(formatPrice(0)).toBe("$0");
  });

  it("keeps cents when the amount is not a whole dollar", () => {
    expect(formatPrice(19950)).toBe("$199.50");
    expect(formatPrice(5)).toBe("$0.05");
  });

  it("respects an explicit currency", () => {
    expect(formatPrice(34900, "USD")).toMatch(/349/);
  });
});
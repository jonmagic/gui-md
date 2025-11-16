import { expect, test, describe } from "bun:test";

describe("Extension utilities", () => {
  test("should perform basic operations", () => {
    expect(1 + 1).toBe(2);
  });

  test("should work with strings", () => {
    const greeting = "Hello";
    expect(greeting).toContain("Hello");
  });
});

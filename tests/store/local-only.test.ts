import { describe, it, expect } from "vitest";
import { isLocalUrl } from "./local-only";

describe("Supabase tests only touch a local database", () => {
  it("accepts localhost and 127.0.0.1", () => {
    expect(isLocalUrl("http://127.0.0.1:54321")).toBe(true);
    expect(isLocalUrl("http://localhost:54321")).toBe(true);
  });
  it("refuses a hosted project", () => {
    expect(isLocalUrl("https://abcd.supabase.co")).toBe(false);
    expect(isLocalUrl("not a url")).toBe(false);
  });
});

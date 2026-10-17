import { describe, expect, it } from "vitest";
import { parseManualPostInput } from "./manual-posts";

describe("manual post input", () => {
  it("normalizes a valid Instagram post", () => {
    expect(parseManualPostInput({
      url: "https://instagram.com/p/Example-1/",
      publishedAt: "2026-10-18",
      caption: "  新しい\n記録  ",
      cellId: "calorie",
      memberId: "ryo",
      value: " 2,500 kcal "
    })).toEqual({
      url: "https://www.instagram.com/p/Example-1/",
      publishedAt: "2026-10-18T03:00:00Z",
      caption: "新しい 記録",
      cellId: "calorie",
      memberId: "ryo",
      value: "2,500 kcal"
    });
  });

  it("rejects invalid dates, members, cells, and non-post URLs", () => {
    const valid = { url: "https://www.instagram.com/reel/abc_123/", publishedAt: "2026-10-18", caption: "", cellId: "steps", memberId: "nissy", value: "10歩" };
    expect(parseManualPostInput({ ...valid, publishedAt: "2026-02-30" })).toBeNull();
    expect(parseManualPostInput({ ...valid, memberId: "unknown" })).toBeNull();
    expect(parseManualPostInput({ ...valid, cellId: "other" })).toBeNull();
    expect(parseManualPostInput({ ...valid, url: "https://example.com/p/abc/" })).toBeNull();
    expect(parseManualPostInput({ ...valid, value: "" })).toBeNull();
  });
});

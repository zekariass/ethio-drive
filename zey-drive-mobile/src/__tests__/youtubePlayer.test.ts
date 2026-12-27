import { playerHeight, playerHtml, safeVideoId } from "@/components/paywall/youtubePlayer";

describe("help video", () => {
  it("accepts only a YouTube video id", () => {
    expect(safeVideoId("M7lc1UVf-VE")).toBe("M7lc1UVf-VE");
    for (const bad of [null, undefined, "", "short", 'M7lc1UVf"><', "https://youtu.be/M7lc1UVf-VE"]) {
      expect(safeVideoId(bad)).toBeNull();
    }
  });

  it("identifies the app to YouTube and starts after the tap", () => {
    const html = playerHtml("M7lc1UVf-VE", "am");
    expect(html).toContain("/embed/M7lc1UVf-VE?autoplay=1");
    expect(html).toContain("origin=https%3A%2F%2Fcom.zeydrive.app");
    expect(html).toContain("strict-origin-when-cross-origin");
  });

  it("is 16:9 but never lower than YouTube's 200 px", () => {
    expect(playerHeight(0)).toBe(200);
    expect(playerHeight(320)).toBe(200);
    expect(playerHeight(640)).toBe(360);
  });
});

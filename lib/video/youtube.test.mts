import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseYouTube, safeHttpLink, youTubeEmbedUrl, youTubeWatchUrl } from "./youtube.ts";

const ID = "dQw4w9WgXcQ";

describe("YouTube links", () => {
  it("accepts the usual forms", () => {
    for (const link of [
      `https://www.youtube.com/watch?v=${ID}`,
      `https://youtube.com/watch?v=${ID}&list=PL123&index=2`,
      `https://m.youtube.com/watch?v=${ID}`,
      `https://music.youtube.com/watch?v=${ID}`,
      `https://youtu.be/${ID}`,
      `https://youtu.be/${ID}?si=abc`,
      `https://www.youtube.com/embed/${ID}`,
      `https://www.youtube-nocookie.com/embed/${ID}`,
      `https://www.youtube.com/live/${ID}`,
      `youtube.com/watch?v=${ID}`,
      `  https://youtu.be/${ID}  `,
    ]) {
      assert.equal(parseYouTube(link)?.id, ID, link);
    }
  });

  it("recognizes Shorts and start times", () => {
    const short = parseYouTube(`https://www.youtube.com/shorts/${ID}`);
    assert.equal(short?.short, true);
    assert.equal(parseYouTube(`https://youtu.be/${ID}?t=90`)?.startSeconds, 90);
    assert.equal(parseYouTube(`https://youtu.be/${ID}?t=1m30s`)?.startSeconds, 90);
    assert.equal(parseYouTube(`https://www.youtube.com/watch?v=${ID}&t=1h2m3s`)?.startSeconds, 3723);
    assert.equal(parseYouTube(`https://youtu.be/${ID}?t=abc`)?.startSeconds, 0);
  });

  it("rejects other sites, bad ids and unsafe input", () => {
    for (const link of [
      "", "   ", "not a link", `https://vimeo.com/${ID}`, `https://evil.example/watch?v=${ID}`,
      `https://youtube.com.evil.example/watch?v=${ID}`, `https://www.youtube.com/watch?v=short`,
      `https://www.youtube.com/watch`, `https://www.youtube.com/playlist?list=PL123`, `https://youtu.be/`,
      `javascript:alert(1)`, `https://user:pass@www.youtube.com/watch?v=${ID}`, `ftp://youtu.be/${ID}`,
    ]) {
      assert.equal(parseYouTube(link), null, link);
    }
    assert.equal(parseYouTube(undefined), null);
    assert.equal(parseYouTube(`https://youtu.be/${ID}` + "a".repeat(400)), null);
  });

  it("builds privacy-enhanced embeds and plain watch links", () => {
    const video = parseYouTube(`https://youtu.be/${ID}?t=30`)!;
    const embed = new URL(youTubeEmbedUrl(video));
    assert.equal(embed.origin, "https://www.youtube-nocookie.com");
    assert.equal(embed.pathname, `/embed/${ID}`);
    assert.equal(embed.searchParams.get("start"), "30");
    assert.equal(embed.searchParams.get("rel"), "0");
    assert.equal(youTubeWatchUrl(video), `https://www.youtube.com/watch?v=${ID}&t=30s`);
  });

  it("only offers http(s) links as a fallback", () => {
    assert.equal(safeHttpLink("https://example.com/a"), "https://example.com/a");
    assert.equal(safeHttpLink("javascript:alert(1)"), null);
    assert.equal(safeHttpLink("https://u:p@example.com"), null);
    assert.equal(safeHttpLink(42), null);
  });
});

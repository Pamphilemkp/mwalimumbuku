/**
 * YouTube links shared by teachers. Only YouTube hosts are accepted, the video id must be the
 * 11-character form, and the embed uses the privacy-enhanced domain with lazy loading.
 */
export type YouTubeVideo = { id: string; short: boolean; startSeconds: number };

const HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com", "youtu.be"]);
const ID = /^[A-Za-z0-9_-]{11}$/;

function seconds(value: string | null): number {
  if (!value) return 0;
  if (/^\d+$/.test(value)) return Math.min(Number(value), 86_400);
  const match = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(value);
  if (!match || !match[0]) return 0;
  return Math.min(Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0), 86_400);
}

export function parseYouTube(input: unknown): YouTubeVideo | null {
  if (typeof input !== "string") return null;
  const raw = input.trim();
  if (!raw || raw.length > 300) return null;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password) return null;
  const host = url.hostname.toLowerCase();
  if (!HOSTS.has(host)) return null;

  let id: string | null = null;
  let short = false;
  const parts = url.pathname.split("/").filter(Boolean);
  if (host === "youtu.be") {
    id = parts[0] ?? null;
  } else if (parts[0] === "watch") {
    id = url.searchParams.get("v");
  } else if (parts[0] === "shorts") {
    id = parts[1] ?? null;
    short = true;
  } else if (parts[0] === "embed" || parts[0] === "live" || parts[0] === "v") {
    id = parts[1] ?? null;
  }
  if (!id || !ID.test(id)) return null;
  return { id, short, startSeconds: seconds(url.searchParams.get("t") ?? url.searchParams.get("start")) };
}

export function youTubeEmbedUrl(video: YouTubeVideo): string {
  const query = new URLSearchParams({ rel: "0", modestbranding: "1", playsinline: "1", autoplay: "1" });
  if (video.startSeconds > 0) query.set("start", String(video.startSeconds));
  return `https://www.youtube-nocookie.com/embed/${video.id}?${query.toString()}`;
}

export function youTubeWatchUrl(video: YouTubeVideo): string {
  return `https://www.youtube.com/watch?v=${video.id}${video.startSeconds > 0 ? `&t=${video.startSeconds}s` : ""}`;
}

export function youTubeThumbnail(video: YouTubeVideo): string {
  return `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`;
}

/** A link that may be shown as a plain "open" fallback when it is not a YouTube video. */
export function safeHttpLink(input: unknown): string | null {
  if (typeof input !== "string") return null;
  try {
    const url = new URL(input.trim());
    return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

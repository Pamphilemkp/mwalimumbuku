"use client";

import { useState } from "react";
import { ExternalLink, Play } from "lucide-react";
import { useLanguage } from "@/src/i18n/LanguageContext";
import { cn } from "@/src/lib/utils";
import { parseYouTube, safeHttpLink, youTubeEmbedUrl, youTubeThumbnail, youTubeWatchUrl } from "@/lib/video/youtube";

/**
 * A lesson video that plays inside the app. Only a thumbnail is downloaded until the learner taps
 * play, which saves data on slow connections; the player then loads from the privacy-enhanced
 * YouTube domain. A link that is not a YouTube video is not embedded: it is offered as a plain
 * link, and every video has an "open on YouTube" fallback for videos whose owner blocks embedding.
 */
export default function LessonVideo({ url, title }: { url: string; title: string }) {
  const { t } = useLanguage();
  const [playing, setPlaying] = useState(false);
  const video = parseYouTube(url);

  if (!video) {
    const link = safeHttpLink(url);
    return (
      <div className="mb-4 rounded-xl border border-border bg-muted/40 p-4 text-sm" role="note">
        <p className="text-muted-foreground">{t.lessonVideo.notEmbeddable}</p>
        {link ? (
          <a href={link} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center gap-2 font-medium text-primary underline-offset-4 hover:underline">
            <ExternalLink className="h-4 w-4" /> {t.lessonVideo.openLink}
          </a>
        ) : null}
      </div>
    );
  }

  return (
    <figure className="mb-4">
      <div
        className={cn(
          "relative mx-auto w-full overflow-hidden rounded-xl border border-border bg-black",
          video.short ? "aspect-[9/16] max-w-xs sm:max-w-sm" : "aspect-video",
        )}
      >
        {playing ? (
          <iframe
            src={youTubeEmbedUrl(video)}
            title={title}
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
            className="absolute inset-0 h-full w-full"
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            className="group absolute inset-0 flex h-full w-full items-center justify-center"
            aria-label={`${t.lessonVideo.play}: ${title}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- remote thumbnail, loaded lazily and only until playback starts */}
            <img src={youTubeThumbnail(video)} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover opacity-80 transition-opacity group-hover:opacity-100" />
            <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform group-active:scale-95 motion-reduce:transition-none">
              <Play className="ml-1 h-7 w-7" />
            </span>
          </button>
        )}
      </div>
      <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{t.lessonVideo.dataHint}</span>
        <a href={youTubeWatchUrl(video)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline">
          <ExternalLink className="h-3.5 w-3.5" /> {t.lessonVideo.openOnYoutube}
        </a>
      </figcaption>
    </figure>
  );
}

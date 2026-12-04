import React, { useState, useEffect } from 'react';
import { ExternalLink, Film, ShieldCheck, AlertCircle } from 'lucide-react';
import type { ExerciseVideoConfig } from '../data/exerciseVideos';

interface ExerciseDemoVideoProps {
  videoConfig: ExerciseVideoConfig | null;
  exerciseName: string;
}

export const ExerciseDemoVideo: React.FC<ExerciseDemoVideoProps> = ({
  videoConfig,
  exerciseName,
}) => {
  const [embedFailed, setEmbedFailed] = useState(false);

  useEffect(() => {
    setEmbedFailed(false);
  }, [videoConfig?.youtubeId, videoConfig?.slug]);

  const isAvailable =
    videoConfig?.status === 'verified' &&
    Boolean(videoConfig.embedUrl) &&
    !embedFailed;

  if (!isAvailable) {
    return (
      <div className="rounded-2xl border border-white/10 bg-black/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-zinc-800/80 border border-zinc-700 text-zinc-400 shrink-0">
            <AlertCircle className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-white uppercase tracking-wider font-display">
                {embedFailed ? 'Video Embed Unavailable' : 'Shorts Demonstration Unavailable'}
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 border border-zinc-700">
                Unavailable
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
              {embedFailed
                ? 'This YouTube Shorts embed could not be loaded in-app. Use the button to watch directly on YouTube.'
                : `No verified YouTube Shorts demonstration is currently available for ${exerciseName}. Follow the structured technique instructions below.`}
            </p>
          </div>
        </div>

        {videoConfig?.shortsUrl && (
          <a
            href={videoConfig.shortsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#d4ff00] text-black text-xs font-bold hover:bg-[#bfe600] transition-colors shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Open on YouTube Shorts</span>
          </a>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Header bar with Shorts label & creator */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30">
            <Film className="w-3 h-3" />
            {videoConfig.isShort ? 'YouTube Shorts' : 'Video Demo'}
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-2.5 py-0.5 rounded-full bg-[#d4ff00]/10 text-[#d4ff00] border border-[#d4ff00]/25">
            <ShieldCheck className="w-3 h-3" />
            Verified
          </span>
        </div>

        {videoConfig.creator && (
          <span className="text-[11px] text-zinc-400 font-mono">
            Channel: <strong className="text-zinc-200">{videoConfig.creator}</strong>
          </span>
        )}
      </div>

      {/* Responsive Player Container (9:16 portrait-optimized for Shorts) */}
      <div className="w-full rounded-2xl border border-white/10 bg-black/70 p-3 sm:p-4 flex justify-center">
        <div
          className={
            videoConfig.isShort
              ? 'relative w-full max-w-[290px] sm:max-w-[320px] aspect-[9/16] rounded-xl overflow-hidden border border-white/10 bg-black shadow-2xl'
              : 'relative w-full aspect-video rounded-xl overflow-hidden border border-white/10 bg-black shadow-2xl'
          }
        >
          <iframe
            key={videoConfig.youtubeId}
            src={`${videoConfig.embedUrl}?rel=0&modestbranding=1`}
            title={videoConfig.videoTitle || exerciseName}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            onError={() => setEmbedFailed(true)}
            className="w-full h-full border-0 absolute inset-0"
          />
        </div>
      </div>

      {/* Title & Fallback Link */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-white truncate">
            {exerciseName} — {videoConfig.videoTitle}
          </div>
          <div className="text-[11px] text-zinc-500">
            Privacy-enhanced embed (youtube-nocookie.com)
          </div>
        </div>

        {videoConfig.shortsUrl && (
          <a
            href={videoConfig.shortsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-zinc-200 hover:text-white transition-colors shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#d4ff00]" />
            <span>Open on YouTube Shorts</span>
          </a>
        )}
      </div>
    </div>
  );
};

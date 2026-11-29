import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useReducedMotionSafe } from "@/hooks/useReducedMotionSafe";
import { SECTIONS } from "@/content/copy";

/**
 * The recap film and the photo strip under How it went. The film starts
 * muted (browsers only autoplay muted; the controls unmute it) and only
 * plays while it's on screen; with reduced motion it waits for the play
 * button. The strip is a row people scroll through themselves: swipe or
 * trackpad, the arrow buttons (md+), or the arrow keys once it has focus.
 * Every photo snaps to the start; the counter says where you are.
 */
export default function RecapMedia({ className = "" }: { className?: string }) {
  const s = SECTIONS.glance.media;
  const reduced = useReducedMotionSafe();
  const video = useRef<HTMLVideoElement>(null);
  const row = useRef<HTMLUListElement>(null);
  const [at, setAt] = useState({ first: 0, start: true, end: false });

  // Attach the source the first time the film nears the screen: Safari plays
  // the HLS stream natively; elsewhere hls.js (loaded only then) picks
  // 480p / 720p / 1080p to suit the connection and the player's size; a
  // browser with neither gets the 720p MP4.
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    let destroy: (() => void) | undefined;
    let done = false;
    const attach = async () => {
      if (done) return;
      done = true;
      if (v.canPlayType("application/vnd.apple.mpegurl")) {
        v.src = s.video.hls;
        return;
      }
      const { default: Hls } = await import("hls.js/light");
      if (Hls.isSupported()) {
        const hls = new Hls({ capLevelToPlayerSize: true, startLevel: -1 });
        hls.loadSource(s.video.hls);
        hls.attachMedia(v);
        destroy = () => hls.destroy();
      } else {
        v.src = s.video.src;
      }
    };
    const io = new IntersectionObserver(([e]) => e.isIntersecting && attach(), { rootMargin: "400px 0px" });
    io.observe(v);
    return () => {
      io.disconnect();
      destroy?.();
    };
  }, [s.video.hls, s.video.src]);

  // Play while visible, pause when scrolled away. Never autoplays under reduced motion.
  useEffect(() => {
    const v = video.current;
    if (!v || reduced) return;
    let inView = false;
    const io = new IntersectionObserver(
      ([e]) => {
        inView = e.isIntersecting;
        if (inView) v.play().catch(() => {});
        else v.pause();
      },
      { threshold: 0.35 },
    );
    // The stream may attach after the film is already on screen: start it then.
    const ready = () => inView && v.play().catch(() => {});
    v.addEventListener("loadedmetadata", ready);
    io.observe(v);
    return () => {
      io.disconnect();
      v.removeEventListener("loadedmetadata", ready);
    };
  }, [reduced]);

  // Which photo sits at the left edge, and whether either end is reached.
  const measure = useCallback(() => {
    const el = row.current;
    if (!el) return;
    const items = Array.from(el.children) as HTMLElement[];
    const left = el.scrollLeft;
    let first = 0;
    items.forEach((li, i) => {
      if (li.offsetLeft - el.offsetLeft <= left + 8) first = i;
    });
    setAt({ first, start: left <= 4, end: left + el.clientWidth >= el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    const el = row.current;
    if (!el) return;
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      el.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [measure]);

  // Step one photo at a time.
  const step = (dir: 1 | -1) => {
    const el = row.current;
    if (!el) return;
    const items = Array.from(el.children) as HTMLElement[];
    const target = items[Math.min(items.length - 1, Math.max(0, at.first + dir))];
    if (target) el.scrollTo({ left: target.offsetLeft - el.offsetLeft, behavior: reduced ? "auto" : "smooth" });
  };

  const btn =
    "focus-ember grid h-11 w-11 place-items-center border border-bone/25 text-bone transition-colors hover:border-ember hover:text-ember disabled:pointer-events-none disabled:opacity-30";

  return (
    <div className={className}>
      <figure>
        <video
          ref={video}
          className="aspect-video w-full bg-black object-cover"
          poster={s.video.poster}
          aria-label={s.video.label}
          muted
          loop
          playsInline
          controls
          preload="metadata"
        />
        <figcaption className="mt-3 font-mono text-xs uppercase tracking-[0.08em] text-concrete">{s.caption}</figcaption>
      </figure>

      <section className="mt-8 md:mt-12" aria-label={s.photosLabel}>
        <div className="mb-3 flex items-center justify-between gap-4">
          <p className="font-mono text-xs uppercase tracking-[0.08em] text-concrete" aria-live="polite">
            {s.photosLabel} · <span className="tabular-nums text-bone">{String(at.first + 1).padStart(2, "0")}</span> / {String(s.photos.length).padStart(2, "0")}
          </p>
          <div className="hidden gap-2 md:flex">
            <button type="button" className={btn} onClick={() => step(-1)} disabled={at.start} aria-label="Previous photo">
              <ChevronLeft aria-hidden="true" size={18} strokeWidth={1.5} />
            </button>
            <button type="button" className={btn} onClick={() => step(1)} disabled={at.end} aria-label="Next photo">
              <ChevronRight aria-hidden="true" size={18} strokeWidth={1.5} />
            </button>
          </div>
        </div>
        <ul
          ref={row}
          tabIndex={0}
          aria-label={`${s.photosLabel}, scroll sideways`}
          className="focus-ember flex snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain pb-3 [scrollbar-color:rgb(234_226_204/0.25)_transparent] md:gap-3"
        >
          {s.photos.map((p) => (
            <li key={p.src} className="h-[clamp(13rem,28vw,24rem)] shrink-0 snap-start">
              <img src={p.src} width={p.w} height={p.h} alt={p.alt} loading="lazy" decoding="async" className="h-full w-auto max-w-none object-cover" />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

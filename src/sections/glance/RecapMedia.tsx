import { useEffect, useRef, useState } from "react";
import { m, useScroll, useTransform } from "framer-motion";
import { useReducedMotionSafe } from "@/hooks/useReducedMotionSafe";
import { SECTIONS } from "@/content/copy";

/**
 * The recap film and the photo strip under How it went. The film starts
 * muted (browsers only autoplay muted; the controls unmute it) and only
 * plays while it's on screen; with reduced
 * motion it waits for the play button. The strip drifts sideways as the page
 * scrolls past it on md+ screens; phones (and reduced motion) get a plain
 * grid instead.
 */
export default function RecapMedia({ className = "" }: { className?: string }) {
  const s = SECTIONS.glance.media;
  const reduced = useReducedMotionSafe();
  const video = useRef<HTMLVideoElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  // Play while visible, pause when scrolled away. Never autoplays under reduced motion.
  useEffect(() => {
    const v = video.current;
    if (!v || reduced) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) v.play().catch(() => {});
        else v.pause();
      },
      { threshold: 0.35 },
    );
    io.observe(v);
    return () => io.disconnect();
  }, [reduced]);

  const { scrollYProgress } = useScroll({ target: strip, offset: ["start end", "end start"] });
  const x = useTransform(scrollYProgress, [0, 1], ["2%", "-38%"]);
  const drift = wide && !reduced;

  return (
    <div className={className}>
      <figure>
        <video
          ref={video}
          className="aspect-video w-full bg-black object-cover"
          src={s.video.src}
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

      <div ref={strip} className="mt-8 overflow-hidden md:mt-12" role="group" aria-label={s.photosLabel}>
        {drift ? (
          <m.ul className="flex w-max gap-3" style={{ x }}>
            {s.photos.map((p) => (
              <li key={p.src} className="h-[clamp(14rem,26vw,22rem)] shrink-0">
                <img src={p.src} width={p.w} height={p.h} alt={p.alt} loading="lazy" decoding="async" className="h-full w-auto object-cover" />
              </li>
            ))}
          </m.ul>
        ) : (
          <ul className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3">
            {s.photos
              .filter((p) => p.w > p.h)
              .slice(0, 6)
              .map((p) => (
                <li key={p.src}>
                  <img src={p.src} width={p.w} height={p.h} alt={p.alt} loading="lazy" decoding="async" className="aspect-[3/2] h-auto w-full object-cover" />
                </li>
              ))}
          </ul>
        )}
      </div>
    </div>
  );
}

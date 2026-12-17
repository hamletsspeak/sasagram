"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const MOBILE_QUERY = "(max-width: 767px)";
const INTRO_WATCHED_STORAGE_KEY = "sasagram:intro-watched";
const OPEN_DISCLAIMER_EVENT = "sasagram:open-disclaimer";
const PLAYER_TIMEOUT_MS = 7000;
type Phase = "ready" | "loading" | "playing" | "failed" | "finishing";

function getIntroSource() {
  return window.matchMedia(MOBILE_QUERY).matches
    ? "/assets/intro/mobile.mp4"
    : "/assets/intro/desktop.mp4";
}

function hasSeenIntro() {
  try {
    return window.localStorage.getItem(INTRO_WATCHED_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function rememberIntro() {
  try {
    window.localStorage.setItem(INTRO_WATCHED_STORAGE_KEY, "true");
  } catch {
    // Embedded/private browsers can disable storage; the page must still open.
  }
}

export default function DisclaimerOverlay() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const timeoutRef = useRef<number | null>(null);
  const exitRef = useRef<number | null>(null);
  const attemptRef = useRef(0);
  const playingRequested = useRef(false);
  const finishing = useRef(false);
  const [src, setSrc] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("ready");

  const clearWait = useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const fail = useCallback(() => {
    if (finishing.current) return;
    attemptRef.current += 1;
    playingRequested.current = false;
    clearWait();
    videoRef.current?.pause();
    setPhase("failed");
  }, [clearWait]);

  const waitForVideo = useCallback(() => {
    if (!playingRequested.current || finishing.current || timeoutRef.current !== null) return;
    timeoutRef.current = window.setTimeout(fail, PLAYER_TIMEOUT_MS);
  }, [fail]);

  const openIntro = useCallback(() => {
    if (exitRef.current !== null) window.clearTimeout(exitRef.current);
    exitRef.current = null;
    attemptRef.current += 1;
    playingRequested.current = false;
    finishing.current = false;
    clearWait();
    const video = videoRef.current;
    if (video) {
      video.pause();
      if (video.readyState > 0) video.currentTime = 0;
    }
    setPhase("ready");
    setSrc(getIntroSource());
  }, [clearWait]);

  const finish = useCallback(() => {
    if (finishing.current) return;
    finishing.current = true;
    playingRequested.current = false;
    attemptRef.current += 1;
    clearWait();
    videoRef.current?.pause();
    rememberIntro();
    setPhase("finishing");
    window.dispatchEvent(new Event("sasagram:disclaimer-finished"));
    exitRef.current = window.setTimeout(() => {
      setSrc(null);
      exitRef.current = null;
    }, 240);
  }, [clearWait]);

  const start = () => {
    const video = videoRef.current;
    if (!video || finishing.current) return;
    const attempt = ++attemptRef.current;
    clearWait();
    if (phase === "failed") video.load();
    playingRequested.current = true;
    setPhase("loading");
    waitForVideo();
    // Call directly from the click: delayed playback can lose the gesture on iOS.
    try {
      void video.play().catch(() => {
        if (attempt === attemptRef.current) fail();
      });
    } catch {
      if (attempt === attemptRef.current) fail();
    }
  };

  const visible = src !== null;

  useEffect(() => {
    if (!hasSeenIntro() && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const firstOpen = window.setTimeout(openIntro, 0);
      window.addEventListener(OPEN_DISCLAIMER_EVENT, openIntro);
      return () => {
        window.clearTimeout(firstOpen);
        window.removeEventListener(OPEN_DISCLAIMER_EVENT, openIntro);
      };
    }
    window.addEventListener(OPEN_DISCLAIMER_EVENT, openIntro);
    return () => window.removeEventListener(OPEN_DISCLAIMER_EVENT, openIntro);
  }, [openIntro]);

  useEffect(() => {
    const html = document.documentElement;
    html.dataset.disclaimerVisible = visible ? "true" : "false";
    window.dispatchEvent(new CustomEvent("sasagram:disclaimer-visibility", { detail: visible }));
    if (!visible) return;

    const body = document.body;
    const previousHtmlOverflow = html.style.overflow;
    const previousBodyOverflow = body.style.overflow;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") finish();
    };
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      html.style.overflow = previousHtmlOverflow;
      body.style.overflow = previousBodyOverflow;
      html.dataset.disclaimerVisible = "false";
      window.removeEventListener("keydown", onKey);
    };
  }, [finish, visible]);

  useEffect(() => () => {
    clearWait();
    attemptRef.current += 1;
    if (exitRef.current !== null) window.clearTimeout(exitRef.current);
  }, [clearWait]);

  if (!src) return null;

  const showVideo = phase === "playing" || phase === "finishing";
  const skipClass = "min-h-11 rounded-full border border-white/25 bg-black/75 px-5 py-2 text-sm text-white transition-colors hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

  return (
    <div
      className={`fixed inset-0 z-[9999] flex items-center justify-center bg-black transition-opacity duration-[240ms] motion-reduce:transition-none ${phase === "finishing" ? "opacity-0 pointer-events-none" : "opacity-100"}`}
      role="dialog"
      aria-modal="true"
      aria-label="Интро SASAVOT"
    >
      <video
        ref={videoRef}
        src={src}
        className={`h-full w-full max-w-full object-contain md:object-cover ${showVideo ? "opacity-100" : "opacity-0"}`}
        aria-hidden={!showVideo}
        muted
        playsInline
        preload="metadata"
        disablePictureInPicture
        onPlaying={() => {
          if (!playingRequested.current || finishing.current) return;
          clearWait();
          setPhase("playing");
        }}
        onWaiting={waitForVideo}
        onStalled={waitForVideo}
        onEnded={finish}
        onError={fail}
      />

      {!showVideo && (
        <div className="absolute inset-0 z-10 flex items-center justify-center overflow-y-auto bg-[radial-gradient(120%_120%_at_50%_100%,rgba(132,16,29,0.2),transparent_42%),#000] p-4 text-zinc-300">
          <div className="m-auto flex w-full max-w-md flex-col items-center gap-4 rounded-[26px] border border-white/10 bg-white/[0.03] px-4 py-6 text-center sm:px-7 sm:py-9">
            <h2 className="font-fontick text-xl font-semibold uppercase tracking-[0.16em] text-zinc-100">Интро</h2>
            <p className="text-sm text-zinc-300" role="status">
              {phase === "loading" ? "Запускаем видео…" : phase === "failed" ? "Видео не запустилось. Можно открыть сайт без интро." : "Посмотреть заставку или сразу перейти на сайт."}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {phase !== "loading" && (
                <button type="button" onClick={start} className="min-h-11 rounded-full bg-white px-5 py-2 text-sm font-bold text-black hover:bg-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                  {phase === "failed" ? "Повторить" : "Смотреть интро"}
                </button>
              )}
              <button type="button" onClick={finish} className={skipClass}>Перейти на сайт</button>
            </div>
          </div>
        </div>
      )}

      {phase === "playing" && (
        <button type="button" onClick={finish} className={`absolute right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] ${skipClass}`}>
          Пропустить интро
        </button>
      )}
    </div>
  );
}

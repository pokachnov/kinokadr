import {
  useRef,
  useState,
  useEffect,
  useImperativeHandle,
  type Ref,
} from "react";
import { Pause, Play, VideoOff } from "lucide-react";
import type { Embed } from "../game/data";

export type Player = { play: () => void };
export function Video({
  src,
  embed,
  visible,
  ref,
}: {
  src: string;
  embed: Embed;
  visible: boolean;
  ref: Ref<Player>;
}) {
  // A local file is preferred; the official player is the fallback when it is absent.
  return embed ? (
    <WithFallback src={src} embed={embed} visible={visible} ref={ref} />
  ) : (
    <Local src={src} visible={visible} ref={ref} />
  );
}
function WithFallback({
  src,
  embed,
  visible,
  ref,
}: {
  src: string;
  embed: NonNullable<Embed>;
  visible: boolean;
  ref: Ref<Player>;
}) {
  const [fallback, setFallback] = useState(false);
  const player = useRef<Player>(null);
  useImperativeHandle(ref, () => ({ play: () => player.current?.play() }));
  return fallback ? (
    <EmbedPlayer embed={embed} visible={visible} ref={player} />
  ) : (
    <Local src={src} visible={visible} ref={player} onMissing={() => setFallback(true)} />
  );
}
function Local({
  src,
  visible,
  ref,
  onMissing,
}: {
  src: string;
  visible: boolean;
  ref: Ref<Player>;
  onMissing?: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const wantsPlayback = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  function play() {
    const el = video.current;
    if (!el || failed) return;
    wantsPlayback.current = true;
    el.muted = false;
    el.play().catch(() => {
      if (!el.paused) return;
      wantsPlayback.current = false;
      if (el.error) fail();
      setPlaying(false);
    });
  }
  function fail() {
    if (onMissing) onMissing();
    else setFailed(true);
  }
  // Windows WebKit can pause before or after a native loop seek.
  function checkLoop() {
    const el = video.current;
    if (
      el &&
      wantsPlayback.current &&
      el.paused &&
      !el.seeking &&
      !el.error &&
      !document.hidden &&
      (el.currentTime < 0.3 || el.ended)
    )
      play();
  }
  useImperativeHandle(ref, () => ({ play }));
  useEffect(() => {
    const el = video.current!;
    function stop() {
      wantsPlayback.current = false;
      el.pause();
    }
    window.addEventListener("pagehide", stop);
    return () => {
      window.removeEventListener("pagehide", stop);
      stop();
      el.removeAttribute("src");
      el.load();
    };
  }, []);
  return (
    <div hidden={!visible} className="player">
      <video
        ref={video}
        hidden={failed}
        src={import.meta.env.BASE_URL + src}
        loop
        playsInline
        preload="auto"
        onPlay={() => setPlaying(true)}
        onPause={() => {
          setPlaying(false);
          checkLoop();
        }}
        onSeeked={checkLoop}
        onError={fail}
      />
      {failed ? (
        <p className="flex items-center justify-center gap-3" role="status">
          <VideoOff />
          Фрагмент недоступен
        </p>
      ) : (
        <button
          className="secondary"
          onClick={() => {
            if (!playing) return play();
            wantsPlayback.current = false;
            video.current?.pause();
          }}
        >
          {playing ? (
            <>
              <Pause />
              Пауза
            </>
          ) : (
            <>
              <Play />
              Воспроизвести
            </>
          )}
        </button>
      )}
    </div>
  );
}
// Official RUTUBE / YouTube player (the platforms' own embed code). Messages follow
// rutube.ru/info/embed and developers.google.com/youtube/iframe_api_reference.
function EmbedPlayer({
  embed,
  visible,
  ref,
}: {
  embed: NonNullable<Embed>;
  visible: boolean;
  ref: Ref<Player>;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false);
  const wants = useRef(false);
  const [playing, setPlaying] = useState(false);
  const rutube = embed.provider === "rutube";
  const origin = rutube ? "https://rutube.ru" : "https://www.youtube-nocookie.com";
  const query = new URLSearchParams();
  if (embed.start !== null) query.set(rutube ? "t" : "start", String(embed.start));
  if (embed.end !== null) query.set(rutube ? "stopTime" : "end", String(embed.end));
  if (!rutube) {
    query.set("rel", "0");
    query.set("playsinline", "1");
  }
  const url = rutube
    ? `https://rutube.ru/play/embed/${embed.id}?${query}`
    : `https://www.youtube-nocookie.com/embed/${embed.id}?${query}`;
  const api = useRef<{ play: () => void; pause: () => void }>(null);
  useImperativeHandle(ref, () => ({ play: () => api.current?.play() }));
  useEffect(() => {
    function send(message: object) {
      frame.current?.contentWindow?.postMessage(JSON.stringify(message), origin);
    }
    const command = (name: "play" | "pause") =>
      rutube
        ? { type: "player:" + name, data: {} }
        : { event: "command", func: name === "play" ? "playVideo" : "pauseVideo" };
    function seek(seconds: number) {
      send(
        rutube
          ? { type: "player:setCurrentTime", data: { time: seconds } }
          : { event: "command", func: "seekTo", args: [seconds, true] },
      );
    }
    function play() {
      wants.current = true;
      if (!ready.current) return;
      send(command("play"));
      setPlaying(true);
    }
    function pause() {
      wants.current = false;
      if (ready.current) send(command("pause"));
      setPlaying(false);
    }
    function loop() {
      if (!wants.current || embed.start === null) return;
      seek(embed.start);
      send(command("play"));
    }
    function onMessage(event: MessageEvent<unknown>) {
      if (event.origin !== origin) return;
      let m: { type?: string; event?: string; info?: { playerState?: number }; data?: { state?: string; time?: number } };
      try {
        m = typeof event.data === "string" ? JSON.parse(event.data) : (event.data as typeof m);
      } catch {
        return;
      }
      if (!m || typeof m !== "object") return;
      if (m.type === "player:ready") {
        ready.current = true;
        if (wants.current) play();
      }
      if (m.type === "player:changeState") {
        const state = String(m.data?.state ?? "");
        if (/pause|stop|end/i.test(state)) setPlaying(false);
        else if (/playing|buffering/i.test(state)) setPlaying(true); // seeking/seeked keep the current state
      }
      if (m.type === "player:currentTime" && wants.current && embed.end !== null && (m.data?.time ?? 0) >= embed.end)
        loop();
      if (m.type === "player:playComplete") loop();
      if (m.event === "infoDelivery" && m.info?.playerState === 0) loop();
    }
    api.current = { play, pause };
    window.addEventListener("message", onMessage);
    return () => {
      api.current = null;
      window.removeEventListener("message", onMessage);
      pause();
    };
  }, [embed, origin, rutube]);
  return (
    <div hidden={!visible} className="player">
      <iframe
        ref={frame}
        src={url}
        title="Фрагмент фильма"
        allow="autoplay; fullscreen"
        allowFullScreen
      />
      <button className="secondary" onClick={() => (playing ? api.current?.pause() : api.current?.play())}>
        {playing ? (
          <>
            <Pause />
            Пауза
          </>
        ) : (
          <>
            <Play />
            Воспроизвести
          </>
        )}
      </button>
    </div>
  );
}

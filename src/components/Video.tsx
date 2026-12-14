import {
  useRef,
  useState,
  useEffect,
  useImperativeHandle,
  type Ref,
} from "react";
import { Pause, Play, VideoOff } from "lucide-react";

export type Player = { play: () => void };
export function Video({
  src,
  visible,
  ref,
}: {
  src: string;
  visible: boolean;
  ref: Ref<Player>;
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
      if (el.error) setFailed(true);
      setPlaying(false);
    });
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
        onError={() => setFailed(true)}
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

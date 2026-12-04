import { useEffect, useRef, useState } from "react";
import { Radio, Tv } from "lucide-react";

type ChannelCategory = "Angola" | "África" | "Mundo" | "Economia" | "Ciência";
type Channel = {
  id: string;
  number: number;
  name: string;
  logo: string;
  initials: string;
  color: string;
  categories: ChannelCategory[];
  streamUrl: string;
  playback: "hls" | "youtube" | "embed";
};

const categories: ChannelCategory[] = ["Angola", "África", "Mundo", "Economia", "Ciência"];

const channels: Channel[] = [
  {
    id: "france24",
    number: 1,
    name: "France 24",
    logo: "https://www.france24.com/favicon.ico",
    initials: "F24",
    color: "bg-blue-700",
    categories: ["Mundo", "Economia", "Ciência"],
    streamUrl:
      "https://www.youtube-nocookie.com/embed/live_stream?channel=UCQfwfsi5VrQ8yKZ-UWmAEFg",
    playback: "youtube",
  },
  {
    id: "africanews",
    number: 2,
    name: "Africanews",
    logo: "https://www.africanews.com/favicon-96x96.png?v=3",
    initials: "AN",
    color: "bg-fuchsia-700",
    categories: ["Angola", "África", "Economia"],
    streamUrl:
      "https://www.youtube-nocookie.com/embed/live_stream?channel=UCW2QcKZiU8aUGg4yxCIditg",
    playback: "youtube",
  },
  {
    id: "dw",
    number: 3,
    name: "DW",
    logo: "https://www.dw.com/favicon.ico",
    initials: "DW",
    color: "bg-sky-700",
    categories: ["Angola", "África", "Mundo", "Ciência"],
    streamUrl:
      "https://dwamdstream104.akamaized.net/hls/live/2015530/dwstream104/stream04/streamPlaylist.m3u8",
    playback: "hls",
  },
  {
    id: "aljazeera",
    number: 4,
    name: "Al Jazeera",
    logo: "https://www.aljazeera.com/favicon.ico",
    initials: "AJ",
    color: "bg-amber-700",
    categories: ["Mundo", "Economia", "Ciência"],
    streamUrl:
      "https://www.youtube-nocookie.com/embed/live_stream?channel=UCNye-wNBqNL5ZzHSJj3l8Bg",
    playback: "youtube",
  },
  {
    id: "tpa1",
    number: 5,
    name: "TPA 1",
    logo: "https://tpa.tecla21.ao/assets/Tpa_Red-9c17d0f2.png",
    initials: "TPA 1",
    color: "bg-red-700",
    categories: ["Angola"],
    streamUrl: "https://player.kick.com/tpa1",
    playback: "embed",
  },
  {
    id: "tpa2",
    number: 6,
    name: "TPA 2",
    logo: "https://tpa.tecla21.ao/assets/Tpa_Red-9c17d0f2.png",
    initials: "TPA 2",
    color: "bg-red-700",
    categories: ["Angola"],
    streamUrl: "https://player.kick.com/tpa2",
    playback: "embed",
  },
  {
    id: "euronews",
    number: 7,
    name: "Euronews",
    logo: "https://www.euronews.com/favicon.ico",
    initials: "EN",
    color: "bg-sky-600",
    categories: ["Mundo", "Economia", "Ciência"],
    streamUrl: "https://www.youtube-nocookie.com/embed/pykpO5kQJ98",
    playback: "youtube",
  },
  {
    id: "bbc",
    number: 8,
    name: "BBC News",
    logo: "https://www.bbc.com/favicon.ico",
    initials: "BBC",
    color: "bg-red-700",
    categories: ["Mundo", "Economia", "Ciência"],
    streamUrl:
      "https://www.youtube-nocookie.com/embed/live_stream?channel=UC16niRr50-MSBwiO3YDb3RA",
    playback: "youtube",
  },
];

export default function BSeguroTV() {
  const [selectedChannelId, setSelectedChannelId] = useState(channels[0].id);
  const [filter, setFilter] = useState<ChannelCategory | "Todos">("Todos");
  const [playerError, setPlayerError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const selectedChannel = channels.find(({ id }) => id === selectedChannelId) ?? channels[0];
  const visibleChannels = channels.filter(
    (channel) => filter === "Todos" || channel.categories.includes(filter),
  );

  useEffect(() => {
    if (selectedChannel.playback !== "hls") {
      setPlayerError(null);
      return;
    }

    const video = videoRef.current;
    if (!video) {
      return;
    }

    let disposed = false;
    let hls: import("hls.js").default | null = null;
    const handleNativeError = () =>
      setPlayerError("Não foi possível reproduzir esta transmissão neste momento.");

    setPlayerError(null);

    async function attachStream() {
      if (video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = selectedChannel.streamUrl;
        video.addEventListener("error", handleNativeError);
        return;
      }

      const { default: Hls } = await import("hls.js");
      if (disposed) {
        return;
      }
      if (!Hls.isSupported()) {
        setPlayerError("Este navegador não suporta a reprodução desta transmissão.");
        return;
      }

      hls = new Hls();
      hls.loadSource(selectedChannel.streamUrl);
      hls.attachMedia(video);
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          setPlayerError("A transmissão não está disponível. Tenta novamente mais tarde.");
        }
      });
    }

    void attachStream().catch((error: unknown) => {
      console.error("Não foi possível iniciar a transmissão de TV.", error);
      if (!disposed) {
        setPlayerError("Não foi possível iniciar a transmissão neste momento.");
      }
    });

    return () => {
      disposed = true;
      video.removeEventListener("error", handleNativeError);
      hls?.destroy();
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, [selectedChannel]);

  return (
    <section className="screen-arrive pb-5" aria-label="BSeguro TV">
      <header className="mb-5 rounded-3xl bg-gradient-to-br from-slate-950 via-blue-950 to-blue-800 p-5 text-white shadow-[0_14px_32px_rgba(15,23,42,0.2)]">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-blue-200">
          <Radio className="size-4" aria-hidden="true" />
          Informação em direto
        </p>
        <h1 className="mt-3 font-heading text-2xl font-bold tracking-tight">BSeguro TV</h1>
        <p className="mt-1 text-sm leading-relaxed text-blue-100">
          Acompanha notícias de Angola, África e do mundo sem sair da aplicação.
        </p>
      </header>

      <section aria-label={`Transmissão de ${selectedChannel.name}`}>
        <div className="overflow-hidden rounded-2xl bg-slate-950 shadow-[0_8px_24px_rgba(15,23,42,0.15)]">
          {selectedChannel.playback === "hls" ? (
            <video
              key={selectedChannel.id}
              ref={videoRef}
              controls
              playsInline
              preload="none"
              aria-label={`Transmissão em direto de ${selectedChannel.name}`}
              className="aspect-[4/5] w-full bg-black"
            />
          ) : (
            <iframe
              key={selectedChannel.id}
              title={`Transmissão em direto de ${selectedChannel.name}`}
              src={selectedChannel.streamUrl}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              className="aspect-[4/5] w-full border-0"
            />
          )}
        </div>

        {playerError && (
          <p role="status" className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            {playerError}
          </p>
        )}

        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="relative flex size-2.5 shrink-0">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-red-400 opacity-60" />
              <span className="relative inline-flex size-2.5 rounded-full bg-red-600" />
            </span>
            <h2 className="truncate font-heading text-base font-bold">{selectedChannel.name}</h2>
          </div>
          <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-bold text-muted-foreground">
            Canal {selectedChannel.number}
          </span>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          A disponibilidade da reprodução incorporada depende do canal e da região.
        </p>
      </section>

      <section className="mt-5" aria-labelledby="tv-channels-heading">
        <div className="flex items-center justify-between gap-3">
          <h2 id="tv-channels-heading" className="font-heading text-base font-bold">
            Mudar de canal
          </h2>
          <span className="text-xs font-medium text-muted-foreground">
            {String(selectedChannel.number).padStart(2, "0")} /{" "}
            {String(channels.length).padStart(2, "0")}
          </span>
        </div>
        <div
          className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-2"
          aria-label="Filtrar canais"
        >
          {(["Todos", ...categories] as const).map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setFilter(category)}
              aria-pressed={filter === category}
              className={`shrink-0 rounded-full border px-3 py-2 text-xs font-semibold transition-colors ${
                filter === category
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-muted"
              }`}
            >
              {category}
            </button>
          ))}
        </div>

        <ul className="-mx-5 mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-3">
          {visibleChannels.map((channel) => (
            <li key={channel.id} className="snap-start">
              <button
                type="button"
                onClick={() => setSelectedChannelId(channel.id)}
                aria-pressed={selectedChannel.id === channel.id}
                aria-label={`Canal ${channel.number}: ${channel.name}`}
                className={`flex min-h-36 w-32 flex-col items-start justify-between gap-3 rounded-2xl border p-3 text-left transition-colors ${
                  selectedChannel.id === channel.id
                    ? "border-primary bg-blue-50/70 shadow-sm"
                    : "border-border bg-white hover:border-primary/40 hover:bg-muted/50"
                }`}
              >
                <span className="flex w-full items-center justify-between">
                  <span
                    className={`flex size-8 items-center justify-center rounded-full text-xs font-extrabold ${
                      selectedChannel.id === channel.id
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {String(channel.number).padStart(2, "0")}
                  </span>
                  {selectedChannel.id === channel.id ? (
                    <Radio className="size-4 text-primary" aria-label="A reproduzir" />
                  ) : (
                    <Tv className="size-4 text-muted-foreground" aria-hidden="true" />
                  )}
                </span>
                <ChannelLogo channel={channel} />
                <span className="w-full truncate text-sm font-bold">{channel.name}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </section>
  );
}

function ChannelLogo({ channel }: { channel: Channel }) {
  const [hasLogo, setHasLogo] = useState(true);

  return hasLogo ? (
    <img
      src={channel.logo}
      alt={`Logótipo ${channel.name}`}
      onError={() => setHasLogo(false)}
      className="size-12 shrink-0 rounded-xl border border-border/70 bg-white object-contain p-1.5"
    />
  ) : (
    <span
      aria-label={`Logótipo ${channel.name}`}
      className={`flex size-12 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold text-white ${channel.color}`}
    >
      {channel.initials}
    </span>
  );
}

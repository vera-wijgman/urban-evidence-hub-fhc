import { Button } from "@/components/ui/button";

interface Props {
  onStart: () => void;
}

export function AssistantWelcome({ onStart }: Props) {
  return (
    <div className="absolute inset-0 z-[1000] flex items-center justify-center bg-gradient-to-br from-[oklch(0.95_0.03_140)]/95 to-[oklch(0.9_0.05_150)]/95 backdrop-blur-sm">
      <div className="kr-fade-in mx-4 max-w-2xl rounded-3xl bg-card p-8 md:p-12 shadow-2xl border">
        <div className="flex flex-col md:flex-row items-center gap-8">
          <div className="shrink-0">
            <AssistantSvg />
          </div>
          <div className="text-center md:text-left">
            <p className="text-sm uppercase tracking-[0.18em] text-primary font-semibold mb-2">Kanaleneiland</p>
            <h1 className="text-3xl md:text-4xl font-semibold text-foreground leading-tight">
              Hi, I'm your Kanaleneiland Route Assistant.
            </h1>
            <p className="mt-3 text-muted-foreground text-lg">
              How can I help you move through the neighborhood — actively, safely, or calmly?
            </p>
            <Button size="lg" onClick={onStart} className="mt-6 h-12 px-6 text-base">
              Plan my route
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function AssistantSvg() {
  return (
    <svg width="180" height="200" viewBox="0 0 180 200" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* tree */}
      <g className="kr-sway">
        <rect x="20" y="130" width="8" height="50" rx="2" fill="#6b4423" />
        <circle cx="24" cy="120" r="28" fill="#3a7d55" />
        <circle cx="10" cy="130" r="18" fill="#4a8d65" />
        <circle cx="40" cy="128" r="20" fill="#2e6a45" />
        <circle cx="24" cy="105" r="16" fill="#4a8d65" />
      </g>
      {/* body */}
      <ellipse cx="105" cy="185" rx="50" ry="8" fill="#000" opacity="0.08" />
      <rect x="80" y="105" width="60" height="70" rx="22" fill="#3a7d55" />
      {/* head */}
      <circle cx="110" cy="80" r="32" fill="#fde6c8" />
      <circle cx="110" cy="80" r="32" fill="none" stroke="#3a7d55" strokeWidth="3" />
      {/* hair */}
      <path d="M80 70 Q110 35 140 70 L140 60 Q110 30 80 60 Z" fill="#3a3327" />
      {/* eyes */}
      <circle cx="100" cy="80" r="3" fill="#22312a" />
      <circle cx="120" cy="80" r="3" fill="#22312a" />
      {/* smile */}
      <path d="M100 92 Q110 100 120 92" stroke="#22312a" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      {/* waving arm */}
      <g className="kr-wave">
        <rect x="138" y="110" width="14" height="40" rx="7" fill="#3a7d55" />
        <circle cx="145" cy="105" r="9" fill="#fde6c8" />
      </g>
      {/* other arm */}
      <rect x="68" y="115" width="14" height="40" rx="7" fill="#3a7d55" />
    </svg>
  );
}

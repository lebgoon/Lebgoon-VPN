import { motion, AnimatePresence } from "motion/react";
import type { NatsukiReaction } from "../data/natsuki";
import type { VpnSnapshot } from "../types/vpn";

interface NatsukiMascotProps {
  reaction: NatsukiReaction;
  status: VpnSnapshot["status"] | "idle";
  onPoke: () => void;
  compact?: boolean;
}

export function NatsukiMascot({ reaction, status, onPoke, compact = false }: NatsukiMascotProps) {
  const isConnected = status === "connected";
  const isConnecting = status === "connecting";

  return (
    <div className={`pink-glass-strong rounded-3xl p-5 flex flex-col gap-4 ${compact ? "" : "h-full"}`}>
      {/* Prominent Full-Face Portrait Stage */}
      <motion.button
        type="button"
        onClick={onPoke}
        whileHover={{ scale: 1.015 }}
        whileTap={{ scale: 0.98 }}
        transition={{ type: "spring", stiffness: 380, damping: 24 }}
        className="group relative w-full overflow-hidden rounded-2xl border border-[var(--glass-border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] cursor-pointer text-left"
        style={{
          background: "var(--stage-bg)",
          minHeight: compact ? "220px" : "300px",
        }}
        aria-label="Interact with Natsuki mascot"
      >
        {/* Soft sakura rim vignette */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: isConnected
              ? "radial-gradient(circle at 50% 25%, rgba(244,63,126,0.08) 0%, rgba(244,63,126,0.22) 100%)"
              : isConnecting
                ? "radial-gradient(circle at 50% 25%, rgba(251,191,36,0.06) 0%, rgba(244,63,126,0.18) 100%)"
                : "radial-gradient(circle at 50% 25%, transparent 55%, rgba(219,39,119,0.16) 100%)",
          }}
        />

        {/* Uploaded Natsuki Reference Image — full face prominently framed */}
        <motion.img
          src="/assets/aistudio/image_456c9f20.png"
          alt="Natsuki from Doki Doki Literature Club — LEBGOON VPN mascot"
          referrerPolicy="no-referrer"
          animate={{
            y: isConnected ? [0, -4, 0] : isConnecting ? [0, -2, 0] : 0,
          }}
          transition={{
            duration: isConnecting ? 1.1 : 3.2,
            repeat: isConnected || isConnecting ? Infinity : 0,
            ease: "easeInOut",
          }}
          className={`relative z-10 mx-auto w-full object-contain object-top transition-transform duration-300 group-hover:scale-[1.03] ${
            compact ? "h-[230px]" : "h-[310px]"
          }`}
          style={{ mixBlendMode: "multiply" }}
        />

        {/* Clean unboxed bottom caption strip inside stage */}
        <div className="relative z-20 flex items-center justify-between px-4 py-2.5 bg-white/75 backdrop-blur-md border-t border-pink-200/80 text-xs text-pink-950">
          <span className="font-display font-semibold tracking-tight">Natsuki</span>
          <span className="text-pink-700 font-medium">{reaction.moodLabel} · Tap to talk</span>
        </div>
      </motion.button>

      {/* Tsundere Dialogue Speech Area */}
      <div className="flex flex-col gap-2 px-1">
        <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span>Mascot reaction</span>
          <span className="font-mono-num">{reaction.mood}</span>
        </div>
        <AnimatePresence mode="wait">
          <motion.p
            key={reaction.line}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="text-[15px] leading-relaxed font-medium text-[var(--text-primary)] min-h-[3.25rem]"
          >
            “{reaction.line}”
          </motion.p>
        </AnimatePresence>
      </div>
    </div>
  );
}

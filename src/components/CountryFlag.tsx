interface CountryFlagProps {
  code: string;
  size?: "sm" | "md";
}

export function CountryFlag({ code, size = "md" }: CountryFlagProps) {
  const c = (code || "").toUpperCase();
  const dims = size === "sm" ? "w-6 h-[17px]" : "w-8 h-[22px]";

  const wrap = (inner: React.ReactNode) => (
    <span className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[5px] border border-[var(--glass-border-strong)] bg-black/20 ${dims}`}>
      <svg viewBox="0 0 28 20" className="h-full w-full block" aria-hidden="true">
        {inner}
      </svg>
    </span>
  );

  if (c === "FASTEST") {
    return wrap(
      <>
        <rect width="28" height="20" fill="#2b0c22" />
        <path d="M15.5 2.5L8.5 11.2h4.7l-1 6.3 7.3-8.7h-4.7l.7-6.3z" fill="#fb7185" />
      </>,
    );
  }
  if (c === "HUB") {
    return wrap(
      <>
        <rect width="28" height="20" fill="#230b1d" />
        <circle cx="14" cy="10" r="6.5" fill="none" stroke="#f472b6" strokeWidth="1.4" />
        <ellipse cx="14" cy="10" rx="3" ry="6.5" fill="none" stroke="#fbcfe8" strokeWidth="1.1" />
        <path d="M7.5 10h13" stroke="#fbcfe8" strokeWidth="1.1" />
      </>,
    );
  }
  if (c === "RELAY") {
    return wrap(
      <>
        <rect width="28" height="20" fill="#2d1035" />
        <path d="M7 13.5c0-3.2 2.4-5.5 5.4-5.5a4.6 4.6 0 0 1 8.8 1.5A3.3 3.3 0 0 1 20.5 16H8.8A2.8 2.8 0 0 1 7 13.5z" fill="#e879f9" />
      </>,
    );
  }
  if (c === "US") {
    return wrap(
      <>
        <rect width="28" height="20" fill="#fff" />
        <g fill="#b22234">
          <rect y="0" width="28" height="2.2" />
          <rect y="4.4" width="28" height="2.2" />
          <rect y="8.8" width="28" height="2.2" />
          <rect y="13.2" width="28" height="2.2" />
          <rect y="17.6" width="28" height="2.4" />
        </g>
        <rect width="12.5" height="11" fill="#3c3b6e" />
      </>,
    );
  }
  if (c === "DE") {
    return wrap(
      <>
        <rect width="28" height="6.8" fill="#111" />
        <rect y="6.6" width="28" height="6.8" fill="#dd0000" />
        <rect y="13.2" width="28" height="6.8" fill="#ffce00" />
      </>,
    );
  }
  if (c === "JP") {
    return wrap(
      <>
        <rect width="28" height="20" fill="#fff" />
        <circle cx="14" cy="10" r="5.2" fill="#bc002d" />
      </>,
    );
  }
  if (c === "GB") {
    return wrap(
      <>
        <rect width="28" height="20" fill="#012169" />
        <path d="M0 0l28 20M28 0L0 20" stroke="#fff" strokeWidth="3.5" />
        <path d="M0 0l28 20M28 0L0 20" stroke="#c8102e" strokeWidth="1.6" />
        <path d="M14 0v20M0 10h28" stroke="#fff" strokeWidth="5.4" />
        <path d="M14 0v20M0 10h28" stroke="#c8102e" strokeWidth="3.2" />
      </>,
    );
  }
  if (c === "NL") {
    return wrap(
      <>
        <rect width="28" height="6.8" fill="#ae1c28" />
        <rect y="6.6" width="28" height="6.8" fill="#fff" />
        <rect y="13.2" width="28" height="6.8" fill="#21468b" />
      </>,
    );
  }
  if (c === "FR") {
    return wrap(
      <>
        <rect width="9.5" height="20" fill="#002395" />
        <rect x="9.25" width="9.5" height="20" fill="#fff" />
        <rect x="18.5" width="9.5" height="20" fill="#ed2939" />
      </>,
    );
  }
  if (c === "CA") {
    return wrap(
      <>
        <rect width="7" height="20" fill="#ff0000" />
        <rect x="7" width="14" height="20" fill="#fff" />
        <rect x="21" width="7" height="20" fill="#ff0000" />
        <path d="M14 5l1.3 2.7 2.5-.5-.9 2.3 1.8 1.2-2.6.6.4 2.2h-2.1v2.2h-.8v-2.2H11.5l.4-2.2-2.6-.6 1.8-1.2-.9-2.3 2.5.5z" fill="#ff0000" />
      </>,
    );
  }
  if (c === "AU" || c === "NZ") {
    return wrap(
      <>
        <rect width="28" height="20" fill="#012169" />
        <path d="M0 0l13 10M13 0L0 10" stroke="#fff" strokeWidth="2.2" />
        <path d="M6.5 0v10M0 5h13" stroke="#fff" strokeWidth="3.2" />
        <path d="M6.5 0v10M0 5h13" stroke="#e4002b" strokeWidth="1.8" />
        <circle cx="21" cy="7" r="1.3" fill={c === "NZ" ? "#e4002b" : "#fff"} />
        <circle cx="23" cy="13" r="1.4" fill={c === "NZ" ? "#e4002b" : "#fff"} />
      </>,
    );
  }
  if (c === "SE" || c === "FI" || c === "NO" || c === "DK") {
    const bg = c === "SE" ? "#006aa7" : c === "FI" ? "#fff" : c === "NO" ? "#ba0c2f" : "#c8102e";
    const cross = c === "SE" ? "#fecc00" : c === "FI" ? "#003580" : c === "NO" ? "#00205b" : "#fff";
    return wrap(
      <>
        <rect width="28" height="20" fill={bg} />
        <path d="M9.5 0v20M0 10h28" stroke={cross} strokeWidth={c === "NO" ? "4.6" : "3.6"} />
        {c === "NO" && <path d="M9.5 0v20M0 10h28" stroke="#fff" strokeWidth="1.2" opacity="0.7" />}
      </>,
    );
  }
  if (c === "CH") {
    return wrap(
      <>
        <rect width="28" height="20" fill="#d52b1e" />
        <rect x="12" y="4.5" width="4" height="11" fill="#fff" />
        <rect x="8.5" y="8" width="11" height="4" fill="#fff" />
      </>,
    );
  }
  if (c === "IT" || c === "IE" || c === "BE" || c === "RO") {
    const colors: Record<string, [string, string, string]> = {
      IT: ["#009246", "#fff", "#ce2b37"],
      IE: ["#169b62", "#fff", "#ff883e"],
      BE: ["#111", "#fae042", "#ed2939"],
      RO: ["#002b7f", "#fcd116", "#ce1126"],
    };
    const [a, b, d] = colors[c];
    return wrap(
      <>
        <rect width="9.5" height="20" fill={a} />
        <rect x="9.25" width="9.5" height="20" fill={b} />
        <rect x="18.5" width="9.5" height="20" fill={d} />
      </>,
    );
  }
  if (c === "ES" || c === "AT" || c === "PL" || c === "UA") {
    if (c === "ES") {
      return wrap(
        <>
          <rect width="28" height="5" fill="#aa151b" />
          <rect y="5" width="28" height="10" fill="#f1bf00" />
          <rect y="15" width="28" height="5" fill="#aa151b" />
        </>,
      );
    }
    if (c === "AT") {
      return wrap(
        <>
          <rect width="28" height="6.8" fill="#ed2939" />
          <rect y="6.6" width="28" height="6.8" fill="#fff" />
          <rect y="13.2" width="28" height="6.8" fill="#ed2939" />
        </>,
      );
    }
    if (c === "PL") {
      return wrap(
        <>
          <rect width="28" height="10" fill="#fff" />
          <rect y="10" width="28" height="10" fill="#dc143c" />
        </>,
      );
    }
    return wrap(
      <>
        <rect width="28" height="10" fill="#005bbb" />
        <rect y="10" width="28" height="10" fill="#ffd500" />
      </>,
    );
  }
  if (c === "AR") {
    return wrap(
      <>
        <rect width="28" height="6.8" fill="#74acdf" />
        <rect y="6.6" width="28" height="6.8" fill="#fff" />
        <rect y="13.2" width="28" height="6.8" fill="#74acdf" />
        <circle cx="14" cy="10" r="2.1" fill="#f6b40e" />
      </>,
    );
  }
  if (c === "ZA") {
    return wrap(
      <>
        <rect width="28" height="10" fill="#e03c31" />
        <rect y="10" width="28" height="10" fill="#001489" />
        <path d="M0 0l13 10L0 20" fill="#007749" stroke="#fff" strokeWidth="2" />
        <rect x="11" y="7.8" width="17" height="4.4" fill="#007749" />
      </>,
    );
  }
  if (c === "HK") {
    return wrap(
      <>
        <rect width="28" height="20" fill="#de2910" />
        <circle cx="14" cy="10" r="4.2" fill="#fff" opacity="0.92" />
      </>,
    );
  }
  if (c === "BR") {
    return wrap(
      <>
        <rect width="28" height="20" fill="#009c3b" />
        <polygon points="14,2.6 25,10 14,17.4 3,10" fill="#ffdf00" />
        <circle cx="14" cy="10" r="3.8" fill="#002776" />
      </>,
    );
  }

  // Crisp monogram badge for remaining ISO country codes
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-[5px] border border-[var(--glass-border-strong)] bg-[var(--accent-soft)] font-mono-num text-[10px] font-semibold text-[var(--text-primary)] ${dims}`}>
      {c.slice(0, 2) || "GL"}
    </span>
  );
}

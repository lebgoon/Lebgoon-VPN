import type { LangCode, TabId, VpnSnapshot } from "../types/vpn";

export type NatsukiMood = "tsundere" | "focused" | "flustered" | "protective" | "annoyed" | "helpful";

export interface NatsukiReaction {
  mood: NatsukiMood;
  moodLabel: string;
  line: string;
}

const POKE_LINES_EN: NatsukiReaction[] = [
  {
    mood: "tsundere",
    moodLabel: "Crossed arms",
    line: "W-what are you staring at?! Check your exit node instead of poking my screen!",
  },
  {
    mood: "flustered",
    moodLabel: "Flustered",
    line: "I-it's not like I tuned these Fastly MASQUE routes because I wanted you to have low ping or anything!",
  },
  {
    mood: "tsundere",
    moodLabel: "Hmph",
    line: "Dummy! Keep your sessionToken private! Even I know better than to leak HKDF keys!",
  },
  {
    mood: "protective",
    moodLabel: "Guarding",
    line: "Hey, if trackers try to follow you, my shield blocks them cold. Don't forget to thank me later!",
  },
  {
    mood: "flustered",
    moodLabel: "Blushing",
    line: "You actually like the pink glass look? Well... obviously! I have way better taste than that old blue terminal!",
  },
  {
    mood: "helpful",
    moodLabel: "Focused",
    line: "If your ISP blocks Mozilla directly, use the Tools tab to deploy a Cloudflare Worker Bridge. Even you can follow four steps!",
  },
];

const POKE_LINES_FA: NatsukiReaction[] = [
  {
    mood: "tsundere",
    moodLabel: "عصبی بانمک",
    line: "چ-چرا زل زدی بهم؟! به جای کلیک کردن روی من، وضعیت سرورها رو چک کن دیگه!",
  },
  {
    mood: "flustered",
    moodLabel: "خجالت‌زده",
    line: "ا-اینطور نیست که این مسیرهای Fastly رو فقط به خاطر پینگ پایین تو تنظیم کرده باشم، احمق!",
  },
  {
    mood: "protective",
    moodLabel: "مراقب",
    line: "اگه ردیاب‌ها و تبلیغات مزاحم بیان سراغت، سپر من فوری بلاکشون می‌کنه. بعدا تشکر یادت نره!",
  },
  {
    mood: "helpful",
    moodLabel: "دقیق",
    line: "اگه اینترنتت مستقیم وصل نمی‌شه، از تب ابزارها یه Bridge کلودفلر یا Relay بساز!",
  },
];

export function getNatsukiPokeReaction(index: number, lang: LangCode): NatsukiReaction {
  const list = lang === "fa" ? POKE_LINES_FA : POKE_LINES_EN;
  return list[Math.abs(index) % list.length];
}

export function getNatsukiReaction(
  snap: VpnSnapshot | null,
  activeTab: TabId,
  lang: LangCode,
  customOverride?: NatsukiReaction | null,
): NatsukiReaction {
  if (customOverride) return customOverride;

  if (!snap) {
    return lang === "fa"
      ? {
          mood: "focused",
          moodLabel: "در حال آماده‌سازی",
          line: "یه لحظه صبر کن! دارم لیست سرورهای Mozilla رو آماده می‌کنم...",
        }
      : {
          mood: "focused",
          moodLabel: "Warming up",
          line: "Hold on a second! I'm loading the Mozilla IP Protection endpoints right now...",
        };
  }

  if (snap.error) {
    const needsAuth = /sign in|account|token|bridge/i.test(snap.error);
    if (lang === "fa") {
      return {
        mood: "annoyed",
        moodLabel: needsAuth ? "نیاز به ورود" : "خطای مسیر",
        line: needsAuth
          ? "هی! هنوز وارد حساب Mozilla یا توکن نشدی که! من با چی تونل بزنم آخه؟"
          : `اه! یه چیزی مسیر رو بسته: ${snap.error}`,
      };
    }
    return {
      mood: "annoyed",
      moodLabel: needsAuth ? "Needs sign-in" : "Route blocked",
      line: needsAuth
        ? "Hey! You haven't signed in with a Mozilla account or token yet! What do you expect me to tunnel with?!"
        : `Ugh! Something got in the way: ${snap.error}`,
    };
  }

  if (snap.probing) {
    return lang === "fa"
      ? {
          mood: "focused",
          moodLabel: "اسکن نودها",
          line: "دارم پینگ همه نودها رو با TLS چک می‌کنم... معلومه سریع‌ترین رو برات پیدا می‌کنم!",
        }
      : {
          mood: "focused",
          moodLabel: "Probing latency",
          line: "Checking TLS handshake latency across every exit node... Obviously I'll find the fastest one!",
        };
  }

  if (snap.status === "connecting") {
    return lang === "fa"
      ? {
          mood: "focused",
          moodLabel: "در حال اتصال",
          line: `عجله نکن! دارم تونل رمزنگاری‌شده به ${snap.selectedName || "سرور"} رو برقرار می‌کنم...`,
        }
      : {
          mood: "focused",
          moodLabel: "Handshaking",
          line: `Stop rushing me! I'm negotiating the encrypted Fastly tunnel to ${snap.selectedName || "your exit"} right now...`,
        };
  }

  if (snap.status === "connected") {
    const place = snap.resolvedName || snap.selectedName || "the edge node";
    if (snap.globalActive) {
      return lang === "fa"
        ? {
            mood: "protective",
            moodLabel: "حفاظت سراسری",
            line: `تونل سراسری lebgoon0 روی ${place} فعاله! کل ترافیک سیستم زیر نظر منه، حواست باشه!`,
          }
        : {
            mood: "protective",
            moodLabel: "Full TUN active",
            line: `System-wide lebgoon0 TUN is locked onto ${place}! Every packet is guarded—don't do anything reckless!`,
          };
    }
    return lang === "fa"
      ? {
          mood: "flustered",
          moodLabel: "متصل و امن",
          line: `ب-بفرما! وصل شد به ${place}. فکر نکنی فقط به خاطر تو سریع وصلش کردم ها!`,
        }
      : {
          mood: "flustered",
          moodLabel: "Encrypted & live",
          line: `T-there! Routed cleanly through ${place}. Don't go thinking I got you this fast IP just because I like you!`,
        };
  }

  if (activeTab === "locations") {
    return lang === "fa"
      ? {
          mood: "helpful",
          moodLabel: "انتخاب کشور",
          line: "یکی از لوکیشن‌های سبز رو انتخاب کن، یا بزن روی سریع‌ترین تا خودم بهترینشو بردارم!",
        }
      : {
          mood: "helpful",
          moodLabel: "Node picker",
          line: "Pick any reachable Fastly location—or click Fastest here and let me choose properly!",
        };
  }

  if (activeTab === "tools") {
    return lang === "fa"
      ? {
          mood: "helpful",
          moodLabel: "ابزار دور زدن فیلتر",
          line: "اینجا می‌تونی کلید HAWK بسازی، فایل hub.json رو رمزگشایی کنی یا Cloudflare Bridge راه بندازی!",
        }
      : {
          mood: "helpful",
          moodLabel: "Bypass toolkit",
          line: "Derive HAWK headers, inspect sealed hub.json proxies, or deploy a Cloudflare Bridge right here.",
        };
  }

  if (activeTab === "installer") {
    return lang === "fa"
      ? {
          mood: "helpful",
          moodLabel: "نصب‌کننده اختصاصی",
          line: "اینم اسکریپت‌های نصب LEBGOON VPN برای ویندوز، مک و لینوکس—بدون هیچ پیش‌نیاز اضافه‌ای!",
        }
      : {
          mood: "helpful",
          moodLabel: "Installer suite",
          line: "Grab the standalone LEBGOON VPN installers for Windows, macOS, or Linux—zero Node.js required!",
        };
  }

  if (activeTab === "account" && !snap.account.signedIn) {
    return lang === "fa"
      ? {
          mood: "tsundere",
          moodLabel: "حساب کاربری",
          line: "توکن ۶۴ کاراکتری یا JWT خودت رو اینجا وارد کن تا بتونم از شبکه Firefox IP Protection استفاده کنم!",
        }
      : {
          mood: "tsundere",
          moodLabel: "Auth needed",
          line: "Paste a 64-hex FxA sessionToken or VPN JWT here—unless you plan on using Hub + Bridge instead!",
        };
  }

  return lang === "fa"
    ? {
        mood: "tsundere",
        moodLabel: "آماده اتصال",
        line: "هومف! معلوم نیست ترافیکت لو بره یا نه... بهتره دکمه اتصال رو بزنی، احمق!",
      }
    : {
        mood: "tsundere",
        moodLabel: "Standing by",
        line: "Hmph! It's not like I care if your connection is unencrypted or anything... B-but you should probably connect, dummy!",
      };
}

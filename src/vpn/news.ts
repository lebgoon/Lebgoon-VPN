import { httpsUrl, markdownBlocks } from "./markdown.ts";
import type { MarkdownBlock } from "./markdown.ts";

export const COUNTRIES = ["IR", "RU"] as const;
export const PLATFORMS = ["desktop", "android", "tv", "cli"] as const;
export const PLACES = ["settings", "bridge", "relay", "shield", "split", "accounts", "news"] as const;
export const LIMITS = {
  posts: 20,
  title: 120,
  description: 4000,
  button: 40,
  picture: 250_000,
  side: 1600,
  feed: 500_000,
} as const;
export const SIGNED_AS = "foxhole-news-v1\n";

export interface NewsPost {
  id: string;
  date: string;
  title: Record<string, string>;
  description: Record<string, string>;
  submitText?: Record<string, string>;
  submitUrl?: string;
  closeText?: Record<string, string>;
  platforms?: string[];
  countries?: string[];
  expires?: string;
  popup?: boolean;
}

export interface NewsFeedData {
  issued: string;
  posts: NewsPost[];
  newerPosts?: NewsPost[];
  images: Record<string, { sha256: string; type: string; size: number; w: number; h: number }>;
}

export function placeOf(url: unknown): string | null {
  if (typeof url !== "string") return null;
  const match = /^foxhole:\/\/([a-z-]+)$/i.exec(url.trim());
  if (!match) return null;
  const place = match[1].toLowerCase();
  return (PLACES as readonly string[]).includes(place) ? place : null;
}

export function feedOf(raw: unknown): NewsFeedData | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as Partial<NewsFeedData>;
  if (typeof data.issued !== "string" || !Array.isArray(data.posts)) return null;
  const combined = [...data.posts, ...(Array.isArray(data.newerPosts) ? data.newerPosts : [])];
  return {
    issued: data.issued,
    posts: combined,
    images: data.images && typeof data.images === "object" ? data.images : {},
  };
}

export function viewOf(
  _feed: NewsFeedData,
  post: NewsPost,
  lang: string,
  _preview: boolean = false,
): {
  title: string;
  blocks: MarkdownBlock[];
  submit?: string;
  url?: string;
  place?: string;
  close?: string;
} {
  const pick = (rec?: Record<string, string>): string | undefined =>
    rec?.[lang] ?? rec?.en ?? (rec ? Object.values(rec)[0] : undefined);
  const title = pick(post.title) ?? post.id;
  const md = pick(post.description) ?? "";
  const submit = pick(post.submitText);
  const close = pick(post.closeText);
  const place = placeOf(post.submitUrl) ?? undefined;
  const url = !place && httpsUrl(post.submitUrl) ? post.submitUrl : undefined;
  return {
    title,
    blocks: markdownBlocks(md),
    ...(submit ? { submit } : {}),
    ...(url ? { url } : {}),
    ...(place ? { place } : {}),
    ...(close ? { close } : {}),
  };
}

import { MAX_VALUE_LENGTH, isCellId, isMemberId, type CellId, type MemberId } from "./domain";

export type ManualPostInput = {
  url: string;
  publishedAt: string;
  caption: string;
  cellId: CellId;
  memberId: MemberId;
  value: string;
};

export function parseManualPostInput(value: unknown): ManualPostInput | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  const url = normalizeInstagramPostUrl(input.url);
  const publishedAt = normalizeDate(input.publishedAt);
  const caption = cleanText(input.caption, 5000);
  const recordValue = cleanText(input.value, MAX_VALUE_LENGTH);

  if (!url || !publishedAt || !isCellId(input.cellId) || !isMemberId(input.memberId) || !recordValue) {
    return null;
  }

  return {
    url,
    publishedAt,
    caption,
    cellId: input.cellId,
    memberId: input.memberId,
    value: recordValue
  };
}

function normalizeInstagramPostUrl(value: unknown) {
  if (typeof value !== "string") return "";
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || !["instagram.com", "www.instagram.com"].includes(url.hostname)) return "";
    const match = url.pathname.match(/^\/(p|reel)\/([\w-]+)\/?$/);
    return match ? `https://www.instagram.com/${match[1]}/${match[2]}/` : "";
  } catch {
    return "";
  }
}

function normalizeDate(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return "";
  return `${value}T03:00:00Z`;
}

function cleanText(value: unknown, maxLength: number) {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, maxLength)
    : "";
}

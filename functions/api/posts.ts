import { parseManualPostInput } from "../../shared/manual-posts";
import type { CellId, MemberId } from "../../shared/domain";

type Env = { DB: D1Database };

type ManualPostRow = {
  id: string;
  url: string;
  published_at: string;
  caption: string;
  cell_id: CellId;
  member_id: MemberId;
  value: string;
};

const MAX_BODY_BYTES = 8 * 1024;
const jsonHeaders = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff"
};

export const onRequest: PagesFunction<Env> = async ({ request, env }) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: jsonHeaders });

  if (request.method === "GET") {
    const result = await env.DB.prepare(
      `SELECT id, url, published_at, caption, cell_id, member_id, value
       FROM manual_posts ORDER BY published_at DESC, created_at DESC LIMIT 500`
    ).all<ManualPostRow>();
    return jsonResponse({ posts: (result.results ?? []).map(rowToPost) });
  }

  if (request.method === "POST") {
    const body = await readJson(request);
    const input = parseManualPostInput(body);
    if (!input) return jsonResponse({ error: "入力内容を確認してください" }, 400);

    const existing = await env.DB.prepare("SELECT id FROM manual_posts WHERE url = ?1 LIMIT 1").bind(input.url).first();
    if (existing) return jsonResponse({ error: "このInstagram投稿はすでに手動登録されています" }, 409);

    const id = `manual-${crypto.randomUUID()}`;
    await env.DB.prepare(
      `INSERT INTO manual_posts (id, url, published_at, caption, cell_id, member_id, value)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`
    ).bind(id, input.url, input.publishedAt, input.caption, input.cellId, input.memberId, input.value).run();

    return jsonResponse({ post: rowToPost({
      id,
      url: input.url,
      published_at: input.publishedAt,
      caption: input.caption,
      cell_id: input.cellId,
      member_id: input.memberId,
      value: input.value
    }) }, 201);
  }

  if (request.method === "DELETE") {
    const id = new URL(request.url).searchParams.get("id") ?? "";
    if (!/^manual-[0-9a-f-]{36}$/i.test(id)) return jsonResponse({ error: "Invalid post id" }, 400);
    const result = await env.DB.prepare("DELETE FROM manual_posts WHERE id = ?1").bind(id).run();
    return result.meta.changes ? jsonResponse({ deleted: id }) : jsonResponse({ error: "Not found" }, 404);
  }

  return jsonResponse({ error: "Method not allowed" }, 405, { allow: "GET, POST, DELETE, OPTIONS" });
};

async function readJson(request: Request) {
  if (!(request.headers.get("content-type") ?? "").toLowerCase().includes("application/json")) return null;
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) return null;
  const body = await request.text();
  if (new TextEncoder().encode(body).byteLength > MAX_BODY_BYTES) return null;
  try { return JSON.parse(body) as unknown; } catch { return null; }
}

function rowToPost(row: ManualPostRow) {
  return {
    id: row.id,
    url: row.url,
    publishedAt: row.published_at,
    caption: row.caption,
    records: [{ cellId: row.cell_id, memberId: row.member_id, value: row.value }],
    source: "manual" as const
  };
}

function jsonResponse(body: unknown, status = 200, extraHeaders: HeadersInit = {}) {
  return new Response(JSON.stringify(body), { status, headers: { ...jsonHeaders, ...extraHeaders } });
}

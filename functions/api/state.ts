import {
  applyStateAction,
  createEmptyState,
  parseAction,
  sanitizeState,
  type BingoAction,
  type BingoStateData
} from "../../shared/domain";

type Env = {
  DB: D1Database;
};

type StoredState = {
  placements: BingoStateData["placements"];
  values: BingoStateData["values"];
  version: number;
  updatedAt: string;
};

const STATE_ID = "default";
const MAX_BODY_BYTES = 4096;

const jsonHeaders = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff"
};

export const onRequest: PagesFunction<Env> = async (context) => {
  const { request, env } = context;

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: jsonHeaders });
  }

  if (request.method === "GET") {
    return jsonResponse(await getStoredState(env.DB));
  }

  if (request.method === "PATCH") {
    const action = await readAction(request);

    if (!action) {
      return jsonResponse({ error: "Invalid action" }, 400);
    }

    const storedState = await getStoredState(env.DB);
    const nextStateData = applyStateAction(
      { placements: storedState.placements, values: storedState.values },
      action
    );
    const nextState = await saveStateData(env.DB, nextStateData);

    return jsonResponse(nextState);
  }

  if (request.method === "PUT") {
    const state = await readState(request);
    if (!state) return jsonResponse({ error: "Invalid state" }, 400);
    return jsonResponse(await saveStateData(env.DB, state));
  }

  return jsonResponse({ error: "Method not allowed" }, 405, {
    allow: "GET, PATCH, PUT, OPTIONS"
  });
};

async function readState(request: Request): Promise<BingoStateData | null> {
  const value = await readJson(request);
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (!record.placements || !record.values) return null;
  return sanitizeState(value);
}

async function readAction(request: Request): Promise<BingoAction | null> {
  const value = await readJson(request);
  return value ? parseAction(value) : null;
}

async function readJson(request: Request): Promise<unknown | null> {
  const contentType = request.headers.get("content-type") ?? "";

  if (!contentType.toLowerCase().includes("application/json")) {
    return null;
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");

  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return null;
  }

  const bodyText = await request.text();

  if (new TextEncoder().encode(bodyText).byteLength > MAX_BODY_BYTES) {
    return null;
  }

  try {
    return JSON.parse(bodyText) as unknown;
  } catch {
    return null;
  }
}

async function getStoredState(db: D1Database): Promise<StoredState> {
  const row = await db
    .prepare("SELECT data, version, updated_at FROM bingo_state WHERE id = ?1")
    .bind(STATE_ID)
    .first<{ data: string; version: number; updated_at: string }>();

  if (!row) {
    const state = createEmptyState();
    await db
      .prepare("INSERT INTO bingo_state (id, data, version, updated_at) VALUES (?1, ?2, 1, datetime('now'))")
      .bind(STATE_ID, JSON.stringify(state))
      .run();

    return getStoredState(db);
  }

  const state = sanitizeState(JSON.parse(row.data));

  return {
    placements: state.placements,
    values: state.values,
    version: row.version,
    updatedAt: row.updated_at
  };
}

async function saveStateData(db: D1Database, state: BingoStateData): Promise<StoredState> {
  await db
    .prepare(
      `INSERT INTO bingo_state (id, data, version, updated_at)
       VALUES (?2, ?1, 1, datetime('now'))
       ON CONFLICT(id) DO UPDATE SET
         data = excluded.data,
         version = bingo_state.version + 1,
         updated_at = datetime('now')`
    )
    .bind(JSON.stringify(state), STATE_ID)
    .run();

  return getStoredState(db);
}

function jsonResponse(body: unknown, status = 200, extraHeaders: HeadersInit = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...jsonHeaders,
      ...extraHeaders
    }
  });
}

// Only fixed reads and a bounded search are available to public visitors.
async function showcase(query?: string) {
  const key = process.env.VECTORX_SHOWCASE_KEY;
  const origin = process.env.NEXT_PUBLIC_API_URL;
  if (!key || !origin)
    return Response.json(
      { error: "Showcase is not configured." },
      { status: 503 },
    );
  try {
    const r = await fetch(
      origin +
        "/api/v1/" +
        (query ? "search" : "collections/1/vectors?limit=12"),
      {
        method: query ? "POST" : "GET",
        headers: { "X-API-Key": key, "Content-Type": "application/json" },
        body: query
          ? JSON.stringify({
              collection_id: 1,
              query,
              k: 3,
              algorithm: "hybrid",
            })
          : undefined,
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(60000),
      },
    );
    if (!r.ok)
      return Response.json(
        {
          error:
            r.status === 429
              ? "Busy. Please try again in a minute."
              : "Could not load field notes.",
        },
        { status: r.status === 429 ? 429 : 502 },
      );
    return Response.json(await r.json());
  } catch {
    return Response.json(
      { error: "Could not reach the sample database." },
      { status: 503 },
    );
  }
}
export async function GET() {
  return showcase();
}
export async function POST(req: Request) {
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    Number(req.headers.get("content-length")) > 2048
  )
    return new Response(null, { status: 400 });
  const body = await req.json().catch(() => null);
  const query = typeof body?.query === "string" ? body.query.trim() : "";
  if (!query || query.length > 200 || Object.keys(body).length !== 1)
    return Response.json(
      { error: "Enter a search of 1–200 characters." },
      { status: 400 },
    );
  return showcase(query);
}

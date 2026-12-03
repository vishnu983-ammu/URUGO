export const PAGE_SIZE = 18;

export function slicePage<T>(items: T[], request: Request, size = PAGE_SIZE) {
  const params = new URL(request.url).searchParams;
  const page = Math.max(1, Math.round(Number(params.get("page") || "1")) || 1);
  const limit = Math.min(20, Math.max(1, Math.round(Number(params.get("limit") || String(size))) || size));
  const start = (page - 1) * limit;
  return {
    items: items.slice(start, start + limit),
    total: items.length,
    page,
    limit,
    hasMore: start + limit < items.length,
  };
}

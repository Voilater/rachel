export function getAuthBaseUrl(request: Request) {
  if (process.env.NODE_ENV !== "production") {
    return new URL(request.url).origin;
  }

  const configured =
    process.env.APP_BASE_URL?.replace(/\/$/, "") ||
    process.env.AUTH_URL?.replace(/\/api\/auth\/?$/, "") ||
    "";

  return configured.startsWith("http")
    ? configured
    : new URL(request.url).origin;
}

const SUPABASE = "https://e2e-test.supabase.co";

export const fakeUser = {
  id: "00000000-0000-0000-0000-000000000001",
  aud: "authenticated",
  role: "authenticated",
  email: "demo@example.com",
  app_metadata: {},
  user_metadata: {},
  created_at: "2024-01-01T00:00:00Z",
};

const fakeSession = () => ({
  access_token: "fake-access-token",
  refresh_token: "fake-refresh-token",
  token_type: "bearer",
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: fakeUser,
});

export const watchlistFixture = [
  {
    id: 1,
    symbol: "AAPL",
    asset_type: "stock",
    quantity: 10,
    buy_price: 150,
    notes_content: "Long-term hold",
  },
  {
    id: 2,
    symbol: "BTC",
    asset_type: "crypto",
    quantity: 0.5,
    buy_price: 30000,
    notes_content: "",
  },
];

const json = (route, body, status = 200) =>
  route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(body),
  });

// Mocks the password-login endpoint; supabase-js stores the returned session itself.
export async function mockSupabaseAuth(page, { fail = false } = {}) {
  await page.route(`${SUPABASE}/auth/v1/**`, (route) => {
    const url = route.request().url();
    if (url.includes("grant_type=password")) {
      return fail
        ? json(
            route,
            {
              error: "invalid_grant",
              error_description: "Invalid login credentials",
            },
            400,
          )
        : json(route, fakeSession());
    }
    if (url.includes("/logout")) return route.fulfill({ status: 204 });
    if (url.endsWith("/user")) return json(route, fakeUser);
    return json(route, {});
  });
}

export async function mockApi(page, { watchlist = watchlistFixture } = {}) {
  await page.route("http://localhost:4000/api/**", (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname.replace("/api/", "");

    if (path === "watchlist" && req.method() === "GET")
      return json(route, watchlist);
    if (path.startsWith("market/price/")) return json(route, { price: 123.45 });
    if (path.startsWith("market/news/")) return json(route, []);
    if (path.startsWith("market/stocks/history/")) {
      const t = Date.now();
      return json(
        route,
        Array.from({ length: 30 }, (_, i) => ({
          t: t - (30 - i) * 86400000,
          o: 100 + i,
          h: 105 + i,
          l: 95 + i,
          c: 102 + i,
        })),
      );
    }
    if (path === "ai/analyze")
      return json(route, {
        analysis: "- Concentration risk\n- Volatility\n- Liquidity",
      });
    return json(route, {}); // PUT/POST/DELETE succeed with empty body
  });
}

export async function login(page) {
  await page.goto("/auth");
  await page.getByPlaceholder("Email").fill(fakeUser.email);
  await page.getByPlaceholder("Password").fill("password123");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
}

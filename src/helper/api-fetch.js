const API_URL = import.meta.env.VITE_API_URL;
import { getToken } from "./supabase";

export const apiFetch = async (
  path,
  errorMessage = "Request Failed",
  options = {},
  showServerError = false,
) => {
  const res = await fetch(`${API_URL}/${path}`, {
    ...options,
    headers: {
      ...options.headers,
      Authorization: `Bearer ${await getToken()}`,
    },
  });
  if (!res.ok) {
    if (
      showServerError &&
      [400, 409, 429, 502].includes(res.status) &&
      res.headers.get("content-type")?.includes("application/json")
    ) {
      let body;
      try {
        body = await res.json();
      } catch (error) {
        console.warn("Could not read the API error response:", error);
      }

      if (typeof body?.error === "string" && body.error.trim()) {
        throw new Error(body.error);
      }
    }

    throw new Error(errorMessage);
  }
  return res.json();
};

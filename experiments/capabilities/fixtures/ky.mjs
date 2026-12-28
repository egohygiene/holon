import ky from "ky";

export async function smoke() {
  const response = await ky("https://example.invalid/sample", {
    retry: 0,
    fetch: async (request) => Response.json({ method: request.method }),
  }).json();
  return response.method === "GET";
}

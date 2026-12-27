/** Node-only input validation. Throws on rejection, returns no values. */
export function check(
  profile: "client" | "service" | "test",
  inputs?: Record<string, string | undefined>,
): void;

export function viteEnvironment(): {
  envDir: false;
  envPrefix: string[];
  define: { "import.meta.env.VITE_SITE_STAGE": string };
};

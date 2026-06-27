process.env.GITHUB_PAGES = "true";

const { build } = await import("vite");

await build();

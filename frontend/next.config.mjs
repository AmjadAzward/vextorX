export default {
  env: {
    NEXT_PUBLIC_BROWSER_SEARCH:
      process.env.VERCEL === "1" && !process.env.NEXT_PUBLIC_API_URL
        ? "1"
        : "0",
  },
};

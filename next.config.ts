import path from "path";
import type { NextConfig } from "next";

// Only the small licensed display pixels are in the built website. Keep the
// editable illustration outside source control; never use a secret/remote URL.
function loadingCatImage(raw = "") {
  if (!raw) return "";
  const encoded = raw.trim();
  if (encoded.length > 24576 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
    throw new Error("FOCUSFLOW_LOADING_CAT_WEBP_BASE64 must be a small base64-encoded WebP");
  }
  const bytes = Buffer.from(encoded, "base64");
  if (bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WEBP") {
    throw new Error("FOCUSFLOW_LOADING_CAT_WEBP_BASE64 must contain a WebP display image");
  }
  return "data:image/webp;base64," + encoded;
}

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_FOCUSFLOW_LOADING_CAT: loadingCatImage(process.env.FOCUSFLOW_LOADING_CAT_WEBP_BASE64),
  },
  // Electron opens the mini timer at /?alarm=1. Resolve it before serving
  // a page so both entry points can prerender their own first paint.
  async rewrites() {
    return {
      beforeFiles: [{
        source: "/",
        has: [{ type: "query", key: "alarm", value: "1" }],
        destination: "/timer-alarm",
      }],
      afterFiles: [],
      fallback: [],
    };
  },
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;

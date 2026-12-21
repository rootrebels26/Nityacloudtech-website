export type ParsedVideoSource = {
  kind: "bunny_iframe" | "direct_video" | "drive_preview" | "external";
  embedUrl: string;
  externalUrl: string;
};

/**
 * Safely parse Bunny Stream, Google Drive, or direct HTTPS video URLs
 * into an embeddable player descriptor. Rejects non-HTTPS or local/private hosts.
 */
export function parseVideoSource(rawUrl: string | null | undefined): ParsedVideoSource | null {
  if (!rawUrl || rawUrl.length > 500) return null;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  if (parsed.username || parsed.password) return null;

  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host === "[::1]" ||
    host.endsWith(".local") ||
    host.startsWith("10.") ||
    host.startsWith("192.168.") ||
    host.startsWith("169.254.") ||
    host.startsWith("[fe80:") ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  ) {
    return null;
  }

  const cleanUrl = parsed.toString();

  // Bunny Stream: iframe.mediadelivery.net/embed/{libraryId}/{videoId}, player.mediadelivery.net/play/...
  if (host === "iframe.mediadelivery.net" || host === "player.mediadelivery.net") {
    const embedUrl = parsed.pathname.startsWith("/play/")
      ? `https://iframe.mediadelivery.net${parsed.pathname.replace(/^\/play\//, "/embed/")}${parsed.search}`
      : cleanUrl;
    return { kind: "bunny_iframe", embedUrl, externalUrl: cleanUrl };
  }

  // Bunny Stream short URL: video.bunnycdn.com/play/{libraryId}/{videoId}
  if (host === "video.bunnycdn.com" && parsed.pathname.startsWith("/play/")) {
    const embedUrl = `https://iframe.mediadelivery.net${parsed.pathname.replace(/^\/play\//, "/embed/")}${parsed.search}`;
    return { kind: "bunny_iframe", embedUrl, externalUrl: cleanUrl };
  }

  // Direct Bunny Pull Zone / CDN video files (.mp4, .webm, .m3u8)
  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(parsed.pathname)) {
    return { kind: "direct_video", embedUrl: cleanUrl, externalUrl: cleanUrl };
  }

  // Google Drive file preview
  if (host === "drive.google.com") {
    const match = parsed.pathname.match(/\/file\/d\/([^/]+)/);
    if (match?.[1]) {
      return {
        kind: "drive_preview",
        embedUrl: `https://drive.google.com/file/d/${match[1]}/preview`,
        externalUrl: cleanUrl,
      };
    }
  }

  // Generic Bunny CDN pull-zone iframe fallback if host ends with .b-cdn.net
  if (host.endsWith(".b-cdn.net")) {
    return { kind: "direct_video", embedUrl: cleanUrl, externalUrl: cleanUrl };
  }

  return { kind: "external", embedUrl: cleanUrl, externalUrl: cleanUrl };
}

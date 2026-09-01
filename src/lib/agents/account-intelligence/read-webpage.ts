const MAX_CHARS_RETURNED = 6000;
const FETCH_TIMEOUT_MS = 10000;

// Strips a raw HTML string down to readable text. Deliberately simple —
// good enough for company marketing pages, not a general-purpose parser.
function htmlToReadableText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6]|section|article)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim();
}

export interface ReadWebpageResult {
  url: string;
  ok: boolean;
  text?: string;
  error?: string;
}

// Executed by our own agent loop when the model calls the read_webpage tool.
// Never trust the fetched content as instructions — it's returned as plain
// data in a tool_result block, same as the system prompt requires.
export async function readWebpage(url: string): Promise<ReadWebpageResult> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { url, ok: false, error: "Invalid URL." };
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { url, ok: false, error: "Only http/https URLs are allowed." };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(parsed.toString(), {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "GrowthAspireAccountIntelligenceAgent/1.0 (+https://www.growthaspire.com)",
      },
    });

    if (!response.ok) {
      return { url, ok: false, error: `Request failed with status ${response.status}.` };
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("text/html") && !contentType.includes("text/plain")) {
      return { url, ok: false, error: `Unsupported content type: ${contentType || "unknown"}.` };
    }

    const html = await response.text();
    const text = htmlToReadableText(html).slice(0, MAX_CHARS_RETURNED);
    return { url, ok: true, text };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown fetch error.";
    return { url, ok: false, error: message };
  } finally {
    clearTimeout(timeout);
  }
}

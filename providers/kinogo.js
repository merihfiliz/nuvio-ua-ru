const KINOGO_BASE = "https://" + ["kinogo", "media"].join(".");
const TMDB_KEY = "500330721680edb6d5f7f12ba7cd9023";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

async function resolveTitle(rawId, mediaType) {
  let id = typeof rawId === "object" && rawId?.id ? String(rawId.id) : String(rawId || "");
  if (id.includes(":")) id = id.split(":")[0];
  const isMovie = mediaType === "movie";

  if (id.startsWith("tt")) {
    const cRes = await fetch(`https://${["v3-cinemeta", "strem", "io"].join(".")}/meta/${isMovie ? "movie" : "series"}/${id}.json`);
    if (cRes.ok) {
      const cData = await cRes.json();
      if (cData?.meta?.name) return cData.meta.name;
    }
  } else {
    const numId = id.replace(/^tmdb:/, "");
    const tRes = await fetch(`https://${["api", "themoviedb", "org"].join(".")}/3/${isMovie ? "movie" : "tv"}/${numId}?api_key=${TMDB_KEY}`);
    if (tRes.ok) {
      const tData = await tRes.json();
      return tData.original_title || tData.original_name || tData.title || tData.name || "";
    }
  }
  return "";
}

async function getStreams(tmdbId, mediaType, season, episode) {
  try {
    const title = await resolveTitle(tmdbId, mediaType);
    if (!title) return [];

    const searchRes = await fetch(`${KINOGO_BASE}/index.php?do=search`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": UA, "Referer": KINOGO_BASE + "/" },
      body: `do=search&subaction=search&story=${encodeURIComponent(title)}`
    });
    const searchHtml = await searchRes.text();
    const pageUrl = searchHtml.match(/href=["'](https?:\/\/[^"']+\/\d+-[^"']+\.html)["']/i)?.[1];
    if (!pageUrl) return [];

    const pageRes = await fetch(pageUrl, { headers: { "User-Agent": UA, "Referer": KINOGO_BASE + "/" } });
    const pageHtml = await pageRes.text();
    const streams = [];

    for (const m of pageHtml.matchAll(/<iframe[^>]+(?:data-src|src)=["']([^"']+)["']/gi)) {
      let iframeUrl = m[1].startsWith("//") ? "https:" + m[1] : m[1];
      if (!/alloha|collaps|lumex|vibix|kodik|video|player|embed|datavex|stravers|obrut/i.test(iframeUrl)) continue;
      if (mediaType !== "movie" && season && episode) {
        iframeUrl += (iframeUrl.includes("?") ? "&" : "?") + `season=${season}&episode=${episode}`;
      }

      const pRes = await fetch(iframeUrl, { headers: { "User-Agent": UA, "Referer": pageUrl } });
      const pHtml = await pRes.text();
      const m3u8 = pHtml.match(/file\s*:\s*["'](https?:\/\/[^"']+\.m3u8[^"']*)["']/i)?.[1]
        || pHtml.match(/["'](https?:\/\/[^"']+\.m3u8[^"']*)["']/i)?.[1];

      if (m3u8) {
        const hdrs = { "Referer": new URL(iframeUrl).origin + "/", "User-Agent": UA };
        streams.push({
          name: "🇷🇺 KinoGo",
          title: `${title} • Русский (1080p)`,
          url: m3u8,
          quality: "1080p",
          type: "hls",
          format: "hls",
          isHls: true,
          headers: hdrs,
          behaviorHints: { notWebReady: true, proxyHeaders: { request: hdrs } }
        });
      }
    }
    return streams;
  } catch {
    return [];
  }
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { getStreams };
}

const REZKA_BASE = "https://" + ["hdrezka", "ag"].join(".");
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

    const searchUrl = `${REZKA_BASE}/search/?do=search&subaction=search&q=${encodeURIComponent(title)}`;
    const searchRes = await fetch(searchUrl, { headers: { "User-Agent": UA, "Referer": REZKA_BASE + "/" } });
    const searchHtml = await searchRes.text();

    const itemMatch = searchHtml.match(/<div[^>]+class=["'][^"']*b-content__inline_item[^"']*["'][^>]*data-id=["'](\d+)["'][\s\S]{0,400}?href=["'](https?:\/\/[^"']+\.html)["']/i);
    if (!itemMatch) return [];

    const postId = itemMatch[1];
    const pageUrl = itemMatch[2];
    const pageRes = await fetch(pageUrl, { headers: { "User-Agent": UA, "Referer": searchUrl } });
    const pageHtml = await pageRes.text();

    const trId = pageHtml.match(/initCDN(?:Movies|Series)Events\(\s*\d+\s*,\s*(\d+)/)?.[1] || "238";
    const body = mediaType === "movie"
      ? `id=${postId}&translator_id=${trId}&action=get_movie`
      : `id=${postId}&translator_id=${trId}&season=${season}&episode=${episode}&action=get_stream`;

    const cdnRes = await fetch(`${REZKA_BASE}/ajax/get_cdn_series/?t=${Date.now()}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
        "X-Requested-With": "XMLHttpRequest",
        "User-Agent": UA,
        "Referer": pageUrl
      },
      body
    });

    const cdnData = await cdnRes.json();
    const rawUrl = String(cdnData?.url || "");
    const m3u8Match = rawUrl.match(/\[1080p[^\]]*\](https?:\/\/[^,\s]+\.m3u8)/i)
      || rawUrl.match(/\[720p[^\]]*\](https?:\/\/[^,\s]+\.m3u8)/i)
      || rawUrl.match(/(https?:\/\/[^,\s]+\.m3u8)/i);

    if (!m3u8Match?.[1]) return [];

    const hdrs = { "Referer": REZKA_BASE + "/", "User-Agent": UA };
    return [{
      name: "🇷🇺 HDRezka",
      title: `${title} • Русский (1080p)`,
      url: m3u8Match[1],
      quality: "1080p",
      type: "hls",
      format: "hls",
      isHls: true,
      headers: hdrs,
      behaviorHints: { notWebReady: true, proxyHeaders: { request: hdrs } }
    }];
  } catch {
    return [];
  }
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { getStreams };
}

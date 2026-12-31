const REZKA_BASE = "https://" + ["hdrezka", "ag"].join(".");
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

async function getStreams(tmdbId, mediaType, season, episode) {
  try {
    const metaRes = await fetch(`https://${["v3-cinemeta", "strem", "io"].join(".")}/meta/${mediaType === "movie" ? "movie" : "series"}/${tmdbId}.json`);
    const metaJson = await metaRes.json();
    const title = metaJson?.meta?.name;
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

    return [{
      name: "🇷🇺 HDRezka",
      title: `${title} • Русский`,
      url: m3u8Match[1],
      quality: "1080p",
      headers: { "Referer": REZKA_BASE + "/", "User-Agent": UA }
    }];
  } catch {
    return [];
  }
}

module.exports = { getStreams };

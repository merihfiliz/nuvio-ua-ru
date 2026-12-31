const KINOGO_BASE = "https://" + ["kinogo", "media"].join(".");
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

async function getStreams(tmdbId, mediaType, season, episode) {
  try {
    const metaRes = await fetch(`https://${["v3-cinemeta", "strem", "io"].join(".")}/meta/${mediaType === "movie" ? "movie" : "series"}/${tmdbId}.json`);
    const metaJson = await metaRes.json();
    const title = metaJson?.meta?.name;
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
        streams.push({
          name: "🇷🇺 KinoGo",
          title: `${title} • Русский`,
          url: m3u8,
          quality: "1080p",
          headers: { "Referer": new URL(iframeUrl).origin + "/", "User-Agent": UA }
        });
      }
    }
    return streams;
  } catch {
    return [];
  }
}

module.exports = { getStreams };

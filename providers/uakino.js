var UAKINO_BASE = "https://" + ["uakino", "me"].join(".");
var TMDB_KEY = "500330721680edb6d5f7f12ba7cd9023";
var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

function resolveTitle(rawId, mediaType) {
  var id = typeof rawId === "object" && rawId && rawId.id ? String(rawId.id) : String(rawId || "");
  if (id.indexOf(":") !== -1) id = id.split(":")[0];
  var isMovie = mediaType === "movie";

  if (id.indexOf("tt") === 0) {
    return fetch("https://" + ["v3-cinemeta", "strem", "io"].join(".") + "/meta/" + (isMovie ? "movie" : "series") + "/" + id + ".json")
      .then(function(r) { return r.json(); })
      .then(function(d) { return (d && d.meta && d.meta.name) || ""; })
      .catch(function() { return ""; });
  }
  var numId = id.replace(/^tmdb:/, "");
  return fetch("https://" + ["api", "themoviedb", "org"].join(".") + "/3/" + (isMovie ? "movie" : "tv") + "/" + numId + "?api_key=" + TMDB_KEY)
    .then(function(r) { return r.json(); })
    .then(function(d) { return (d && (d.original_title || d.original_name || d.title || d.name)) || ""; })
    .catch(function() { return ""; });
}

function getStreams(tmdbId, mediaType, season, episode) {
  return resolveTitle(tmdbId, mediaType).then(function(title) {
    if (!title) return [];
    return fetch(UAKINO_BASE + "/index.php?do=search", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": UA, "Referer": UAKINO_BASE + "/" },
      body: "do=search&subaction=search&story=" + encodeURIComponent(title)
    })
    .then(function(r) { return r.text(); })
    .then(function(html) {
      var m = html.match(/<a[^>]+class=["'][^"']*movie-title[^"']*["'][^>]+href=["'](https?:\/\/[^"']+\.html)["']/i)
        || html.match(/href=["'](https?:\/\/[^"']+\/(?:filmy|seriesss|cartoon)\/[^"']+\.html)["']/i);
      if (!m || !m[1]) return [];
      var pageUrl = m[1];

      return fetch(pageUrl, { headers: { "User-Agent": UA, "Referer": UAKINO_BASE + "/" } })
        .then(function(pr) { return pr.text(); })
        .then(function(pHtml) {
          var reg = /<(?:iframe|li|div)[^>]+(?:src|data-link|data-src)=["']([^"']+(?:ashdi|tortuga)[^"']+)["']/gi;
          var match;
          var iframes = [];
          while ((match = reg.exec(pHtml)) !== null) {
            var u = match[1].indexOf("//") === 0 ? "https:" + match[1] : match[1];
            if (mediaType !== "movie" && season && episode) {
              u += (u.indexOf("?") !== -1 ? "&" : "?") + "season=" + season + "&episode=" + episode;
            }
            iframes.push(u);
          }
          if (iframes.length === 0) return [];

          return Promise.all(iframes.slice(0, 2).map(function(iframeUrl) {
            return fetch(iframeUrl, { headers: { "User-Agent": UA, "Referer": pageUrl } })
              .then(function(er) { return er.text(); })
              .then(function(eHtml) {
                var m3 = eHtml.match(/file\s*:\s*["'](https?:\/\/[^"']+\.m3u8[^"']*)["']/i);
                if (!m3 || !m3[1]) return null;
                var hdrs = { "Referer": iframeUrl.split("/").slice(0, 3).join("/") + "/", "User-Agent": UA };
                return {
                  name: "🇺🇦 UAKino",
                  title: title + " • Українська (1080p)",
                  url: m3[1],
                  quality: "1080p",
                  type: "hls",
                  format: "hls",
                  isHls: true,
                  headers: hdrs,
                  behaviorHints: { notWebReady: true, proxyHeaders: { request: hdrs } }
                };
              })
              .catch(function() { return null; });
          })).then(function(res) {
            return res.filter(Boolean);
          });
        });
    });
  }).catch(function() {
    return [];
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { getStreams: getStreams };
}

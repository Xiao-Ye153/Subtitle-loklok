// Taruh di folder api/  ->  buka https://NAMA.vercel.app/api/tes?q=love
const BASE = "https://ga-mobile-api.loklok.tv/cms/app";

const HEADERS = {
  lang: "en",
  versioncode: "33",
  clienttype: "android_tem3",
  deviceid: require("crypto").randomBytes(8).toString("hex"),
  "Content-Type": "application/json",
};

async function panggil(path, opsi = {}) {
  const r = await fetch(BASE + path, {
    ...opsi,
    headers: HEADERS,
    signal: AbortSignal.timeout(8000),
  });
  const teks = await r.text();
  try {
    return { status: r.status, json: JSON.parse(teks) };
  } catch {
    throw new Error(`HTTP ${r.status}, bukan JSON: ${teks.slice(0, 300)}`);
  }
}

module.exports = async (req, res) => {
  const hasil = { langkah: "search" };
  try {
    const cari = await panggil("/search/v2/searchWithKeyWord", {
      method: "POST",
      body: JSON.stringify({
        searchKeyWord: req.query.q || "love",
        size: 5,
        sort: "",
        searchType: "",
      }),
    });
    const daftar = cari.json.data?.searchResults;
    if (!daftar?.length) {
      return res.status(200).json({ ...hasil, gagal: true, balasan: cari });
    }
    const film = daftar[0];
    hasil.judul = film.name;

    hasil.langkah = "detail";
    const detail = await panggil(
      `/movieDrama/get?id=${film.id}&category=${film.domainType}`
    );
    const episode = detail.json.data?.episodeVo?.[0];
    if (!episode) {
      return res.status(200).json({ ...hasil, gagal: true, balasan: detail });
    }

    hasil.langkah = "selesai";
    hasil.subtitle = episode.subtitlingList;
    return res.status(200).json(hasil);
  } catch (e) {
    return res.status(200).json({
      ...hasil,
      gagal: true,
      error: e.message,
      sebab: e.cause?.code,
    });
  }
};

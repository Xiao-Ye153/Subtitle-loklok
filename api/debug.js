// Taruh di api/debug.js  ->  buka /api/debug
// Opsional: /api/debug?url=https://h5.loklok.com/halaman
const UA = "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36";

async function ambil(url) {
  const r = await fetch(url, {
    headers: { "User-Agent": UA },
    signal: AbortSignal.timeout(6000),
  });
  return { status: r.status, akhir: r.url, teks: await r.text() };
}

const unik = (arr, maks) => [...new Set(arr)].slice(0, maks);
const cocok = (teks, re) => [...teks.matchAll(re)].map((m) => m[0]);

module.exports = async (req, res) => {
  try {
    const target = new URL(req.query.url || "https://h5.loklok.com/");
    // hanya boleh domain loklok
    if (!/(^|\.)loklok\.(com|tv)$/.test(target.hostname)) {
      return res.status(400).json({ error: "hanya domain loklok" });
    }
    const hal = await ambil(target.href);
    const skrip = unik(
      [...hal.teks.matchAll(/(?:src|href)=["']?([^"'\s>]+\.js[^"'\s>]*)/g)].map(
        (m) => new URL(m[1], hal.akhir).href
      ),
      15
    );
    const isi = await Promise.all(
      skrip.map((u) => ambil(u).then((x) => x.teks).catch(() => ""))
    );
    const semua = [hal.teks, ...isi].join("\n");

    res.status(200).json({
      status: hal.status,
      urlAkhir: hal.akhir,
      panjangHtml: hal.teks.length,
      cuplikan: hal.teks.slice(0, 300),
      jumlahSkrip: skrip.length,
      domain: unik(
        cocok(semua, /https?:\/\/[a-z0-9.-]*(?:api|lok|cms)[a-z0-9.-]*\.[a-z]{2,}[^"'`\s\\)<]{0,40}/gi),
        25
      ),
      endpoint: unik(
        cocok(semua, /\/(?:cms|api)\/[a-zA-Z0-9_\/.-]{3,70}/g),
        50
      ),
      petunjuk: unik(
        cocok(semua, /.{0,60}(?:subtitlingList|subtitlingUrl|versioncode|clienttype|signature|aesKey).{0,60}/gi),
        15
      ),
    });
  } catch (e) {
    res.status(200).json({ error: e.message, sebab: e.cause?.code });
  }
};

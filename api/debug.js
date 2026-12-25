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

    // potongan kode di sekitar kata kunci enkripsi
    const kunci = /RSAencrypt\(|AESencrypt|AESdecrypt|setPublicKey|MIGfMA0|MIIBIj|publicKey|createCipheriv|AES\.(?:en|de)crypt|mode\.(?:ECB|CBC)|randomKey\$1=/g;
    const rentang = [];
    for (const m of semua.matchAll(kunci)) {
      const a = Math.max(0, m.index - 250);
      const b = m.index + 350;
      const akhir = rentang[rentang.length - 1];
      if (akhir && a <= akhir[1]) akhir[1] = Math.max(akhir[1], b);
      else rentang.push([a, b]);
    }
    let total = 0;
    const potongan = [];
    for (const [a, b] of rentang) {
      if (total > 7000) break;
      potongan.push(semua.slice(a, b));
      total += b - a;
    }
    res.status(200).json({ jumlah: rentang.length, potongan });
  } catch (e) {
    res.status(200).json({ error: e.message, sebab: e.cause?.code });
  }
};

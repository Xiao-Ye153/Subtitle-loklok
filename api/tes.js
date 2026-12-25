// Buka /api/tes?q=love  -> cari nomor versi yang masih diterima
const BASE = "https://ga-mobile-api.loklok.tv/cms/app";
const VERSI = [40, 50, 60, 70, 80, 90, 100, 150, 200, 300];
const CLIENT = ["android_tem3", "android_jike_default", "ios_jike_default"];
const deviceid = require("crypto").randomBytes(8).toString("hex");

async function coba(versi, client, q) {
  try {
    const r = await fetch(BASE + "/search/v2/searchWithKeyWord", {
      method: "POST",
      headers: {
        lang: "en",
        versioncode: String(versi),
        clienttype: client,
        deviceid,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ searchKeyWord: q, size: 3, sort: "", searchType: "" }),
      signal: AbortSignal.timeout(8000),
    });
    const j = await r.json();
    return { versi, client, code: j.code, msg: j.msg, data: j.data };
  } catch (e) {
    return { versi, client, code: "ERROR", msg: e.message };
  }
}

module.exports = async (req, res) => {
  const q = req.query.q || "love";
  const semua = await Promise.all(
    CLIENT.flatMap((c) => VERSI.map((v) => coba(v, c, q)))
  );
  const lolos = semua.find((x) => x.code === "00000");
  // ringkasan: satu contoh untuk tiap jenis balasan
  const balasan = {};
  for (const x of semua) {
    const kunci = `${x.code}: ${x.msg}`;
    (balasan[kunci] ||= []).push(`${x.client}/${x.versi}`);
  }
  res.status(200).json({
    lolos: lolos ? { versi: lolos.versi, client: lolos.client, data: lolos.data } : null,
    balasan,
  });
};

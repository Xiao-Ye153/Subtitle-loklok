// Taruh di api/cari.js  ->  buka /api/cari?q=love
const crypto = require("crypto");

const API = "https://h5-api.hehekang.com";
const PUBLIC_KEY =
  "MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQC7GW1zgx9/ssgCjoZhuCvISy5Ns9T2UgAzjJqS2uTGuCVtZsN3TE5wd4OIeiVG2TVDH2Gxlzrxd5jg7P6IiUKqsliSdZxx/ceqLDawKgvO8mJ+hJJsuIxSL7Bi6T0p+xH6ibw4orGfCFUJhGryE9hqp9qTRiHOMvgC2si1VqrgaQIDAQAB";

const HURUF = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const acak = () =>
  Array.from({ length: 16 }, () => HURUF[crypto.randomInt(62)]).join("");

function aes(mode, data, key) {
  const c =
    mode === "enkripsi"
      ? crypto.createCipheriv("aes-128-ecb", key, null)
      : crypto.createDecipheriv("aes-128-ecb", key, null);
  return mode === "enkripsi"
    ? Buffer.concat([c.update(data, "utf8"), c.final()]).toString("base64")
    : Buffer.concat([c.update(data, "base64"), c.final()]).toString("utf8");
}

const rsa = (teks) =>
  crypto
    .publicEncrypt(
      {
        key: `-----BEGIN PUBLIC KEY-----\n${PUBLIC_KEY}\n-----END PUBLIC KEY-----`,
        padding: crypto.constants.RSA_PKCS1_PADDING,
      },
      Buffer.from(teks)
    )
    .toString("base64");

// sign: nilai parameter diurutkan menurut nama -> base64 -> AES -> md5
function sign(params, key, waktu) {
  const gabung = Object.keys(params).sort().map((k) => String(params[k])).join("");
  const teks = `${waktu}${Buffer.from(gabung).toString("base64")}`
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
  return crypto.createHash("md5").update(aes("enkripsi", teks, key)).digest("hex");
}

// ambil clientType/versionCode bawaan dari data Nuxt di halaman web
async function konfigWeb() {
  try {
    const html = await (
      await fetch("https://h5.loklok.com/", { signal: AbortSignal.timeout(6000) })
    ).text();
    const blok = html.match(/<script[^>]*__NUXT_DATA__[^>]*>([\s\S]*?)<\/script>/);
    const arr = JSON.parse(blok[1]);
    const obj = arr.find(
      (x) => x && typeof x === "object" && "versionCode" in x && "clientType" in x
    );
    return Object.fromEntries(Object.entries(obj).map(([k, i]) => [k, arr[i]]));
  } catch (e) {
    return { gagalBaca: e.message };
  }
}

async function panggil(konfig, metode, path, params) {
  const key = acak();
  const waktu = Date.now().toString();
  const get = metode === "GET";
  const url = API + path + (get ? "?" + new URLSearchParams(params) : "");
  const r = await fetch(url, {
    method: metode,
    headers: {
      "Content-Type": "application/json",
      Origin: "https://h5.loklok.com",
      Referer: "https://h5.loklok.com/",
      currentTime: waktu,
      sign: sign(params, key, waktu),
      aesKey: rsa(key),
      lang: "en",
      clientType: String(konfig.clientType || "H5"),
      versionCode: String(konfig.versionCode || "32"),
      deviceid: String(konfig.deviceid || crypto.randomUUID()),
    },
    body: get ? undefined : JSON.stringify(params),
    signal: AbortSignal.timeout(8000),
  });
  const teks = await r.text();
  let j;
  try {
    j = JSON.parse(teks);
  } catch {
    throw new Error(`${path} HTTP ${r.status}: ${teks.slice(0, 200)}`);
  }
  if (typeof j.data === "string") {
    try {
      j.data = JSON.parse(aes("dekripsi", j.data, key));
    } catch {}
  }
  if (j.code !== "00000") throw new Error(`${path}: ${j.code} ${j.msg}`);
  return j.data;
}

module.exports = async (req, res) => {
  try {
    const konfig = await konfigWeb();
    let { q = "love", id, category } = req.query;
    let hasilCari;

    if (!id) {
      const data = await panggil(konfig, "POST", "/cms/v2/h5/search/searchWithKeyWord", {
        searchKeyWord: q,
        size: 8,
        sort: "",
        searchType: "",
      });
      const daftar = Array.isArray(data) ? data : data?.searchResults || [];
      if (!daftar.length) return res.status(200).json({ kosong: true });
      hasilCari = daftar.map((f) => ({
        judul: f.name,
        tahun: f.releaseTime,
        id: f.id,
        category: f.domainType,
      }));
      ({ id, category } = hasilCari[0]);
    }

    const d = await panggil(konfig, "GET", "/cms/web/movieDrama/get", { id, category });
    const ep = d?.episodeVo?.[0];

    res.status(200).json({
      hasilCari,
      judul: d?.name,
      jumlahEpisode: d?.episodeVo?.length,
      isiEpisode: ep ? Object.keys(ep) : Object.keys(d || {}),
      jumlahSubtitle: ep?.subtitlingList?.length,
      contohSubtitle: ep?.subtitlingList?.slice(0, 4),
    });
  } catch (e) {
    res.status(200).json({ error: e.message, sebab: e.cause?.code });
  }
};

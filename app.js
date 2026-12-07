let aktifYon = "netten-brute"; // "netten-brute" | "brutten-nete"
let aktifMod = "tekil";        // "tekil" | "excel"
let sonExcelSonuclari = [];

const durumMesaji = document.getElementById("durumMesaji");
const tutarEtiketi = document.getElementById("tutarEtiketi");
const tekilPanel = document.getElementById("tekilPanel");
const excelPanel = document.getElementById("excelPanel");

// Aktif yıl etiketini config'den güncelle
if (typeof BORDRO_CONFIG !== "undefined" && BORDRO_CONFIG.aktifYil) {
  const yilEl = document.getElementById("aktifYilEtiketi");
  if (yilEl) yilEl.textContent = BORDRO_CONFIG.aktifYil;
}

// Yön butonları (Netten Brüte / Brütten Nete)
document.querySelectorAll('[data-yon]').forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll('[data-yon]').forEach((b) => b.classList.remove("aktif"));
    btn.classList.add("aktif");
    aktifYon = btn.dataset.yon;
    tutarEtiketi.textContent =
      aktifYon === "netten-brute" ? "Aylık Net Maaş (TL)" : "Aylık Brüt Maaş (TL)";
  });
});

// Mod butonları (Tekil / Çoklu Excel)
document.querySelectorAll('[data-mod]').forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll('[data-mod]').forEach((b) => b.classList.remove("aktif"));
    btn.classList.add("aktif");
    aktifMod = btn.dataset.mod;
    tekilPanel.style.display = aktifMod === "tekil" ? "block" : "none";
    excelPanel.style.display = aktifMod === "excel" ? "block" : "none";
    durumMesaji.textContent = "";
  });
});

// Oranları çalışan tipine göre BORDRO_CONFIG üzerinden al
function kesintiOranlariniGetir(calisanTipi) {
  const cfg = typeof BORDRO_CONFIG !== "undefined" ? BORDRO_CONFIG : null;
  const tipler = cfg?.calisanTipleri || {};
  const secili = tipler[calisanTipi] || tipler.normal || {};

  return {
    sgk: secili.sgkIsciOrani ?? (calisanTipi === "emekli" ? 0.075 : 0.14),
    issizlik: secili.issizIsciOrani ?? (calisanTipi === "emekli" ? 0.0 : 0.01),
    damga: cfg?.damgaVergisiOrani ?? 0.00759,
    sgkTavan: cfg?.sgkTavan ?? Infinity
  };
}

// Kümülatif matraha göre gelir vergisi hesaplama
function gelirVergisiHesapla(oncekiKgvm, eklenecekMatrah) {
  const dilimler = typeof VERGI_DILIMLERI !== "undefined" ? VERGI_DILIMLERI : [
    { limit: 158000, oran: 0.15 },
    { limit: 330000, oran: 0.20 },
    { limit: 1200000, oran: 0.27 },
    { limit: 4300000, oran: 0.35 },
    { limit: Infinity, oran: 0.40 }
  ];

  let kalan = Math.max(0, eklenecekMatrah);
  let mevcutKgvm = Math.max(0, oncekiKgvm);
  let toplamVergi = 0;

  for (const dilim of dilimler) {
    if (kalan <= 0) break;
    if (mevcutKgvm >= dilim.limit) continue;

    const buDilimdeKalanKapasite = dilim.limit === Infinity
      ? kalan
      : Math.max(0, dilim.limit - mevcutKgvm);

    const vergilendirilecek = Math.min(kalan, buDilimdeKalanKapasite);
    toplamVergi += vergilendirilecek * dilim.oran;
    mevcutKgvm += vergilendirilecek;
    kalan -= vergilendirilecek;
  }

  return toplamVergi;
}

function bruttenNeteTekAy(brut, oncekiKgvm, calisanTipi) {
  const oranlar = kesintiOranlariniGetir(calisanTipi);
  const sgkMatrahi = Math.min(brut, oranlar.sgkTavan);
  const sgkKesinti = sgkMatrahi * oranlar.sgk;
  const issizlikKesinti = sgkMatrahi * oranlar.issizlik;
  const gvMatrahi = Math.max(0, brut - sgkKesinti - issizlikKesinti);
  const gelirVergisi = gelirVergisiHesapla(oncekiKgvm, gvMatrahi);
  const damgaVergisi = brut * oranlar.damga;
  const net = brut - sgkKesinti - issizlikKesinti - gelirVergisi - damgaVergisi;
  const yeniKgvm = oncekiKgvm + gvMatrahi;

  return {
    brut,
    sgkVeIssizlik: sgkKesinti + issizlikKesinti,
    gelirVergisi,
    damgaVergisi,
    net,
    yeniKgvm
  };
}

function nettenBruteTekAy(hedefNet, oncekiKgvm, calisanTipi) {
  let alt = 0;
  let ust = Math.max(hedefNet * 4 + 250000, 2000000);

  for (let i = 0; i < 80; i++) {
    const orta = (alt + ust) / 2;
    const sonuc = bruttenNeteTekAy(orta, oncekiKgvm, calisanTipi);
    if (sonuc.net < hedefNet) {
      alt = orta;
    } else {
      ust = orta;
    }
  }

  const finalBrut = (alt + ust) / 2;
  const detay = bruttenNeteTekAy(finalBrut, oncekiKgvm, calisanTipi);
  return { ...detay, net: hedefNet };
}

// Excel seri tarihlerini veya GG.AA.YYYY metinlerini Date'e çevir
function excelTarihiniCevir(deger) {
  if (!deger) return null;
  if (deger instanceof Date && !Number.isNaN(deger.getTime())) {
    return deger;
  }
  if (typeof deger === "number") {
    const utcDays = Math.floor(deger - 25569);
    return new Date(utcDays * 86400 * 1000);
  }
  const metin = String(deger).trim();
  const noktaParca = metin.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (noktaParca) {
    const gun = Number(noktaParca[1]);
    const ay = Number(noktaParca[2]) - 1;
    const yil = Number(noktaParca[3]);
    return new Date(Date.UTC(yil, ay, gun));
  }
  const tarih = new Date(metin);
  return Number.isNaN(tarih.getTime()) ? null : tarih;
}

function tarihFormatlaTR(tarih) {
  if (!tarih) return "";
  const gun = String(tarih.getUTCDate()).padStart(2, "0");
  const ay = String(tarih.getUTCMonth() + 1).padStart(2, "0");
  const yil = tarih.getUTCFullYear();
  return `${gun}.${ay}.${yil}`;
}

// TEKİL AYLIK HESAPLAMA (Başlangıç ayından Aralık'a kadar ilerler)
document.getElementById("tekilHesaplaBtn").addEventListener("click", () => {
  const calisanTipi = document.getElementById("calisanTipi").value;
  const baslangicStr = document.getElementById("iseBaslangic").value;
  const baslangicKgvm = parseFloat(document.getElementById("kgvmGiris").value) || 0;
  const girilenTutar = parseFloat(document.getElementById("tutarGiris").value);

  if (!girilenTutar || girilenTutar <= 0) {
    durumMesaji.textContent = "Lütfen geçerli bir maaş tutarı girin.";
    return;
  }

  const baslangicTarih = excelTarihiniCevir(baslangicStr) || new Date();
  const baslangicAyIndex = baslangicTarih.getUTCMonth(); // 0..11

  const aylar = [
    "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
    "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"
  ];

  let aktifKgvm = baslangicKgvm;
  const satirlar = [];

  for (let ayIdx = baslangicAyIndex; ayIdx < 12; ayIdx++) {
    const aySonuc = aktifYon === "netten-brute"
      ? nettenBruteTekAy(girilenTutar, aktifKgvm, calisanTipi)
      : bruttenNeteTekAy(girilenTutar, aktifKgvm, calisanTipi);

    satirlar.push({
      ay: aylar[ayIdx],
      ...aySonuc
    });
    aktifKgvm = aySonuc.yeniKgvm;
  }

  const ilkAy = satirlar[0];
  document.getElementById("tekilOzetMetin").innerHTML =
    `<strong>İlk Ay (${ilkAy.ay}) Özeti:</strong> ` +
    `Brüt: <strong>${ilkAy.brut.toFixed(2)} TL</strong> | ` +
    `Net: <strong>${ilkAy.net.toFixed(2)} TL</strong> | ` +
    `Gelir Vergisi: <strong>${ilkAy.gelirVergisi.toFixed(2)} TL</strong> | ` +
    `Yıl Sonu KGVM: <strong>${aktifKgvm.toFixed(2)} TL</strong>`;

  const tbody = document.getElementById("tekilTabloGovde");
  tbody.innerHTML = satirlar.map((s) => `
    <tr>
      <td>${s.ay}</td>
      <td>${s.brut.toFixed(2)}</td>
      <td>${s.sgkVeIssizlik.toFixed(2)}</td>
      <td>${s.gelirVergisi.toFixed(2)}</td>
      <td>${s.damgaVergisi.toFixed(2)}</td>
      <td>${s.net.toFixed(2)}</td>
      <td>${s.yeniKgvm.toFixed(2)}</td>
    </tr>
  `).join("");

  document.getElementById("tekilSonucKutu").style.display = "block";
  durumMesaji.textContent = `${ilkAy.ay} - Aralık arası aylık hesaplama tamamlandı.`;
});

// ÖRNEK ŞABLON İNDİRME
document.getElementById("sablonIndirBtn").addEventListener("click", () => {
  const ornekVeri = [
    {
      calisan_tipi: "Normal",
      "İşe Giriş Tarihi": "02.03.2026",
      "Devreden KGVM": 0,
      "Net Maaş": aktifYon === "netten-brute" ? 45000 : 60000
    },
    {
      calisan_tipi: "Emekli",
      "İşe Giriş Tarihi": "12.04.2026",
      "Devreden KGVM": 120000,
      "Net Maaş": aktifYon === "netten-brute" ? 40000 : 50000
    }
  ];
  const ws = XLSX.utils.json_to_sheet(ornekVeri);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Bordro_Sablon");
  XLSX.writeFile(wb, "bordro_sablon.xlsx");
});

// ÇOKLU EXCEL YÜKLEME VE HESAPLAMA
const dropZone = document.getElementById("dropZone");
const fileInput = document.getElementById("excelDosyasi");

dropZone.addEventListener("click", (e) => {
  if (e.target !== fileInput) fileInput.click();
});
dropZone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropZone.classList.add("dragover");
});
dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
dropZone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropZone.classList.remove("dragover");
  if (e.dataTransfer.files.length) excelIsle(e.dataTransfer.files[0]);
});
fileInput.addEventListener("change", (e) => {
  if (e.target.files.length) excelIsle(e.target.files[0]);
});

function excelIsle(dosya) {
  const reader = new FileReader();
  reader.onload = (e) => {
    const data = new Uint8Array(e.target.result);
    const workbook = XLSX.read(data, { type: "array" });
    const ilkSayfa = workbook.Sheets[workbook.SheetNames[0]];
    const satirlar = XLSX.utils.sheet_to_json(ilkSayfa);

    if (!satirlar.length) {
      durumMesaji.textContent = "Excel dosyasında veri bulunamadı.";
      return;
    }

    sonExcelSonuclari = satirlar.map((satir) => {
      const hamTip = satir.calisan_tipi ?? satir.Calisan_Tipi ?? satir.tip ?? "normal";
      const tip = String(hamTip).toLowerCase().includes("emekli") ? "emekli" : "normal";

      const hamTarih = satir["İşe Giriş Tarihi"] ?? satir.Ise_Giris_Tarihi ?? satir["İşe Başlangıç Tarihi"];
      const girisTarihi = excelTarihiniCevir(hamTarih);
      const formatliTarih = tarihFormatlaTR(girisTarihi);

      const kgvm = parseFloat(satir["Devreden KGVM"] ?? satir.Onceki_KGVM ?? satir.KGVM ?? 0) || 0;
      const tutar = parseFloat(
        satir["Net Maaş"] ?? satir["Brüt Maaş"] ?? satir.Tutar ?? satir.Net ?? satir.Brut ?? 0
      ) || 0;

      const res = aktifYon === "netten-brute"
        ? nettenBruteTekAy(tutar, kgvm, tip)
        : bruttenNeteTekAy(tutar, kgvm, tip);

      const guncelSatir = { ...satir };
      if ("İşe Giriş Tarihi" in guncelSatir) {
        guncelSatir["İşe Giriş Tarihi"] = formatliTarih || guncelSatir["İşe Giriş Tarihi"];
      }

      return {
        ...guncelSatir,
        Hesap_Yonu: aktifYon,
        Calisan_Tipi: tip,
        Brut_TL: Number(res.brut.toFixed(2)),
        Kesinti_SGK_Issizlik_TL: Number(res.sgkVeIssizlik.toFixed(2)),
        Gelir_Vergisi_TL: Number(res.gelirVergisi.toFixed(2)),
        Damga_Vergisi_TL: Number(res.damgaVergisi.toFixed(2)),
        Net_TL: Number(res.net.toFixed(2)),
        Yeni_KGVM_TL: Number(res.yeniKgvm.toFixed(2))
      };
    });

    excelTablosunuCiz(sonExcelSonuclari);
    durumMesaji.textContent = `${sonExcelSonuclari.length} satır (${aktifYon === "netten-brute" ? "Netten Brüte" : "Brütten Nete"}) hesaplandı.`;
  };
  reader.readAsArrayBuffer(dosya);
}

function excelTablosunuCiz(veriler) {
  const baslikEl = document.getElementById("sonucBaslik");
  const govdeEl = document.getElementById("sonucGovde");
  const kolonlar = Object.keys(veriler[0]);

  baslikEl.innerHTML = `<tr>${kolonlar.map((k) => `<th>${k}</th>`).join("")}</tr>`;
  govdeEl.innerHTML = veriler
    .map((row) => `<tr>${kolonlar.map((k) => `<td>${row[k] ?? ""}</td>`).join("")}</tr>`)
    .join("");

  document.getElementById("sonucAlani").style.display = "block";
}

document.getElementById("excelIndirBtn").addEventListener("click", () => {
  if (!sonExcelSonuclari.length) return;
  const ws = XLSX.utils.json_to_sheet(sonExcelSonuclari);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Sonuclar");
  XLSX.writeFile(wb, "bordro_sonuclar.xlsx");
});

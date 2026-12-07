let aktifYon = "netten-brute"; // "netten-brute" | "brutten-nete"
let aktifMod = "tekil";        // "tekil" | "excel"
let sonExcelSonuclari = [];

const durumMesaji = document.getElementById("durumMesaji");
const tutarEtiketi = document.getElementById("tutarEtiketi");
const tekilPanel = document.getElementById("tekilPanel");
const excelPanel = document.getElementById("excelPanel");

const cfg = typeof BORDRO_CONFIG !== "undefined" ? BORDRO_CONFIG : {};

// Aktif yıl etiketini config'den güncelle
if (cfg.aktifYil) {
  const yilEl = document.getElementById("aktifYilEtiketi");
  if (yilEl) yilEl.textContent = cfg.aktifYil;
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
  const tipler = cfg.calisanTipleri || {};
  const secili = tipler[calisanTipi] || tipler.normal || {};

  return {
    sgk: secili.sgkIsciOrani ?? (calisanTipi === "emekli" ? 0.075 : 0.14),
    issizlik: secili.issizIsciOrani ?? (calisanTipi === "emekli" ? 0.0 : 0.01),
    damga: cfg.damgaVergisiOrani ?? 0.00759,
    sgkTavan: cfg.sgkTavan ?? Infinity
  };
}

// Kümülatif matraha göre kümülatif gelir vergisi hesaplar: [ustSinir, bazVergi, altSinir, oran]
function kumulatifGelirVergisi(kgvm) {
  const dilimler = Array.isArray(cfg.vergiDilimleri) && cfg.vergiDilimleri.length
    ? cfg.vergiDilimleri
    : [
        [190000, 0, 0, 0.15],
        [400000, 28500, 190000, 0.20],
        [1500000, 70500, 400000, 0.27],
        [5300000, 367500, 1500000, 0.35],
        [null, 1697500, 5300000, 0.40]
      ];

  const matrah = Math.max(0, kgvm);

  for (const dilim of dilimler) {
    const [ustSinir, bazVergi, altSinir, oran] = dilim;
    if (ustSinir === null || matrah <= ustSinir) {
      return bazVergi + (matrah - altSinir) * oran;
    }
  }

  const sonDilim = dilimler[dilimler.length - 1];
  const [, bazVergi, altSinir, oran] = sonDilim;
  return bazVergi + (matrah - altSinir) * oran;
}

function ayIstisnasiGetir(ayNo1To12) {
  const istisnalar = cfg.asgariUcretIstisnalari || {};
  return istisnalar[ayNo1To12] || { gv: 0, dv: 0 };
}

function bruttenNeteTekAy(brut, oncekiKgvm, calisanTipi, ayNo1To12 = 1) {
  const oranlar = kesintiOranlariniGetir(calisanTipi);
  const istisna = ayIstisnasiGetir(ayNo1To12);

  const sgkMatrahi = Math.min(brut, oranlar.sgkTavan);
  const sgkKesinti = sgkMatrahi * oranlar.sgk;
  const issizlikKesinti = sgkMatrahi * oranlar.issizlik;
  const gvMatrahi = Math.max(0, brut - sgkKesinti - issizlikKesinti);
  const yeniKgvm = oncekiKgvm + gvMatrahi;

  const hamGv = Math.max(0, kumulatifGelirVergisi(yeniKgvm) - kumulatifGelirVergisi(oncekiKgvm));
  const gelirVergisi = Math.max(0, hamGv - (istisna.gv || 0));

  const hamDv = brut * oranlar.damga;
  const damgaVergisi = Math.max(0, hamDv - (istisna.dv || 0));

  const net = brut - sgkKesinti - issizlikKesinti - gelirVergisi - damgaVergisi;

  return {
    brut,
    sgkVeIssizlik: sgkKesinti + issizlikKesinti,
    gelirVergisi,
    damgaVergisi,
    net,
    yeniKgvm
  };
}

function nettenBruteTekAy(hedefNet, oncekiKgvm, calisanTipi, ayNo1To12 = 1) {
  let alt = 0;
  let ust = Math.max(hedefNet * 4 + 250000, 3000000);

  for (let i = 0; i < 85; i++) {
    const orta = (alt + ust) / 2;
    const sonuc = bruttenNeteTekAy(orta, oncekiKgvm, calisanTipi, ayNo1To12);
    if (sonuc.net < hedefNet) {
      alt = orta;
    } else {
      ust = orta;
    }
  }

  const finalBrut = (alt + ust) / 2;
  const detay = bruttenNeteTekAy(finalBrut, oncekiKgvm, calisanTipi, ayNo1To12);
  return { ...detay, net: hedefNet };
}

// Excel seri tarihlerini veya GG.AA.YYYY metinlerini Date'e çevir
function excelTarihiniCevir(deger) {
  if (!deger && deger !== 0) return null;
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

function sayiOku(deger) {
  if (typeof deger === "number") return Number.isFinite(deger) ? deger : 0;
  if (!deger) return 0;
  const temiz = String(deger).replace(/\s+/g, "").replace(",", ".");
  const n = parseFloat(temiz);
  return Number.isNaN(n) ? 0 : n;
}

// TEKİL AYLIK HESAPLAMA (Başlangıç ayından Aralık'a kadar ilerler)
document.getElementById("tekilHesaplaBtn").addEventListener("click", () => {
  const calisanTipi = document.getElementById("calisanTipi").value;
  const baslangicStr = document.getElementById("iseBaslangic").value;
  const baslangicKgvm = sayiOku(document.getElementById("kgvmGiris").value);
  const girilenTutar = sayiOku(document.getElementById("tutarGiris").value);

  if (!girilenTutar || girilenTutar <= 0) {
    durumMesaji.textContent = "Lütfen geçerli bir maaş tutarı girin.";
    return;
  }

  const baslangicTarih = excelTarihiniCevir(baslangicStr) || new Date();
  const baslangicAyIndex = baslangicTarih.getUTCMonth(); // 0..11

  const aylar = Array.isArray(cfg.aylar) && cfg.aylar.length === 12
    ? cfg.aylar
    : [
        "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
        "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"
      ];

  let aktifKgvm = baslangicKgvm;
  const satirlar = [];

  for (let ayIdx = baslangicAyIndex; ayIdx < 12; ayIdx++) {
    const ayNo = ayIdx + 1;
    const aySonuc = aktifYon === "netten-brute"
      ? nettenBruteTekAy(girilenTutar, aktifKgvm, calisanTipi, ayNo)
      : bruttenNeteTekAy(girilenTutar, aktifKgvm, calisanTipi, ayNo);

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
  const tutarKolonAdi = aktifYon === "netten-brute" ? "Net Maaş" : "Brüt Maaş";
  const ornekVeri = [
    {
      "İsim / Personel": "Örnek 1",
      calisan_tipi: "Normal",
      "İşe Giriş Tarihi": "02.03.2026",
      "Devreden KGVM": 0,
      [tutarKolonAdi]: aktifYon === "netten-brute" ? 45000 : 60000
    },
    {
      "İsim / Personel": "Örnek 2",
      calisan_tipi: "Emekli",
      "İşe Giriş Tarihi": "12.04.2026",
      "Devreden KGVM": 120000,
      [tutarKolonAdi]: aktifYon === "netten-brute" ? 40000 : 50000
    }
  ];
  const ws = XLSX.utils.json_to_sheet(ornekVeri);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Bordro_Sablon");
  XLSX.writeFile(wb, "bordro_sablon.xlsx");
});

// ÇOKLU EXCEL YÜKLEME VE HESAPLAMA (12 AYLIK ÇIKTI)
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
    try {
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data, { type: "array" });
      const ilkSayfa = workbook.Sheets[workbook.SheetNames[0]];
      const satirlar = XLSX.utils.sheet_to_json(ilkSayfa, { defval: "" });

      if (!satirlar.length) {
        durumMesaji.textContent = "Excel dosyasında veri bulunamadı.";
        return;
      }

      const aylar = Array.isArray(cfg.aylar) && cfg.aylar.length === 12
        ? cfg.aylar
        : [
            "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
            "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"
          ];

      sonExcelSonuclari = satirlar.map((satir) => {
        const hamTip = satir.calisan_tipi ?? satir.Calisan_Tipi ?? satir.tip ?? "normal";
        const tip = String(hamTip).trim().toLowerCase().includes("emekli") ? "emekli" : "normal";

        const hamTarih = satir["İşe Giriş Tarihi"] ?? satir.Ise_Giris_Tarihi ?? satir["İşe Başlangıç Tarihi"];
        const girisTarihi = excelTarihiniCevir(hamTarih);
        const formatliTarih = tarihFormatlaTR(girisTarihi) || hamTarih;

        let baslangicAyIdx = 0;
        if (girisTarihi) {
          const yil = girisTarihi.getUTCFullYear();
          const aktifYil = cfg.aktifYil || 2026;
          if (yil > aktifYil) {
            baslangicAyIdx = 12;
          } else if (yil === aktifYil) {
            baslangicAyIdx = girisTarihi.getUTCMonth();
          }
        }

        const kgvmBaslangic = sayiOku(satir["Devreden KGVM"] ?? satir.Onceki_KGVM ?? satir.KGVM ?? 0);
        const tutar = sayiOku(
          aktifYon === "netten-brute"
            ? (satir["Net Maaş"] ?? satir.Net ?? satir.Tutar ?? satir["Brüt Maaş"] ?? satir.Brut ?? 0)
            : (satir["Brüt Maaş"] ?? satir.Brut ?? satir.Tutar ?? satir["Net Maaş"] ?? satir.Net ?? 0)
        );

        let aktifKgvm = kgvmBaslangic;
        const aylikSonuclar = {};

        for (let ayIdx = 0; ayIdx < 12; ayIdx++) {
          const kolonAdi = aktifYon === "netten-brute"
            ? `${aylar[ayIdx]}_Brut_TL`
            : `${aylar[ayIdx]}_Net_TL`;

          if (ayIdx < baslangicAyIdx || tutar <= 0) {
            aylikSonuclar[kolonAdi] = 0;
            continue;
          }

          const ayNo = ayIdx + 1;
          const res = aktifYon === "netten-brute"
            ? nettenBruteTekAy(tutar, aktifKgvm, tip, ayNo)
            : bruttenNeteTekAy(tutar, aktifKgvm, tip, ayNo);

          aylikSonuclar[kolonAdi] = aktifYon === "netten-brute"
            ? Number((res.brut || 0).toFixed(2))
            : Number((res.net || 0).toFixed(2));

          aktifKgvm = res.yeniKgvm;
        }

        const guncelSatir = { ...satir };
        if ("İşe Giriş Tarihi" in guncelSatir) {
          guncelSatir["İşe Giriş Tarihi"] = formatliTarih;
        }

        return {
          ...guncelSatir,
          Hesap_Yonu: aktifYon,
          Calisan_Tipi: tip,
          ...aylikSonuclar,
          Yil_Sonu_KGVM_TL: Number(aktifKgvm.toFixed(2))
        };
      });

      excelTablosunuCiz(sonExcelSonuclari);
      durumMesaji.textContent = `${sonExcelSonuclari.length} satır (${aktifYon === "netten-brute" ? "Netten Brüte" : "Brütten Nete"}) 12 aylık olarak hesaplandı.`;
    } catch (err) {
      console.error(err);
      durumMesaji.textContent = "Hata: " + err.message;
    }
  };
  reader.readAsArrayBuffer(dosya);
}

function excelTablosunuCiz(veriler) {
  const baslikEl = document.getElementById("sonucBaslik");
  const govdeEl = document.getElementById("sonucGovde");
  const kolonlar = Object.keys(veriler[0]);

  baslikEl.innerHTML =
    "<tr>" + kolonlar.map((k) => "<th>" + k + "</th>").join("") + "</tr>";

  govdeEl.innerHTML = veriler
    .map(
      (row) =>
        "<tr>" +
        kolonlar.map((k) => "<td>" + (row[k] ?? "") + "</td>").join("") +
        "</tr>"
    )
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

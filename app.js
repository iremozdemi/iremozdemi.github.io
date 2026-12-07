let aktifYon = "netten-brute"; // "netten-brute" | "brutten-nete"
let aktifMod = "tekil";        // "tekil" | "excel"
let sonExcelSonuclari = [];

const durumMesaji = document.getElementById("durumMesaji");
const tutarEtiketi = document.getElementById("tutarEtiketi");
const tekilPanel = document.getElementById("tekilPanel");
const excelPanel = document.getElementById("excelPanel");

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

// Oranları çalışan tipine göre al (config.js değerleriyle uyumlu hale getirebilirsiniz)
function kesintiOranlariniGetir(calisanTipi) {
  const ayar = typeof BORDRO_AYARLARI !== "undefined" ? BORDRO_AYARLARI : {};
  if (calisanTipi === "emekli") {
    return {
      sgk: ayar.sgkIsciEmekli ?? 0.075,
      issizlik: ayar.issizlikIsciEmekli ?? 0,
      damga: ayar.damgaVergisi ?? 0.00759
    };
  }
  return {
    sgk: ayar.sgkIsciNormal ?? 0.14,
    issizlik: ayar.issizlikIsciNormal ?? 0.01,
    damga: ayar.damgaVergisi ?? 0.00759
  };
}

// Kümülatif matraha göre gelir vergisi hesaplama
// NOT: Kendi config.js dilim yapınız varsa bu fonksiyonu kendi dilimlerinizle eşleştirin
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
  const sgkKesinti = brut * oranlar.sgk;
  const issizlikKesinti = brut * oranlar.issizlik;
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
  // İkili arama (binary search) ile hedef nete karşılık gelen brüt maaşı bulur
  let alt = hedefNet;
  let ust = hedefNet * 2.5 + 50000;

  for (let i = 0; i < 60; i++) {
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

  const baslangicTarih = baslangicStr ? new Date(baslangicStr) : new Date();
  const baslangicAyIndex = Number.isNaN(baslangicTarih.getTime()) ? 0 : baslangicTarih.getMonth(); // 0..11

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
      Calisan_Tipi: "normal",
      Onceki_KGVM: 0,
      Tutar: aktifYon === "netten-brute" ? 45000 : 60000
    },
    {
      Calisan_Tipi: "emekli",
      Onceki_KGVM: 120000,
      Tutar: aktifYon === "netten-brute" ? 40000 : 50000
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

dropZone.addEventListener("click", () => fileInput.click());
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
      const tip = String(satir.Calisan_Tipi || satir.tip || "normal").toLowerCase().includes("emekli")
        ? "emekli"
        : "normal";
      const kgvm = parseFloat(satir.Onceki_KGVM ?? satir.KGVM ?? 0) || 0;
      const tutar = parseFloat(satir.Tutar ?? satir.Net ?? satir.Brut ?? 0) || 0;

      const res = aktifYon === "netten-brute"
        ? nettenBruteTekAy(tutar, kgvm, tip)
        : bruttenNeteTekAy(tutar, kgvm, tip);

      return {
        ...satir,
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

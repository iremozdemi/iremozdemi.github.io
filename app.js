const cfg = typeof BORDRO_CONFIG !== "undefined" ? BORDRO_CONFIG : {};
const AKTIF_YIL = cfg.aktifYil || 2027;

// Başlangıçta URL parametresi varsa (örn. ?yon=brutten-nete&mod=excel) onu önceliklendir
const urlParams = new URLSearchParams(window.location.search);
const paramYon = urlParams.get("yon");
const paramMod = urlParams.get("mod");

let aktifYon =
  paramYon === "brutten-nete" || paramYon === "netten-brute"
    ? paramYon
    : document.body.dataset.yon === "brutten-nete"
      ? "brutten-nete"
      : "netten-brute";

let aktifMod =
  paramMod === "excel" || paramMod === "tekil"
    ? paramMod
    : document.body.dataset.mod === "excel"
      ? "excel"
      : "tekil";

let sonExcelSonuclari = [];

const durumMesaji = document.getElementById("durumMesaji");
const tutarEtiketi = document.getElementById("tutarEtiketi");
const tekilPanel = document.getElementById("tekilPanel");
const excelPanel = document.getElementById("excelPanel");

// Aktif yıl etiketini config'den güncelle
if (cfg.aktifYil) {
  const yilEl = document.getElementById("aktifYilEtiketi");
  if (yilEl) yilEl.textContent = cfg.aktifYil;
}

function mevcutDosyaAdi() {
  const parca = window.location.pathname.split("/").pop();
  return parca || "index.html";
}

function linkleriGuncelle() {
  document.querySelectorAll("[data-nav-yon]").forEach((link) => {
    const hedefYon = link.dataset.navYon;
    const baseHref = (link.getAttribute("href") || "").split("?")[0];
    if (baseHref) {
      link.setAttribute("href", `${baseHref}?yon=${hedefYon}&mod=${aktifMod}`);
    }
  });

  document.querySelectorAll("[data-nav-mod]").forEach((link) => {
    const hedefMod = link.dataset.navMod;
    const baseHref = (link.getAttribute("href") || "").split("?")[0];
    if (baseHref) {
      link.setAttribute("href", `${baseHref}?yon=${aktifYon}&mod=${hedefMod}`);
    }
  });
}

function gorunumuSenkronizeEt() {
  document.querySelectorAll("[data-nav-yon]").forEach((link) => {
    link.classList.toggle("aktif", link.dataset.navYon === aktifYon);
  });

  document.querySelectorAll("[data-nav-mod]").forEach((link) => {
    link.classList.toggle("aktif", link.dataset.navMod === aktifMod);
  });

  document.querySelectorAll("button[data-yon]").forEach((btn) => {
    btn.classList.toggle("aktif", btn.dataset.yon === aktifYon);
  });

  document.querySelectorAll("button[data-mod]").forEach((btn) => {
    btn.classList.toggle("aktif", btn.dataset.mod === aktifMod);
  });

  if (tutarEtiketi) {
    tutarEtiketi.textContent =
      aktifYon === "netten-brute" ? "Aylık Net Maaş (TL)" : "Aylık Brüt Maaş (TL)";
  }

  if (tekilPanel) {
    tekilPanel.style.display = aktifMod === "tekil" ? "block" : "none";
  }
  if (excelPanel) {
    excelPanel.style.display = aktifMod === "excel" ? "block" : "none";
  }

  linkleriGuncelle();
}

// Sayfa içi yön butonları (varsa)
document.querySelectorAll("button[data-yon]").forEach((btn) => {
  btn.addEventListener("click", () => {
    aktifYon = btn.dataset.yon === "brutten-nete" ? "brutten-nete" : "netten-brute";
    gorunumuSenkronizeEt();
  });
});

// Sayfa içi mod butonları (varsa)
document.querySelectorAll("button[data-mod]").forEach((btn) => {
  btn.addEventListener("click", () => {
    aktifMod = btn.dataset.mod === "excel" ? "excel" : "tekil";
    gorunumuSenkronizeEt();
    if (durumMesaji) durumMesaji.textContent = "";
  });
});

// Menüdeki yön linkleri: aynı sayfadaysa sayfa yenilemeden yönü değiştir
document.querySelectorAll("[data-nav-yon]").forEach((link) => {
  link.addEventListener("click", (e) => {
    const hedefYon = link.dataset.navYon;
    if (hedefYon !== "netten-brute" && hedefYon !== "brutten-nete") return;

    const baseHref = (link.getAttribute("href") || "").split("?")[0];
    const hedefDosya = baseHref.split("/").pop();

    if (hedefDosya === mevcutDosyaAdi()) {
      e.preventDefault();
      aktifYon = hedefYon;
      gorunumuSenkronizeEt();
    }
  });
});

// Menüdeki mod linkleri: aynı sayfadaysa paneli anında değiştir
document.querySelectorAll("[data-nav-mod]").forEach((link) => {
  link.addEventListener("click", (e) => {
    const hedefMod = link.dataset.navMod;
    if (hedefMod !== "tekil" && hedefMod !== "excel") return;

    const baseHref = (link.getAttribute("href") || "").split("?")[0];
    const hedefDosya = baseHref.split("/").pop();

    if (hedefDosya === mevcutDosyaAdi()) {
      e.preventDefault();
      aktifMod = hedefMod;
      gorunumuSenkronizeEt();
      if (durumMesaji) durumMesaji.textContent = "";
    }
  });
});

gorunumuSenkronizeEt();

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
  if (brut <= 0) {
    return {
      brut: 0,
      sgkVeIssizlik: 0,
      gelirVergisi: 0,
      damgaVergisi: 0,
      net: 0,
      yeniKgvm: oncekiKgvm
    };
  }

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
  if (hedefNet <= 0) {
    return {
      brut: 0,
      sgkVeIssizlik: 0,
      gelirVergisi: 0,
      damgaVergisi: 0,
      net: 0,
      yeniKgvm: oncekiKgvm
    };
  }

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

// İşe giriş tarihine göre ilgili yıl ve ay (1..12) için hafta içi çalışma gününü sayar
function calisilanGunHesapla(yil, ayNo1To12, girisTarihi) {
  if (!girisTarihi) return 30;

  const ayBaslangic = new Date(Date.UTC(yil, ayNo1To12 - 1, 1));
  const ayBitis = new Date(Date.UTC(yil, ayNo1To12, 0));

  const girisUtc = new Date(Date.UTC(
    girisTarihi.getUTCFullYear(),
    girisTarihi.getUTCMonth(),
    girisTarihi.getUTCDate()
  ));

  if (girisUtc > ayBitis) return 0;

  const baslangic = girisUtc > ayBaslangic ? girisUtc : ayBaslangic;
  let haftaIciGun = 0;

  for (let d = new Date(baslangic); d <= ayBitis; d.setUTCDate(d.getUTCDate() + 1)) {
    const gunHafta = d.getUTCDay();
    if (gunHafta >= 1 && gunHafta <= 5) {
      haftaIciGun++;
    }
  }

  return haftaIciGun;
}

// Ay ve işe giriş tarihine göre o ay hakedilen tutarı ve aktifliği döndürür
function ayDonemiTutariHesapla(tamTutar, ayNo1To12, girisTarihi, aktifYil = AKTIF_YIL) {
  if (!girisTarihi) {
    return { aktif: true, tutar: tamTutar, calisilanGun: 30 };
  }

  const girisYil = girisTarihi.getUTCFullYear();
  const girisAy = girisTarihi.getUTCMonth() + 1;

  if (girisYil < aktifYil) {
    return { aktif: true, tutar: tamTutar, calisilanGun: 30 };
  }

  if (girisYil > aktifYil) {
    return { aktif: false, tutar: 0, calisilanGun: 0 };
  }

  if (girisAy > ayNo1To12) {
    return { aktif: false, tutar: 0, calisilanGun: 0 };
  }

  if (girisAy === ayNo1To12) {
    const gun = calisilanGunHesapla(aktifYil, ayNo1To12, girisTarihi);
    if (gun <= 0) {
      return { aktif: false, tutar: 0, calisilanGun: 0 };
    }
    return {
      aktif: true,
      tutar: (tamTutar / 30.0) * gun,
      calisilanGun: gun
    };
  }

  return { aktif: true, tutar: tamTutar, calisilanGun: 30 };
}

// Excel seri tarihlerini veya GG.AA.YYYY / YYYY-MM-DD metinlerini UTC Date'e çevir
function excelTarihiniCevir(deger) {
  if (!deger && deger !== 0) return null;
  if (deger instanceof Date && !Number.isNaN(deger.getTime())) {
    return new Date(Date.UTC(deger.getFullYear(), deger.getMonth(), deger.getDate()));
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

  const tireParca = metin.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (tireParca) {
    const yil = Number(tireParca[1]);
    const ay = Number(tireParca[2]) - 1;
    const gun = Number(tireParca[3]);
    return new Date(Date.UTC(yil, ay, gun));
  }

  const tarih = new Date(metin);
  if (Number.isNaN(tarih.getTime())) return null;
  return new Date(Date.UTC(tarih.getUTCFullYear(), tarih.getUTCMonth(), tarih.getUTCDate()));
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

// TEKİL AYLIK HESAPLAMA (Her zaman Ocak - Aralık arası 12 ay ilerler)
const tekilHesaplaBtn = document.getElementById("tekilHesaplaBtn");
if (tekilHesaplaBtn) {
  tekilHesaplaBtn.addEventListener("click", () => {
    const calisanTipi = document.getElementById("calisanTipi").value;
    const baslangicStr = document.getElementById("iseBaslangic").value;
    const baslangicKgvm = sayiOku(document.getElementById("kgvmGiris").value);
    const girilenTutar = sayiOku(document.getElementById("tutarGiris").value);

    if (!girilenTutar || girilenTutar <= 0) {
      if (durumMesaji) durumMesaji.textContent = "Lütfen geçerli bir maaş tutarı girin.";
      return;
    }

    const girisTarihi = excelTarihiniCevir(baslangicStr);
    const aylar = Array.isArray(cfg.aylar) && cfg.aylar.length === 12
      ? cfg.aylar
      : [
          "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
          "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"
        ];

    let aktifKgvm = baslangicKgvm;
    const satirlar = [];

    for (let ayIdx = 0; ayIdx < 12; ayIdx++) {
      const ayNo = ayIdx + 1;
      const donem = ayDonemiTutariHesapla(girilenTutar, ayNo, girisTarihi, AKTIF_YIL);

      if (!donem.aktif || donem.tutar <= 0) {
        satirlar.push({
          ay: aylar[ayIdx],
          brut: 0,
          sgkVeIssizlik: 0,
          gelirVergisi: 0,
          damgaVergisi: 0,
          net: 0,
          yeniKgvm: aktifKgvm
        });
        continue;
      }

      const aySonuc = aktifYon === "netten-brute"
        ? nettenBruteTekAy(donem.tutar, aktifKgvm, calisanTipi, ayNo)
        : bruttenNeteTekAy(donem.tutar, aktifKgvm, calisanTipi, ayNo);

      satirlar.push({
        ay: aylar[ayIdx],
        ...aySonuc
      });
      aktifKgvm = aySonuc.yeniKgvm;
    }

    const ilkAktifAy = satirlar.find((s) => s.brut > 0 || s.net > 0) || satirlar[0];
    const ozetEl = document.getElementById("tekilOzetMetin");
    if (ozetEl) {
      ozetEl.innerHTML =
        `<strong>İlk Aktif Ay (${ilkAktifAy.ay}) Özeti:</strong> ` +
        `Brüt: <strong>${ilkAktifAy.brut.toFixed(2)} TL</strong> | ` +
        `Net: <strong>${ilkAktifAy.net.toFixed(2)} TL</strong> | ` +
        `Gelir Vergisi: <strong>${ilkAktifAy.gelirVergisi.toFixed(2)} TL</strong> | ` +
        `Yıl Sonu KGVM: <strong>${aktifKgvm.toFixed(2)} TL</strong>`;
    }

    const tbody = document.getElementById("tekilTabloGovde");
    if (tbody) {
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
    }

    const sonucKutu = document.getElementById("tekilSonucKutu");
    if (sonucKutu) sonucKutu.style.display = "block";
    if (durumMesaji) durumMesaji.textContent = `Ocak - Aralık (${AKTIF_YIL}) aylık hesaplama tamamlandı.`;
  });
}

// ÖRNEK ŞABLON İNDİRME
const sablonIndirBtn = document.getElementById("sablonIndirBtn");
if (sablonIndirBtn) {
  sablonIndirBtn.addEventListener("click", () => {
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
}

// ÇOKLU EXCEL YÜKLEME VE HESAPLAMA (12 AYLIK ÇIKTI)
const dropZone = document.getElementById("dropZone");
const fileInput = document.getElementById("excelDosyasi");

if (dropZone && fileInput) {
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
}

function excelIsle(dosya) {
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data, { type: "array" });
      const ilkSayfa = workbook.Sheets[workbook.SheetNames[0]];
      const satirlar = XLSX.utils.sheet_to_json(ilkSayfa, { defval: "" });

      if (!satirlar.length) {
        if (durumMesaji) durumMesaji.textContent = "Excel dosyasında veri bulunamadı.";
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

        const kgvmBaslangic = sayiOku(satir["Devreden KGVM"] ?? satir.Onceki_KGVM ?? satir.KGVM ?? 0);
        const tamTutar = sayiOku(
          aktifYon === "netten-brute"
            ? (satir["Net Maaş"] ?? satir.Net ?? satir.Tutar ?? satir["Brüt Maaş"] ?? satir.Brut ?? 0)
            : (satir["Brüt Maaş"] ?? satir.Brut ?? satir.Tutar ?? satir["Net Maaş"] ?? satir.Net ?? 0)
        );

        let aktifKgvm = kgvmBaslangic;
        const aylikSonuclar = {};

        for (let ayIdx = 0; ayIdx < 12; ayIdx++) {
          const ayNo = ayIdx + 1;
          const kolonAdi = aktifYon === "netten-brute"
            ? `${aylar[ayIdx]}_Brut_TL`
            : `${aylar[ayIdx]}_Net_TL`;

          const donem = ayDonemiTutariHesapla(tamTutar, ayNo, girisTarihi, AKTIF_YIL);

          if (!donem.aktif || donem.tutar <= 0) {
            aylikSonuclar[kolonAdi] = 0;
            continue;
          }

          const res = aktifYon === "netten-brute"
            ? nettenBruteTekAy(donem.tutar, aktifKgvm, tip, ayNo)
            : bruttenNeteTekAy(donem.tutar, aktifKgvm, tip, ayNo);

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
      if (durumMesaji) {
        durumMesaji.textContent = `${sonExcelSonuclari.length} satır (${aktifYon === "netten-brute" ? "Netten Brüte" : "Brütten Nete"}) 12 aylık olarak hesaplandı.`;
      }
    } catch (err) {
      console.error(err);
      if (durumMesaji) durumMesaji.textContent = "Hata: " + err.message;
    }
  };
  reader.readAsArrayBuffer(dosya);
}

function excelTablosunuCiz(veriler) {
  const baslikEl = document.getElementById("sonucBaslik");
  const govdeEl = document.getElementById("sonucGovde");
  const kolonlar = Object.keys(veriler[0] || {});

  if (baslikEl) baslikEl.textContent = "";
  if (govdeEl) govdeEl.textContent = "";

  const baslikSatiri = document.createElement("tr");
  kolonlar.forEach((k) => {
    const th = document.createElement("th");
    th.textContent = k;
    baslikSatiri.appendChild(th);
  });
  if (baslikEl) baslikEl.appendChild(baslikSatiri);

  veriler.forEach((row) => {
    const tr = document.createElement("tr");
    kolonlar.forEach((k) => {
      const td = document.createElement("td");
      const deger = row[k];
      td.textContent = deger === undefined || deger === null ? "" : String(deger);
      tr.appendChild(td);
    });
    if (govdeEl) govdeEl.appendChild(tr);
  });

  const sonucAlani = document.getElementById("sonucAlani");
  if (sonucAlani) sonucAlani.style.display = "block";
}

const excelIndirBtn = document.getElementById("excelIndirBtn");
if (excelIndirBtn) {
  excelIndirBtn.addEventListener("click", () => {
    if (!sonExcelSonuclari.length) return;
    const ws = XLSX.utils.json_to_sheet(sonExcelSonuclari);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Sonuclar");
    XLSX.writeFile(wb, "bordro_sonuclar.xlsx");
  });
}

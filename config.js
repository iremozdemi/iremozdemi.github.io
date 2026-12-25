const BORDRO_CONFIG = {
  aktifYil: 2027,
  sgkTavan: 386694,
  damgaVergisiOrani: 0.00759,
  calisanTipleri: {
    normal: {
      etiket: "Normal",
      sgkIsciOrani: 0.14,
      issizIsciOrani: 0.01
    },
    emekli: {
      etiket: "Emekli",
      sgkIsciOrani: 0.075,
      issizIsciOrani: 0.0
    }
  },
  // Kümülatif gelir vergisi dilimleri: [ustSinir, bazVergi, altSinir, oran]
  // ustSinir için null değeri sonsuz / en üst dilim anlamına gelir
  vergiDilimleri: [
    [240000, 0, 0, 0.15],
    [500000, 36000, 240000, 0.20],
    [1900000, 88000, 500000, 0.27],
    [6700000, 466000, 1900000, 0.35],
    [null, 2146000, 6700000, 0.40]
  ],
  // Ay bazlı asgari ücret istisnaları (1-12)
  asgariUcretIstisnalari: {
    1: { gv: 5478.165, dv: 326.11 },
    2: { gv: 5478.165, dv: 326.11 },
    3: { gv: 5478.165, dv: 326.11 },
    4: { gv: 5478.165, dv: 326.11 },
    5: { gv: 5478.165, dv: 326.11 },
    6: { gv: 5478.165, dv: 326.11 },
    7: { gv: 6.260.55,  dv: 326.11 },
    8: { gv: 7304.220,  dv: 326.11 },
    9: { gv: 7304.220,  dv: 326.11 },
    10: { gv: 7304.220, dv: 326.11 },
    11: { gv: 7304.220, dv: 326.11 },
    12: { gv: 7304.220, dv: 326.11 }
  },
  aylar: [
    "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
    "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"
  ]
};

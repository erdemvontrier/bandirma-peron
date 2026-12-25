'use strict';
(() => {
const { stops, lines, geo, v: TARIH } = window.DATA;
const bul = s => document.querySelector(s), hepsi = s => Array.from(document.querySelectorAll(s));
const sayfa = bul('#sayfa'), mw = bul('#mw');
const tarihYaz = TARIH.split('-').reverse().join('.');
const kutu = { oku: k => { try { return localStorage.getItem('peron-' + k) } catch { return null } }, yaz: (k, d) => { try { d == null ? localStorage.removeItem('peron-' + k) : localStorage.setItem('peron-' + k, d) } catch { } } };

/* ================= veri ================= */
const M_LAT = 111000, M_LON = 111320 * Math.cos(40.34 * Math.PI / 180);
const uzaklik = (a, b) => Math.hypot((a[0] - b[0]) * M_LAT, (a[1] - b[1]) * M_LON);
// Encoded polyline (5 basamak)
const coz = metin => {
  const nokta = [], son = [0, 0]; let eksen = 0, deger = 0, kay = 0;
  for (const h of metin) {
    const b = h.charCodeAt(0) - 63; deger |= (b & 31) << kay; kay += 5;
    if (b & 32) continue;
    son[eksen] += deger & 1 ? ~(deger >> 1) : deger >> 1;
    if (eksen) nokta.push([son[0] / 1e5, son[1] / 1e5]);
    eksen ^= 1; deger = kay = 0;
  }
  return nokta;
};
// Bölge: hattın rengi. Üniversite ayrı bir renk değil, kampüs durağından geçen hatların seçimidir.
const BOLGE = { sahil: 'Levent, Livatya', dogu: 'Kayacık, Konaktur', sanayi: 'Otogar, Sanayi', bati: 'Batı mahalleleri', hastane: 'Hastane', koy: 'Köyler' };
const duraklar = stops.map(([ad, a, b], i) => ({ i, ad, yer: [a, b], ugrar: [] }));
const seferler = [];
for (const h of lines) h.y.forEach((y, i) => {
  Object.assign(y, { h, i, sira: seferler.length, cizgi: coz(y.g) }); seferler.push(y);
  y.boy = y.cizgi.reduce((t, p, k) => (t.push(k ? t[k - 1] + uzaklik(y.cizgi[k - 1], p) : 0), t), []);
  y.s.forEach((d, k) => duraklar[d].ugrar.push({ y, k }));
});
// Yolun iki yakasındaki aynı adlı duraklar tek "yer" sayılır
const yerler = [];
for (const d of duraklar) {
  let y = yerler.find(y => y.ad === d.ad && uzaklik(y.yer, d.yer) < 250);
  if (!y) yerler.push(y = { i: yerler.length, ad: d.ad, yer: d.yer, uye: [] });
  y.uye.push(d); d.ait = y;
}
for (const y of yerler) y.hatlar = lines.filter(h => y.uye.some(d => d.ugrar.some(u => u.y.h === h)));
const KAMPUS = 'Üniversite-Hastane';
const kampuste = new Set(yerler.find(y => y.ad === KAMPUS)?.hatlar);
const SECIM = [['', 'Bütün bölgeler'], ['uni', 'Üniversite'], ...Object.entries(BOLGE)];
const secimHatlari = k => lines.filter(h => !k || (k === 'uni' ? kampuste.has(h) : h.b === k));
const secimAdi = k => SECIM.find(s => s[0] === k)[1];
const hatBul = no => lines.find(h => h.no === Number(no));

/* ================= zaman ================= */
const GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const TATIL = ['01-01', '04-23', '05-01', '05-19', '07-15', '08-30', '10-29'];
const bicim = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul', dateStyle: 'short', timeStyle: 'short' });
const simdi = () => {
  const [tarih, saat] = bicim.format(new Date()).split(' '), [s, d] = saat.split(':').map(Number);
  return { tarih, saat, dk: s * 60 + d, gun: new Date(tarih + 'T12:00Z').getUTCDay() };
};
const iki = n => String(n).padStart(2, '0');
const saatYaz = m => iki(Math.floor(m / 60) % 24) + ':' + iki(m % 60);
/* Sıradaki kalkışlar. Tablodaki 1440 üstü dakikalar önceki günün gece seferidir, o yüzden dünden başlanır.
   yer: kalkış yeri; tabloda yer yazmıyorsa sütun her yöne uyar. t: bugünün 00:00'ından dakika, g: gün farkı */
const kalkislar = (h, yer, adet, n = simdi()) => {
  const c = [];
  for (let g = -1; g <= 7; g++) {
    for (const s of h.t) {
      if (yer != null && s.f && s.f !== yer) continue;
      if (!s.d.includes((n.gun + g + 7) % 7)) continue;
      for (const m of s.m) if (m + g * 1440 >= n.dk) c.push({ t: m + g * 1440, g, f: s.f, e: s.e, gun: (n.gun + g + 7) % 7 });
    }
    if (g >= 0 && c.length >= adet) break;
  }
  return c.sort((a, b) => a.t - b.t).slice(0, adet);
};
const yonKalkis = (y, adet, n) => y.x ? [] : kalkislar(y.h, y.f ?? '', adet, n);
const kalan = (k, n) => {
  const f = k.t - n.dk;
  if (f < 1) return 'şimdi';
  if (f < 60) return f + ' dk';
  if (k.g > 0) return k.g === 1 ? 'yarın' : GUN[k.gun];
  return Math.floor(f / 60) + ' sa' + (f % 60 ? ' ' + f % 60 + ' dk' : '');
};
const YERDEN = { 'Çarşı': 'Çarşı’dan', Otogar: 'Otogardan', Levent: 'Levent’ten', 'TOKİ': 'TOKİ’den', Hastane: 'Hastaneden', 'Paşabayır': 'Paşabayır’dan', 'Vergi Dairesi': 'Vergi Dairesi’nden', 'Kartal Çeşme': 'Kartal Çeşme’den', 'Bandırma': 'Bandırma’dan', Edincik: 'Edincik’ten', 'Misakça': 'Misakça’dan', 'Sahil Yenice': 'Sahil Yenice’den', 'Barış Manço Kültür Merkezi': 'Kültür Merkezi’nden', 'Binicilik Merkezi': 'Binicilik Merkezi’nden', 'Karaçalılık': 'Karaçalılık’tan', Aksakal: 'Aksakal’dan', 'Külefli': 'Külefli’den' };
const den = f => YERDEN[f] || f;
const yonAdi = y => /ring/.test(y.to) ? y.to : y.to + ' yönü';

/* ================= parçalar ================= */
const kac = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const sade = s => s.toLocaleLowerCase('tr-TR').normalize('NFKD').replace(/\p{M}/gu, '').replaceAll('ı', 'i').replace(/[^a-z0-9]+/g, ' ').trim();
const mesafe = m => m < 1000 ? Math.max(1, Math.round(m / 10)) * 10 + ' m' : (m / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' km';
const no = (h, bag = true) => bag ? `<a class="no" data-b="${h.b}" href="#hat/${h.no}">${h.no}</a>` : `<span class="no" data-b="${h.b}">${h.no}</span>`;
const nolar = (l, bag) => `<span class="nolar">${l.map(h => no(h, bag)).join('')}</span>`;
const S = {
  yildiz: '<svg viewBox="0 0 24 24" aria-hidden="true"><path stroke-linejoin="round" d="m12 3.5 2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9L6.7 20l1.1-6L3.4 9.8l6-.8z"/></svg>',
  paylas: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3.5M7.5 8 12 3.5 16.5 8M5 13v7.5h14V13"/></svg>',
  degis: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 20V4M4 8l4-4 4 4M16 4v16M12 16l4 4 4-4"/></svg>',
  uc: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 6.5h17M3.5 12h17M3.5 17.5h17"/></svg>',
  kapa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>'
};
const sik = new Set((kutu.oku('sik') || '').split(' ').filter(Boolean));
const sikDugme = k => `<button data-sik="${k}" aria-pressed="${sik.has(k)}" aria-label="Sık kullandıklarıma ekle">${S.yildiz}</button>`;
const PAYLAS = `<button data-is="paylas" aria-label="Paylaş">${S.paylas}</button>`;

const ucDugme = metin => `<button class="uc" data-is="bolge" aria-haspopup="dialog">${S.uc}${metin}</button>`;

const kalkisSatiri = (h, y, n) => {
  const k = y ? yonKalkis(y, 3, n) : yonKalkis(h.y[0], 3, n), ilk = k[0], yon = y || h.y[0];
  const ad = y ? yonAdi(y) : h.ad, sonra = k.slice(1).filter(x => x.g === ilk?.g).map(x => saatYaz(x.t));
  const alt = !ilk ? 'Kaynakta saat yok' : [yon.f ? den(yon.f) : '', sonra.length ? 'sonra ' + sonra.join(', ') : ''].filter(Boolean).join(', ');
  const kala = ilk ? kalan(ilk, n) : '', yakin = ilk && ilk.t - n.dk <= 10;
  return `<a class="kalkis" href="#hat/${h.no}/${yon.i}"><span class="saat rakam${ilk && ilk.t - n.dk < 60 ? '' : ' uzak'}">${ilk ? saatYaz(ilk.t) : '--:--'}</span><span><span class="ad">${no(h, false)}${kac(ad)}</span><small>${kac(alt ? alt[0].toLocaleUpperCase('tr') + alt.slice(1) : 'Günün son seferi')}</small></span><span class="kala${yakin ? ' yakin' : ''}">${kala}</span></a>`;
};

/* ================= durum ================= */
const D = { s: '', h: null, yon: 0, yer: null, gun: null, sec: -1, ara: '', duz: kutu.oku('duz') || 'saat', bolge: '', ben: null };
const R = { a: null, b: null, sonuc: [], i: 0 };
const H = { ciz() { }, durak() { }, ben() { }, tema() { }, boyut() { } };
const genis = matchMedia('(min-width:900px)');

/* ================= Kalkışlar ================= */
const ara = metin => {
  const k = sade(metin).split(' ').filter(Boolean); if (!k.length) return { h: [], y: [] };
  const uyar = s => k.every(p => s.includes(p)), tam = k.join(' ');
  return {
    h: lines.filter(h => String(h.no) === tam || uyar(sade([h.ad, BOLGE[h.b], kampuste.has(h) ? 'Üniversite' : '', ...h.y.map(y => y.to)].join(' ')))),
    y: yerler.filter(y => uyar(sade(y.ad))).sort((a, b) => (sade(b.ad) === tam) - (sade(a.ad) === tam) || sade(b.ad).startsWith(k[0]) - sade(a.ad).startsWith(k[0]) || b.hatlar.length - a.hatlar.length)
  };
};
const anaListe = () => {
  const n = simdi(), el = bul('#liste'); if (!el) return;
  if (D.ara.trim()) {
    const r = ara(D.ara);
    el.innerHTML = (r.y.length ? `<div class="bas"><h2>Buraya git</h2></div>` + r.y.slice(0, 12).map(y => `<div class="sonuc"><button data-git="${y.i}"><b>${kac(y.ad)}</b>${nolar(y.hatlar, false)}</button><a href="#durak/${y.uye[0].i}">Durak</a></div>`).join('') : '')
      + (r.h.length ? `<div class="bas"><h2>Hatlar</h2></div>` + r.h.map(h => kalkisSatiri(h, null, n)).join('') : '')
      + (!r.y.length && !r.h.length ? `<p class="uyari">“${kac(D.ara)}” adında durak veya hat yok. Yakındaki bir yerin ya da caddenin adını deneyin.</p>` : '');
    return;
  }
  const ilk = new Map(lines.map(h => [h, yonKalkis(h.y[0], 1, n)[0]?.t ?? 1e9])), sirali = secimHatlari(D.bolge).sort((a, b) => D.duz === 'saat' ? ilk.get(a) - ilk.get(b) || a.no - b.no : a.no - b.no);
  const benim = sirali.filter(h => sik.has('h' + h.no)), yerim = D.bolge ? [] : yerler.filter(y => sik.has('d' + y.uye[0].i)), kalanlar = sirali.filter(h => !benim.includes(h));
  const bugun = D.duz === 'saat' ? kalanlar.filter(h => ilk.get(h) - n.dk < 60) : kalanlar, sonra = kalanlar.filter(h => !bugun.includes(h));
  el.innerHTML = (D.bolge ? `<div class="bas"><h2>${secimAdi(D.bolge)}</h2><button class="temiz" data-bol="">Bütün hatları göster</button></div>` : '') + (benim.length || yerim.length ? `<div class="bas"><h2>Sık kullandıklarım</h2></div>${benim.map(h => kalkisSatiri(h, null, n)).join('')}${yerim.map(y => `<div class="sonuc"><a href="#durak/${y.uye[0].i}"><b>${kac(y.ad)}</b>${nolar(y.hatlar, false)}</a></div>`).join('')}` : '')
    + `<div class="bas"><h2>${D.duz === 'saat' ? 'Bir saat içinde' : 'Bütün hatlar'}</h2><div class="sec" role="group" aria-label="Sıralama"><button data-duz="saat" aria-pressed="${D.duz === 'saat'}">Saat</button><button data-duz="no" aria-pressed="${D.duz === 'no'}">Hat no</button></div></div>`
    + (bugun.length ? bugun.map(h => kalkisSatiri(h, null, n)).join('') : '<p class="not">Önümüzdeki bir saatte kalkış yok.</p>')
    + (sonra.length ? `<div class="bas"><h2>Daha sonra</h2></div>${sonra.map(h => kalkisSatiri(h, null, n)).join('')}` : '')
    + `<p class="not">Saatler <a href="https://www.bandirmaulasim.com/yolculuk/kalkis-saatleri.html" target="_blank" rel="noopener">bandirmaulasim.com</a> tablolarından, ${tarihYaz}. Resmî bir belediye veya Bandırma Ulaşım sayfası değildir; önemli yolculuklarda saati doğrulayın.</p>`;
};
const anaSayfa = () => {
  const n = simdi(), yas = (Date.parse(n.tarih) - Date.parse(TARIH)) / 864e5;
  sayfa.innerHTML = `<header class="tabela"><div class="ust"><button class="uc" data-is="bolge" aria-haspopup="dialog" aria-label="Bölge seç">${S.uc}</button><b>Bandırma Peron</b><span><span id="saat">${n.saat}</span> ${GUN[n.gun]}</span></div><h1>Nereye gidiyorsunuz?</h1><input class="ara" id="ara" type="search" placeholder="Durak, mahalle veya hat" aria-label="Durak, mahalle veya hat ara" autocomplete="off" enterkeyhint="search" value="${kac(D.ara)}"><a class="alt" href="#yakin">Yakınımdaki duraklar</a></header>`
    + (TATIL.includes(n.tarih.slice(5)) ? '<p class="uyari">Bugün resmî tatil. Tatilde hangi tarifenin geçerli olduğu kaynakta yazmıyor, saatler farklı olabilir.</p>' : '')
    + (yas > 120 ? `<p class="uyari">Saat tabloları ${tarihYaz} tarihinden kalma. O günden beri değişmiş olabilir.</p>` : '') + '<div id="liste"></div>';
  anaListe();
};

/* ================= Hat ================= */
const gunGrubu = sutun => {
  const g = new Map();
  for (const d of [1, 2, 3, 4, 5, 6, 0]) { const k = sutun.map((s, i) => s.d.includes(d) ? i : '').join(); if (/\d/.test(k)) g.set(k, [...(g.get(k) || []), d]) }
  const ad = { 12345: 'Hafta içi', 6: 'Cumartesi', 0: 'Pazar', 60: 'Hafta sonu', 123456: 'Pazartesi–Cumartesi', 1234560: 'Her gün' };
  return [...g.values()].map(d => ({ d, ad: ad[d.join('')] || d.map(x => GUN[x]).join(', ') }));
};
const tablo = () => {
  const h = D.h, y = h.y[D.yon], n = simdi(), yerleri = h.y.map(y => y.f);
  const sutun = y.x ? [] : h.t.filter(s => !s.f || s.f === y.f || (D.yon === 1 && !yerleri.includes(s.f)));
  if (!sutun.length) return `<p class="not">Kaynakta bu yön için saat verilmiyor.</p>`;
  const g = gunGrubu(sutun), sec = g.find(x => x.d.includes(D.gun ?? n.gun)) || g[0], bugun = sec.d.includes(n.gun), yok = [1, 2, 3, 4, 5, 6, 0].filter(d => !g.some(x => x.d.includes(d)));
  return `<div class="gunler" role="group" aria-label="Gün">${g.map(x => `<button data-gun="${x.d[0]}" aria-pressed="${x === sec}">${x.ad}</button>`).join('')}</div>`
    + sutun.filter(s => s.d.includes(sec.d[0])).map(s => {
      const ilk = bugun ? s.m.find(m => m >= n.dk) : -1, satir = Map.groupBy ? Map.groupBy(s.m, m => Math.floor(m / 60)) : s.m.reduce((t, m) => { const k = Math.floor(m / 60); t.set(k, [...(t.get(k) || []), m]); return t }, new Map());
      return `<table class="tablo">${s.f ? `<caption>${den(s.f)} kalkış${s.e ? ' (hesaplanan)' : ''}</caption>` : '<caption hidden>Kalkış saatleri</caption>'}<tbody>${[...satir].map(([k, l]) => `<tr${bugun && l.at(-1) < n.dk ? ' class="gecti"' : ''}><th scope="row" class="rakam">${iki(k % 24)}</th><td>${l.map(m => `<span${m === ilk ? ' class="simdi"' : bugun && m < n.dk ? ' class="gecti"' : ''}>${iki(m % 60)}${s.k?.includes(m) ? ' K' : ''}</span>`).join(' ')}</td></tr>`).join('')}</tbody></table>`;
    }).join('')
    + `<p class="not">${[yok.length ? `${yok.map(d => GUN[d]).join(', ')} sefer yok.` : '', sutun[0].f ? '' : 'Kaynak, kalkışın hangi uçtan olduğunu belirtmiyor.', h.n || ''].filter(Boolean).join(' ')} <a href="https://www.bandirmaulasim.com/yolculuk/kalkis-saatleri/${h.u}.html" target="_blank" rel="noopener">Kaynak tablo</a></p>`;
};
const siradaki = () => {
  const n = simdi(), y = D.h.y[D.yon], k = yonKalkis(y, 4, n);
  if (!k.length) return '<div class="sira"><div><b>Bu yön için saat bilgisi yok</b><span>Diğer yönün saatlerine bakabilirsiniz.</span></div></div>';
  const sonra = k.slice(1).filter(x => x.g === k[0].g).map(x => saatYaz(x.t));
  return `<div class="sira"><span class="saat rakam">${saatYaz(k[0].t)}</span><div><b>${kalan(k[0], n)}</b><span>${[y.f ? den(y.f) + ' sıradaki kalkış' : 'Sıradaki kalkış', k[0].e ? 'hesaplanan' : ''].filter(Boolean).join(', ')}${sonra.length ? `<br>Sonra ${sonra.join(', ')}` : ''}</span></div></div>`;
};
const hatSayfasi = () => {
  const h = D.h, y = h.y[D.yon];
  sayfa.innerHTML = `<header class="hat" data-b="${h.b}"><div class="cubuk"><a href="#">← Kalkışlar</a>${sikDugme('h' + h.no)}${PAYLAS}</div><div class="dev"><b>${h.no}</b><h1>${kac(h.ad)}</h1></div><div class="yon" role="group" aria-label="Yön">${h.y.map((x, i) => `<button data-yon="${i}" aria-pressed="${i === D.yon}">${kac(yonAdi(x))}</button>`).join('')}</div></header>
  <div id="sira">${siradaki()}</div>`
    + ([5, 14].includes(h.no) ? `<p class="uyari" style="margin-top:0;margin-bottom:16px">11.06.2026 duyurusu: Levent yolu çalışması nedeniyle bu hat geçici olarak ${h.no === 5 ? 'Servet Çırpan ve Kurtuluş caddelerinden' : 'Servet Çırpan Caddesi’nden'} gidiyor. Bitiş tarihi verilmedi. <a href="https://www.bandirmaulasim.com/duyurular/140-ido-iskele-onu-peronlar-yol-yapim-calismasi-hk.html" target="_blank" rel="noopener">Duyuru</a></p>` : '')
    + `<div class="yuva"></div><div class="bas"><h2>Saat tablosu</h2></div><div id="tablo" data-b="${h.b}">${tablo()}</div>
  <div class="bas"><h2>${y.s.length} durak, ${y.km.toLocaleString('tr-TR')} km</h2></div><ol class="hatboyu" data-b="${h.b}">${y.s.map((d, i) => `<li><button data-dur="${i}"><i></i><b>${kac(duraklar[d].ad)}</b><span>${i ? mesafe(y.a[i] - y.a[0]) : ''}</span></button></li>`).join('')}</ol>
  <p class="not">Duraklar ve güzergâh OpenStreetMap’ten. Mesafeler ilk duraktan itibaren.${h.b === 'koy' ? ' Köy yollarında haritaya işlenmemiş duraklar olabilir.' : ''}</p>`;
};

/* ================= Durak ================= */
const durakSayfasi = () => {
  const y = D.yer, n = simdi(), g = new Set(); y.uye.forEach(d => d.ugrar.forEach(u => { if (u.k < u.y.s.length - 1) g.add(u.y) }));
  const l = [...g].map(s => ({ s, t: yonKalkis(s, 1, n)[0]?.t ?? 1e9 })).sort((a, b) => a.t - b.t || a.s.h.no - b.s.h.no);
  sayfa.innerHTML = `<header class="hat durakbas"><div class="cubuk"><a href="#">← Kalkışlar</a>${sikDugme('d' + y.uye[0].i)}${PAYLAS}</div><h1>${kac(y.ad)}</h1>${nolar(y.hatlar)}</header>
  <div class="dizi"><button class="dugme" data-git="${y.i}">Buraya git</button><button class="dugme bos" data-cik="${y.i}">Buradan git</button></div>
  <div class="bas"><h2>Bu duraktan geçenler</h2></div><div id="gecen">${l.map(x => kalkisSatiri(x.s.h, x.s, n)).join('') || '<p class="not">Bu durak yalnızca son durak olarak kullanılıyor.</p>'}</div>
  <p class="not">Yazan saat hattın kalkış saatidir; otobüs bu durağa daha sonra varır.</p><div class="bas"></div><div class="yuva"></div>
  <p class="not"><a href="https://www.google.com/maps/dir/?api=1&destination=${y.yer}&travelmode=walking" target="_blank" rel="noopener">Google Haritalar’da yürüyüş tarifi</a></p>`;
};

/* ================= Yakınımda ================= */
const konumAl = () => new Promise((ok, hata) => {
  if (!navigator.geolocation) return hata('Bu tarayıcı konum bilgisi vermiyor.');
  navigator.geolocation.getCurrentPosition(p => { D.ben = [p.coords.latitude, p.coords.longitude]; H.ben(); ok(D.ben) }, e => hata(e.code === 1 ? 'Konum izni kapalı. Tarayıcı ayarlarından bu siteye konum izni verip yeniden deneyin.' : 'Konum bulunamadı. Açık bir alanda yeniden deneyin.'), { enableHighAccuracy: true, timeout: 12000, maximumAge: 20000 });
});
const yakinSayfasi = (hata = '') => {
  const l = D.ben ? yerler.map(y => ({ y, m: Math.min(...y.uye.map(d => uzaklik(d.yer, D.ben))) })).sort((a, b) => a.m - b.m) : [], y = l.filter(x => x.m < 1000).slice(0, 12);
  sayfa.innerHTML = `<header class="tabela"><div class="ust"><a href="#">← Kalkışlar</a></div><h1>Yakınımdaki duraklar</h1></header>`
    + (hata ? `<p class="uyari">${hata}</p>` : '')
    + (D.ben ? (y.length ? '' : `<p class="uyari">Bir kilometre içinde durak yok. En yakını ${mesafe(l[0].m)} uzakta.</p>`) + (y.length ? y : l.slice(0, 3)).map(x => `<div class="sonuc"><a href="#durak/${x.y.uye[0].i}"><b>${kac(x.y.ad)}</b>${nolar(x.y.hatlar, false)}</a><em>${mesafe(x.m)}</em></div>`).join('') + '<div class="yuva" style="margin-top:16px"></div>' : '')
    + `<div class="dizi"><button class="dugme${D.ben ? ' bos' : ''}" data-is="konum">${D.ben ? 'Konumu yenile' : 'Konumumu bul'}</button></div><p class="not">Konumunuz cihazınızdan çıkmaz.</p>`;
};

/* ================= Nasıl giderim ================= */
const YAYA = 75, TASIT = 300, YAKIN = 750; // m/dk, m/dk, en fazla yürünecek metre
const komsu = duraklar.map(a => duraklar.filter(b => uzaklik(a.yer, b.yer) < 220).map(b => ({ b, m: uzaklik(a.yer, b.yer) * 1.25 })));
const rotaBul = (A, B) => {
  const n = simdi(), wA = duraklar.map(d => uzaklik(d.yer, A) * 1.25), wB = duraklar.map(d => uzaklik(d.yer, B) * 1.25);
  // Seferi bugün bitmiş ya da çok sonra olan hat geriye düşer
  const bekle = seferler.map(y => { const k = yonKalkis(y, 1, n)[0]; return { var: !!k && k.g <= 0, ceza: k ? Math.min(40, Math.max(0, (k.t - n.dk - 30) / 4)) : 40 } });
  const gelis = seferler.map(y => { let e = null; return y.s.map((d, j) => { const r = e && { i: e.i, c: e.c + y.a[j] / TASIT }, c = wA[d] / YAYA - y.a[j] / TASIT; if (wA[d] < YAKIN && (!e || c < e.c)) e = { i: j, c }; return r }) });
  const gidis = seferler.map(y => { let e = null; const r = []; for (let k = y.s.length - 1; k >= 0; k--) { r[k] = e && { j: e.j, c: e.c - y.a[k] / TASIT }; const c = wB[y.s[k]] / YAYA + y.a[k] / TASIT; if (wB[y.s[k]] < YAKIN && (!e || c < e.c)) e = { j: k, c } } return r });
  const en = new Map(), ekle = (k, v) => { if (!en.has(k) || v.puan < en.get(k).puan) en.set(k, v) };
  for (const y of seferler) y.s.forEach((d, j) => {
    const g = gelis[y.sira][j]; if (!g) return; const b1 = bekle[y.sira];
    if (wB[d] < YAKIN) { const s = g.c + wB[d] / YAYA; ekle(y.h.no + '', { sure: s, puan: s + b1.ceza, var: b1.var, bin: [{ y, i: g.i, j }] }) }
    for (const { b, m } of komsu[d]) for (const { y: z, k } of b.ugrar) {
      const q = gidis[z.sira][k]; if (!q || z.h === y.h) continue; const b2 = bekle[z.sira], s = g.c + m / YAYA + q.c;
      ekle(y.h.no + '-' + z.h.no, { sure: s, puan: s + 8 + b1.ceza + b2.ceza, var: b1.var && b2.var, bin: [{ y, i: g.i, j }, { y: z, i: k, j: q.j, gec: m }] });
    }
  });
  const l = [...en.values()].sort((a, b) => b.var - a.var || a.puan - b.puan), duz = l.filter(v => v.bin.length === 1), iyi = duz.find(v => v.var);
  const akt = l.filter(v => v.bin.length === 2 && v.var && (!iyi || v.puan < iyi.puan - 3));
  return [...duz.filter(v => !iyi || v.puan < iyi.puan + 25).slice(0, 4), ...akt.filter(v => v.puan < akt[0].puan + 15).slice(0, iyi ? 2 : 3)].sort((a, b) => b.var - a.var || a.puan - b.puan)
    .map(v => ({ ...v, wa: wA[v.bin[0].y.s[v.bin[0].i]], wb: wB[v.bin.at(-1).y.s[v.bin.at(-1).j]] }));
};
const secenek = (v, i) => {
  const n = simdi(), par = [], pay = m => Math.max(1, m).toFixed(1);
  if (v.wa > 40) par.push(`<i class="y" style="flex:${pay(v.wa / YAYA)}"></i>`);
  v.bin.forEach(b => { if (b.gec > 40) par.push(`<i class="y" style="flex:${pay(b.gec / YAYA)}"></i>`); par.push(`<i class="b" data-b="${b.y.h.b}" style="flex:${pay((b.y.a[b.j] - b.y.a[b.i]) / TASIT)}">${b.y.h.no}</i>`) });
  if (v.wb > 40) par.push(`<i class="y" style="flex:${pay(v.wb / YAYA)}"></i>`);
  const ad = (b, k) => kac(duraklar[b.y.s[b[k]]].ad);
  return `<button class="secenek" data-sec="${i}" aria-pressed="${i === R.i}"><span class="bir"><b class="rakam">${Math.max(1, Math.round(v.sure))} dk</b><span>${v.var ? v.bin.length > 1 ? 'Bir aktarma' : 'Aktarmasız' : 'Bugün başka sefer yok'}</span></span><span class="serit" aria-hidden="true">${par.join('')}</span><ol>${v.wa > 40 ? `<li>${mesafe(v.wa)} yürüyün</li>` : ''}${v.bin.map(b => { const k = yonKalkis(b.y, 1, n)[0]; return `${b.gec > 40 ? `<li>${mesafe(b.gec)} yürüyün</li>` : ''}<li><b>${ad(b, 'i')}</b> durağından <b>${b.y.h.no}</b> numaraya binin, ${kac(yonAdi(b.y))}<small>${k ? `${b.y.f ? den(b.y.f) + ' kalkış' : 'Sıradaki kalkış'} ${saatYaz(k.t)}, ${kalan(k, n)}` : 'Kaynakta saat yok'}</small></li><li>${b.j - b.i} durak sonra <b>${ad(b, 'j')}</b> durağında inin</li>` }).join('')}${v.wb > 40 ? `<li>${mesafe(v.wb)} yürüyün</li>` : ''}</ol></button>`;
};
const rotaSonuc = () => {
  const el = bul('#sonuc'); if (!el) return; R.i = 0; R.sonuc = [];
  if (!R.a || !R.b) { el.innerHTML = `<p class="not">${R.b ? 'Nereden yola çıkacağınızı' : R.a ? 'Gideceğiniz yeri' : 'Başlangıç ve varış yerini'} seçin. Haritada bir durağa dokunarak da seçebilirsiniz.</p><div class="dizi"><button class="dugme bos" data-is="buradayim">Konumumdan başla</button></div>`; return }
  const m = uzaklik(R.a.yer, R.b.yer) * 1.25; R.sonuc = rotaBul(R.a.yer, R.b.yer);
  el.innerHTML = (m < 1200 ? `<p class="uyari">Yürüyerek yaklaşık ${Math.max(1, Math.round(m / YAYA))} dakika, ${mesafe(m)}.</p>` : '')
    + (R.sonuc.length ? `<div class="yuva"></div>${R.sonuc.map(secenek).join('')}<p class="not">Süreler tahmindir: yürüyüş ve saatte ortalama 18 km ile otobüs yolculuğu. Durakta bekleme dahil değildir.</p>` : '<p class="uyari">Bu iki yer arasında en fazla bir aktarmayla giden hat yok. Çarşı üzerinden iki ayrı arama yapmayı deneyin.</p>');
};
const rotaSayfasi = () => {
  haritaSakla();
  sayfa.innerHTML = `<header class="tabela"><h1>Nasıl giderim?</h1><div class="uclar"><label>Nereden<input id="ra" data-uc="a" placeholder="Durak adı" autocomplete="off" enterkeyhint="search" value="${kac(R.a?.ad || '')}"></label><label>Nereye<input id="rb" data-uc="b" placeholder="Durak adı" autocomplete="off" enterkeyhint="search" value="${kac(R.b?.ad || '')}"></label><button data-is="degis" aria-label="Başlangıç ve varışı değiştir">${S.degis}</button></div></header><div id="oneri"></div><div id="sonuc"></div>`;
  rotaSonuc(); haritaYerlestir(); H.ciz();
};
const oneri = (uc, metin) => {
  const y = ara(metin).y.slice(0, 10); bul('#sonuc').hidden = !!metin.trim();
  bul('#oneri').innerHTML = !metin.trim() ? '' : y.map(y => `<div class="sonuc"><button data-uca="${uc}" data-yer="${y.i}"><b>${kac(y.ad)}</b>${nolar(y.hatlar, false)}</button></div>`).join('') || `<p class="uyari">“${kac(metin)}” adında durak yok.</p>`;
};
const ucSec = (uc, y) => { R[uc] = y; D.s === 'rota' ? rotaSayfasi() : git('rota') };

/* ================= Ücret, bilgi ================= */
const bilgiSayfasi = () => {
  const f = (a, b, k = '') => `<tr><td>${a}${k ? `<small>${k}</small>` : ''}</td><td class="rakam">${b} TL</td></tr>`, t = document.documentElement.dataset.tema || '';
  sayfa.innerHTML = `<header class="tabela"><h1>Ücret ve bilgi</h1></header>
  <div class="bas"><h2>Biniş ücreti</h2></div><table class="fiyat">${f('Tam', 40, 'Bandırma içi')}${f('Tam', 47, 'Bandırma ile Edincik arası')}${f('İndirimli', 23, 'Kişiye özel indirimli kartla')}${f('Aktarma', 6, 'Farklı hatta geçişte; tam kartta 60, indirimli kartta 30 dakika içinde')}</table>
  <div class="bas"><h2>Kart ücreti</h2></div><table class="fiyat">${f('Boş tam kart', 100)}${f('İndirimli kart', 110, 'Balkart noktasından, gerekli evrakla')}${f('İndirimli kart vizesi', 70)}</table>
  <p class="not">03.11.2026’dan beri geçerli <a href="https://www.bandirmaulasim.com/yolculuk/tarifelerimiz.html" target="_blank" rel="noopener">tarife</a>. Köy hatlarının ücreti kaynakta yazmıyor.</p>
  <div class="bas"><h2>Öğrenciler</h2></div><p class="metin">Öğrenci abonmanı var olan Balkart’a yüklenir ve 30 gün geçerlidir. Tarihsiz bir duyuruya göre vize ve final haftalarında 4, 7, 10, 14 ve 15 numaralı hatlar üniversite öğrencilerine ücretsizdir; binmeden önce doğrulayın.</p>
  <div class="bas"><h2>Peronlar nerede?</h2></div><p class="metin">Çarşı kalkışları İDO iskelesinin önündeki peronlardan.</p>
  <div class="bas"><h2>Bandırma Ulaşım A.Ş.</h2></div><p class="metin"><a href="tel:+902667154757">0 266 715 47 57</a><br>Dere Mah. Sunullah Cad. Kamil Bey Apt. No: 2/3</p>
  <div class="bas"><h2>Görünüm</h2><div class="sec" role="group" aria-label="Görünüm">${[['', 'Otomatik'], ['acik', 'Açık'], ['koyu', 'Koyu']].map(([k, a]) => `<button data-tema="${k}" aria-pressed="${k === t}">${a}</button>`).join('')}</div></div>
  <div class="bas"><h2>Veriler nereden?</h2></div><p class="metin">Kalkış saatleri ve ücretler <a href="https://www.bandirmaulasim.com" target="_blank" rel="noopener">bandirmaulasim.com</a> sayfalarından ${tarihYaz} tarihinde alındı. Güzergâhlar, duraklar ve harita <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> katkıda bulunanlarının verisidir (ODbL).</p><p class="metin">Bu sayfa bağımsızdır; belediyeyle veya Bandırma Ulaşım’la bağlantısı yoktur. Saatlerin doğruluğu garanti edilmez.</p>`;
};

/* ================= bölge çekmecesi ================= */
const koyuMu = () => { const t = document.documentElement.dataset.tema; return t ? t === 'koyu' : matchMedia('(prefers-color-scheme:dark)').matches };
const cekmece = bul('#cekmece');
const cekmeceAc = () => {
  cekmece.innerHTML = `<div class="baslik"><h2>Nereye giden hatlar?</h2><button data-is="cekmece" aria-label="Kapat">${S.kapa}</button></div>` + SECIM.map(([k, ad]) => `<button class="secim" data-bol="${k}"${BOLGE[k] ? ` data-b="${k}"` : ''} aria-pressed="${k === D.bolge}"><i></i><span><b>${ad}</b><small>${k ? secimHatlari(k).map(h => h.no).join(', ') : lines.length + ' hat'}</small></span></button>`).join('');
  cekmece.showModal(); cekmece.querySelector('[aria-pressed=true]').focus();
};
cekmece.addEventListener('click', e => { if (e.target === cekmece) cekmece.close() });

/* ================= gezinme ================= */
const haritaSakla = () => { bul('#yan').append(mw); mw.classList.remove('gomulu') };
const haritaYerlestir = () => { const y = bul('.yuva'); if (!genis.matches && y) { y.append(mw); mw.classList.toggle('gomulu', !mw.classList.contains('tam')) } H.boyut() };
const tamEkran = ac => { mw.classList.toggle('tam', ac); mw.classList.toggle('gomulu', !ac && !!mw.closest('.yuva')); document.body.style.overflow = ac ? 'hidden' : ''; H.boyut(); H.ciz() };
const git = h => { if (location.hash.slice(1) === h) yonlen(); else location.hash = h };
const yonlen = () => {
  const [s, a, b] = decodeURIComponent(location.hash.slice(1)).split('/'), once = D.s + (D.h?.no || '') + (D.yer?.i ?? '');
  D.h = D.yer = null; D.sec = -1; D.gun = null;
  if (s === 'hat' && hatBul(a)) { D.s = 'hat'; D.h = hatBul(a); D.yon = b === '1' ? 1 : 0 }
  else if (s === 'durak' && duraklar[a]) { D.s = 'durak'; D.yer = duraklar[a].ait }
  else D.s = ['rota', 'harita', 'bilgi', 'yakin'].includes(s) ? s : 'ana';
  if (D.s === 'harita' && genis.matches) D.s = 'ana';
  tamKapat(); haritaSakla();
  bul('meta[name=theme-color]').content = D.h ? { sahil: '#0a66c2', dogu: '#2a7a2f', sanayi: '#bf400d', bati: '#7638b0', hastane: '#c2185b', koy: '#5d5348' }[D.h.b] : D.yer || koyuMu() ? '#17181a' : '#ffffff';
  document.title = (D.h ? `${D.h.no} ${D.h.ad} | ` : D.yer ? `${D.yer.ad} | ` : '') + 'Bandırma Peron';
  const m = { hat: 'ana', durak: 'ana', yakin: 'ana' }[D.s] || D.s;
  hepsi('#menu a').forEach(x => x.dataset.s === m ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current'));
  if (D.s === 'rota') rotaSayfasi();
  else {
    ({ ana: anaSayfa, hat: hatSayfasi, durak: durakSayfasi, yakin: () => yakinSayfasi(), bilgi: bilgiSayfasi, harita: () => { sayfa.innerHTML = '<h1 hidden>Harita</h1><div class="haritasayfa"></div>'; bul('.haritasayfa').append(mw) } })[D.s]();
    haritaYerlestir(); H.ciz();
  }
  if (once !== D.s + (D.h?.no || '') + (D.yer?.i ?? '')) { scrollTo(0, 0); sayfa.scrollTop = 0 }
};
const tamKapat = () => { mw.classList.remove('tam'); document.body.style.overflow = '' };

/* ================= olaylar ================= */
document.addEventListener('click', e => {
  const el = e.target.closest?.('button'); if (!el) return; const d = el.dataset;
  if (d.duz) { D.duz = d.duz; kutu.yaz('duz', d.duz); anaListe() }
  else if (d.git) ucSec('b', yerler[d.git]);
  else if (d.cik) ucSec('a', yerler[d.cik]);
  else if (d.uca) { ucSec(d.uca, yerler[d.yer]); const bos = !R.a ? '#ra' : !R.b ? '#rb' : ''; if (bos) bul(bos).focus() }
  else if (d.yon) { history.replaceState(null, '', `#hat/${D.h.no}/${d.yon}`); D.yon = +d.yon; D.sec = -1; const y = scrollY; haritaSakla(); hatSayfasi(); haritaYerlestir(); H.ciz(); scrollTo(0, y); bul(`[data-yon="${d.yon}"]`).focus({ preventScroll: true }) }
  else if (d.gun) { D.gun = +d.gun; bul('#tablo').innerHTML = tablo(); bul(`[data-gun="${d.gun}"]`)?.focus({ preventScroll: true }) }
  else if (d.dur) { D.sec = +d.dur; if (!genis.matches) { history.pushState({ tam: 1 }, ''); tamEkran(true) } H.durak(duraklar[D.h.y[D.yon].s[d.dur]].ait, duraklar[D.h.y[D.yon].s[d.dur]].yer) }
  else if (d.sec) { R.i = +d.sec; hepsi('.secenek').forEach((x, i) => x.setAttribute('aria-pressed', i === R.i)); H.ciz() }
  else if (d.sik) { sik.has(d.sik) ? sik.delete(d.sik) : sik.add(d.sik); kutu.yaz('sik', [...sik].join(' ')); el.setAttribute('aria-pressed', sik.has(d.sik)) }
  else if (d.tema != null) { d.tema ? document.documentElement.dataset.tema = d.tema : delete document.documentElement.dataset.tema; kutu.yaz('tema', d.tema || null); hepsi('[data-tema]').forEach(x => x.tagName === 'BUTTON' && x.setAttribute('aria-pressed', x === el)); H.tema() }
  else if (d.bol != null) { D.bolge = d.bol; cekmece.close(); if (D.s === 'ana') { if (D.ara) { D.ara = ''; bul('#ara').value = '' } anaListe() } H.ciz() }
  else if (d.is === 'bolge') cekmeceAc();
  else if (d.is === 'cekmece') cekmece.close();
  else if (el.id === 'buyut') { history.pushState({ tam: 1 }, ''); tamEkran(true) }
  else if (el.id === 'kapat') history.back();
  else if (el.id === 'ben') konumAl().then(p => H.durak(null, p), m => H.kart(`<h2>Konum alınamadı</h2><p>${m}</p>`));
  else if (d.is === 'kapa') H.kart('');
  else if (d.is === 'konum') { el.textContent = 'Aranıyor…'; konumAl().then(() => D.s === 'yakin' && yonlen(), m => D.s === 'yakin' && (D.ben = null, haritaSakla(), yakinSayfasi(m))) }
  else if (d.is === 'buradayim') { el.textContent = 'Aranıyor…'; konumAl().then(p => { R.a = { ad: 'Konumum', yer: p }; if (D.s === 'rota') rotaSayfasi() }, m => { const s = bul('#sonuc'); if (s) s.innerHTML = `<p class="uyari">${m}</p>` }) }
  else if (d.is === 'degis') { [R.a, R.b] = [R.b, R.a]; rotaSayfasi() }
  else if (d.is === 'paylas') {
    if (navigator.share) navigator.share({ title: document.title, url: location.href }).catch(() => { });
    else navigator.clipboard?.writeText(location.href).then(() => { el.textContent = 'Bağlantı kopyalandı'; setTimeout(() => el.innerHTML = S.paylas, 1600) });
  }
}, true);
document.addEventListener('input', e => {
  if (e.target.id === 'ara') { D.ara = e.target.value; anaListe() }
  else if (e.target.dataset.uc) { R[e.target.dataset.uc] = null; oneri(e.target.dataset.uc, e.target.value) }
});
document.addEventListener('focusin', e => { if (e.target.dataset.uc) e.target.select() });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && mw.classList.contains('tam')) return history.back();
  if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
  const ilk = bul(e.target.dataset.uc ? '#oneri [data-uca]' : '#liste [data-git]'); if (e.target.dataset.uc && ilk) ilk.click(); else e.target.blur();
});
addEventListener('popstate', () => { if (mw.classList.contains('tam')) { H.kart(''); tamEkran(false) } });
addEventListener('hashchange', yonlen);
genis.addEventListener('change', yonlen);
let sonDk = '';
const tazele = () => {
  const n = simdi(); if (n.saat === sonDk) return; sonDk = n.saat;
  if (sayfa.contains(document.activeElement) && document.activeElement !== sayfa && document.activeElement.id !== 'ara') { if (bul('#saat')) bul('#saat').textContent = n.saat; if (D.s === 'hat') bul('#sira').innerHTML = siradaki(); return }
  if (D.s === 'ana') { bul('#saat').textContent = n.saat; anaListe() }
  else if (D.s === 'hat') { bul('#sira').innerHTML = siradaki(); bul('#tablo').innerHTML = tablo() }
  else if (D.s === 'durak') { const y = scrollY, k = sayfa.scrollTop; haritaSakla(); durakSayfasi(); haritaYerlestir(); scrollTo(0, y); sayfa.scrollTop = k }
};
setInterval(tazele, 5000); document.addEventListener('visibilitychange', () => document.hidden || tazele());

/* ================= harita ================= */
if (!window.L) { bul('#map').innerHTML = '<p class="uyari">Harita yüklenemedi. Saatler ve rota yine de çalışır; harita için sayfayı yenileyin.</p>'; H.kart = () => { } }
else {
  const RENK = {
    acik: { kara: '#ebece7', deniz: '#c3dbe4', yesil: '#d5e2c8', sanayi: '#e1e0da', yol: '#ffffff', yer: '#4d5257', su: '#2f6275', kilif: '#ffffff', sahil: '#0a66c2', dogu: '#2a7a2f', sanayi_: '#bf400d', bati: '#7638b0', hastane: '#c2185b', koy: '#5d5348' },
    koyu: { kara: '#212326', deniz: '#12191d', yesil: '#26302a', sanayi: '#292b2e', yol: '#3b3e42', yer: '#a9adae', su: '#7fa3b1', kilif: '#17181a', sahil: '#5aa9f0', dogu: '#62bd68', sanayi_: '#ff8b52', bati: '#b98cf0', hastane: '#ff72a5', koy: '#bfb09d' }
  };
  const el = bul('#map'), sakin = matchMedia('(prefers-reduced-motion:reduce)');
  let c = RENK.acik; const bolgeRengi = b => c[b === 'sanayi' ? 'sanayi_' : b];
  const map = L.map(el, { zoomControl: false, zoomSnap: .25, zoomDelta: .5, minZoom: 9, maxZoom: 18, maxBounds: [[39.75, 27.2], [40.8, 28.7]] }).setView([40.35, 27.97], 13);
  L.control.zoom({ position: 'bottomright', zoomInTitle: 'Yakınlaştır', zoomOutTitle: 'Uzaklaştır' }).addTo(map);
  map.attributionControl.setPrefix('').addAttribution('© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> katkıda bulunanları');
  map.createPane('zemin').style.zIndex = 250;
  const zemin = L.canvas({ pane: 'zemin', padding: .4 }), ust = L.canvas({ padding: .4, tolerance: 7 });
  const z = Object.fromEntries(['sea', 'isl', 'lake', 'green', 'ind', 'min', 'maj', 'hi'].map(k => [k, k === 'sea' ? geo.sea.map(r => r.map(coz)) : geo[k].map(coz)]));
  const alan = (g, renk) => L.polygon(g.map(r => Array.isArray(r[0][0]) ? r : [r]), { renderer: zemin, pane: 'zemin', stroke: false, fillOpacity: 1, fillColor: renk, interactive: false, smoothFactor: .7 });
  const yol = (g, renk) => L.polyline(g, { renderer: zemin, pane: 'zemin', color: renk, interactive: false, smoothFactor: .7, lineCap: 'butt' });
  const zk = L.layerGroup().addTo(map); let yollar = [];
  const zeminCiz = () => {
    c = koyuMu() ? RENK.koyu : RENK.acik; for (const k of ['kara', 'yer', 'su']) el.style.setProperty('--h-' + k, c[k]);
    zk.clearLayers(); [alan(z.sea, c.deniz), alan(z.isl, c.kara), alan(z.ind, c.sanayi), alan(z.green, c.yesil), alan(z.lake, c.deniz)].forEach(k => k.addTo(zk));
    yollar = [[yol(z.min, c.yol), .5, 13], [yol(z.maj, c.yol), .85, 0], [yol(z.hi, c.yol), 1.3, 0]]; yollar.forEach(([k]) => k.addTo(zk)); olcek();
  };
  const olcek = () => {
    const q = map.getZoom(), w = Math.min(15, 3 * 2 ** ((q - 14) * .7));
    yollar.forEach(([k, o, en]) => k.setStyle({ weight: Math.max(.8, w * o), opacity: q < en ? 0 : 1 }));
    for (const s of [11, 14, 16]) el.classList.toggle('z' + s, q >= s - .4);
  };
  // yer adları; ekranda üst üste binenler gizlenir
  const yazi = (ad, yer, sinif) => L.marker(yer, { interactive: false, keyboard: false, icon: L.divIcon({ className: 'yer ' + sinif, iconSize: [0, 0], html: `<span>${ad}</span>` }) }).addTo(map);
  yazi('Bandırma Körfezi', [40.371, 27.962], 'su'); yazi('Kuş Gölü', [40.19, 27.965], 'su');
  const adlar = geo.pl.map(([ad, a, b, k]) => ({ ad, k, m: yazi(ad, [a, b], k === 1 ? 'koy' : 'mah') }));
  const adAyikla = () => { const dolu = []; for (const a of adlar) { const p = map.latLngToContainerPoint(a.m.getLatLng()), y = a.ad.length * 4 + 5; const cakis = dolu.some(q => q.k === a.k && Math.abs(q.x - p.x) < q.y2 + y && Math.abs(q.y - p.y) < 21); if (!cakis) dolu.push({ k: a.k, x: p.x, y: p.y, y2: y }); a.m.getElement().hidden = cakis } };

  const g = L.layerGroup().addTo(map), benG = L.layerGroup().addTo(map); let etiketG = null, sinir = null, secili = null;
  H.ben = () => { benG.clearLayers(); if (D.ben) L.circleMarker(D.ben, { renderer: ust, radius: 9, color: '#fff', weight: 3, fillColor: '#17181a', fillOpacity: 1, interactive: false }).addTo(benG) };
  H.kart = ic => { const k = bul('#kart'); k.hidden = !ic; k.innerHTML = ic ? `<button class="kapa" data-is="kapa" aria-label="Kapat">${S.kapa}</button>${ic}` : ''; if (!ic && secili) { secili.remove(); secili = null } };
  const odak = (yer, buyutme) => map.setView(yer, Math.max(map.getZoom(), buyutme), { animate: !sakin.matches });
  H.durak = (y, yer) => {
    H.kart(''); odak(yer, 15.5); if (!y) return;
    secili = L.circleMarker(yer, { renderer: ust, radius: 11, color: '#17181a', weight: 4, fillColor: '#ffffff', fillOpacity: 1, interactive: false }).addTo(map);
    H.kart(`<h2>${kac(y.ad)}</h2>${nolar(y.hatlar)}<div class="dizi"><button class="dugme" data-git="${y.i}">Buraya git</button><button class="dugme bos" data-cik="${y.i}">Buradan git</button><a class="dugme bos" href="#durak/${y.uye[0].i}">Saatler</a></div>`);
  };
  const dokun = y => { if (D.s === 'rota' && genis.matches && !(R.a && R.b)) ucSec(R.a ? 'b' : 'a', y); else H.durak(y, y.yer) };
  const nokta = (yer, r, renk, dolgu) => L.circleMarker(yer, { renderer: ust, radius: r, color: renk, weight: r > 5 ? 3.5 : 1.5, fillColor: dolgu, fillOpacity: 1, interactive: false }).addTo(g);
  const dokunma = (yer, is) => L.circleMarker(yer, { renderer: ust, radius: 13, stroke: false, fillOpacity: 0, bubblingMouseEvents: false }).addTo(g).on('click', is);
  const hatCiz = (n, renk, w = 6, op = 1) => { if (op === 1) L.polyline(n, { renderer: ust, color: c.kilif, weight: w + 4, interactive: false }).addTo(g); return L.polyline(n, { renderer: ust, color: renk, weight: w, opacity: op, interactive: false }).addTo(g) };
  const et = (yer, metin, yon, ara) => L.tooltip({ permanent: true, direction: yon, offset: yon === 'top' ? [0, -9] : [yon === 'left' ? -11 : 11, 0], className: 'et' + (ara ? ' ara-et' : '') }).setLatLng(yer).setContent(kac(metin)).addTo(g);
  const gorunen = () => ['ana', 'harita'].includes(D.s) ? secimHatlari(D.bolge) : lines;
  let duraklarG = null;
  const genelCiz = () => {
    const l = gorunen();
    [...l].sort((a, b) => b.y[0].km - a.y[0].km).forEach(h => { const k = h.y.map(y => y.cizgi); hatCiz(k, bolgeRengi(h.b), 4); L.polyline(k, { renderer: ust, weight: 14, opacity: 0 }).addTo(g).on('click', () => git('hat/' + h.no)) });
    duraklarG = L.layerGroup(); yerler.filter(y => y.hatlar.some(h => l.includes(h))).forEach(y => { y.uye.forEach(d => L.circleMarker(d.yer, { renderer: ust, radius: 4, color: c.kilif === '#ffffff' ? '#17181a' : '#f3f3ef', weight: 1.5, fillColor: c.kilif, fillOpacity: 1, interactive: false }).addTo(duraklarG)); L.circleMarker(y.yer, { renderer: ust, radius: 13, stroke: false, fillOpacity: 0, bubblingMouseEvents: false }).addTo(duraklarG).on('click', () => dokun(y)) });
    etiketG = L.layerGroup().addTo(g); etiketler();
  };
  // hat numaraları: son duraklarda, çakışanlar aynı kutuda
  const etiketler = () => {
    if (duraklarG) map.getZoom() >= 13.75 ? duraklarG.addTo(g) : duraklarG.remove();
    if (!etiketG) return; etiketG.clearLayers(); const kume = [];
    for (const h of gorunen()) for (const s of h.b === 'hastane' ? [h.y[0].s[0], h.y[0].s.at(-1)] : [h.y[0].s.at(-1)]) {
      const yer = duraklar[s].yer, p = map.latLngToLayerPoint(yer), k = kume.find(k => Math.abs(k.p.x - p.x) < 62 && Math.abs(k.p.y - p.y) < 28);
      if (!k) kume.push({ p, yer, l: [h] }); else if (!k.l.includes(h)) k.l.push(h);
    }
    kume.forEach(k => L.marker(k.yer, { keyboard: false, icon: L.divIcon({ className: 'tabelacik', iconSize: null, iconAnchor: [-7, 10], html: `<div>${k.l.map(h => no(h)).join('')}</div>` }) }).addTo(etiketG));
  };
  const parca = b => { // binişten inişe hattın parçası
    const { y } = b, orta = m => { const k = Math.max(1, y.boy.findIndex(x => x >= m)), p = y.cizgi[k - 1], q = y.cizgi[k], t = Math.min(1, Math.max(0, (m - y.boy[k - 1]) / (y.boy[k] - y.boy[k - 1] || 1))); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t] };
    const m1 = y.a[b.i], m2 = Math.min(y.a[b.j], y.boy.at(-1)); return [orta(m1), ...y.cizgi.filter((_, k) => y.boy[k] > m1 && y.boy[k] < m2), orta(m2)];
  };
  const sigdir = () => { if (!el.clientHeight || !sinir) return; const kucuk = el.clientHeight < 260, ustu = bul('#bolge').hidden ? 0 : 40; map.fitBounds(sinir, { paddingTopLeft: kucuk ? [26, 26] : [44, 50 + ustu], paddingBottomRight: kucuk ? [26, 26] : [44, 50], maxZoom: 16, animate: false }) };
  const kapsa = l => L.latLngBounds(l.flat());
  const SEHIR = kapsa(lines.filter(h => h.b !== 'koy' && ![19, 27].includes(h.no)).flatMap(h => h.y.map(y => y.cizgi)));
  H.ciz = () => {
    g.clearLayers(); etiketG = duraklarG = null; H.kart('');
    bul('#bolge').hidden = !['ana', 'harita'].includes(D.s);
    bul('#bolge').innerHTML = ucDugme(secimAdi(D.bolge));
    const v = D.s === 'rota' && R.sonuc[R.i];
    if (D.s === 'hat') {
      const y = D.h.y[D.yon], renk = bolgeRengi(D.h.b), son = y.s.length - 1, orta = (y.cizgi[0][1] + y.cizgi.at(-1)[1]) / 2;
      hatCiz(D.h.y[1 - D.yon].cizgi, renk, 4, .35); hatCiz(y.cizgi, renk);
      y.s.forEach((s, i) => { const d = duraklar[s], uc = i === 0 || i === son; nokta(d.yer, uc ? 9 : 5.5, renk, c.kilif); et(d.yer, d.ad, (uc ? d.yer[1] > orta : i % 2) ? 'left' : 'right', !uc); dokunma(d.yer, () => H.durak(d.ait, d.yer)) });
      sinir = kapsa(D.h.y.map(y => y.cizgi));
    } else if (v) {
      let bas = R.a.yer; sinir = L.latLngBounds([R.a.yer, R.b.yer]); const orta = (R.a.yer[1] + R.b.yer[1]) / 2, yuru = (p, q) => L.polyline([p, q], { renderer: ust, color: c.yer, weight: 4, dashArray: '1 8', lineCap: 'round', interactive: false }).addTo(g);
      v.bin.forEach((b, i) => {
        const n = parca(b), p = duraklar[b.y.s[b.i]], q = duraklar[b.y.s[b.j]], renk = bolgeRengi(b.y.h.b); yuru(bas, p.yer); hatCiz(n, renk); n.forEach(x => sinir.extend(x)); nokta(p.yer, 8, renk, c.kilif); nokta(q.yer, 8, renk, c.kilif);
        if (!i) et(p.yer, 'Bin: ' + p.ad, p.yer[1] > orta ? 'left' : 'right'); et(q.yer, (i < v.bin.length - 1 ? 'Aktarma: ' : 'İn: ') + q.ad, i < v.bin.length - 1 ? 'top' : q.yer[1] > orta ? 'left' : 'right'); bas = q.yer;
      }); yuru(bas, R.b.yer);
    } else {
      genelCiz(); const uc = D.s === 'rota' && (R.a || R.b), tek = D.bolge && ['ana', 'harita'].includes(D.s);
      sinir = D.s === 'durak' ? L.latLng(D.yer.yer).toBounds(600) : D.s === 'yakin' && D.ben ? L.latLng(D.ben).toBounds(1300) : uc ? L.latLng(uc.yer).toBounds(1500) : tek ? kapsa(gorunen().filter(h => D.bolge === 'koy' || h.b !== 'koy').flatMap(h => h.y.map(y => y.cizgi))) : SEHIR;
      if (D.s === 'durak') { nokta(D.yer.yer, 10, '#17181a', '#ffffff'); et(D.yer.yer, D.yer.ad, 'top') }
      if (uc) { nokta(uc.yer, 10, '#17181a', '#ffffff'); et(uc.yer, uc.ad, 'top') }
    }
    sigdir();
  };
  H.boyut = () => map.invalidateSize({ animate: false });
  H.tema = () => { zeminCiz(); H.ciz() };
  map.on('zoomend', () => { olcek(); etiketler(); adAyikla() });
  new ResizeObserver(() => { H.boyut(); if (el.clientHeight) sigdir() }).observe(el);
  matchMedia('(prefers-color-scheme:dark)').addEventListener('change', H.tema);
  zeminCiz(); adAyikla();
}

yonlen();
if ('serviceWorker' in navigator && self === top && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
})();

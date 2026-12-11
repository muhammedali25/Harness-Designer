/* Üretici kataloglarının gövde tablolarından somut JST seçenekleri.
 * Kaynak kontrolü: 2026-09-09. Kablo ucu gövdeleri; kontak/header ayrı parçadır.
 * Akım, kütle veya sipariş renk eki tahmin edilmez. Genel aileler korunur. */
(function () {
  const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
  const pad=n=>String(n).padStart(2,'0');
  const series=[
    {family:'PH',pitch:2,counts:range(2,16),pn:n=>'PHR-'+n,pdf:'ePH.pdf'},
    {family:'XH',pitch:2.5,counts:range(1,16).concat(20),pn:n=>'XHP-'+n,pdf:'eXH.pdf'},
    {family:'ZH',pitch:1.5,counts:range(2,13),pn:n=>'ZHR-'+n,pdf:'eZH.pdf'},
    {family:'GH',pitch:1.25,counts:range(2,15),pn:n=>'GHR-'+pad(n)+'V-S',pdf:'eGH.pdf'},
    {family:'GH — Anahtar A',pitch:1.25,counts:[2,4,5],pn:n=>'GHR-'+pad(n)+'V-2P',pdf:'eGH.pdf'},
    {family:'GH — Anahtar B',pitch:1.25,counts:[2,4,5],pn:n=>'GHR-'+pad(n)+'V-3HD',pdf:'eGH.pdf'},
    {family:'VH',pitch:3.96,counts:range(2,11),pn:n=>'VHR-'+n+'N',pdf:'eVH.pdf'},
    {family:'VH — M gövde',pitch:3.96,counts:[2,3,4,5,6,7,9],pn:n=>'VHR-'+n+'M',pdf:'eVH.pdf'},
    {family:'VH — Retainer uyumlu',pitch:3.96,counts:[2,3,5,7,8,9],pn:n=>'VHRR-'+n+'N',pdf:'eVH.pdf'},
    {family:'PA',pitch:2,counts:range(2,16),pn:n=>'PAP-'+pad(n)+'V-S',pdf:'ePA-F.pdf'}
  ];
  window.HLibraryExpanded=series.flatMap(s=>s.counts.map(n=>({
    id:'jst-'+s.pn(n).toLowerCase(),name:'JST '+s.pn(n)+' · '+n+' pin kablo gövdesi',
    family:'JST '+s.family,category:'rect-crimp',manufacturer:'JST',partPattern:s.pn(n),
    symbol:'rect-housing',faceLayout:'row',gender:'socket',mountType:'inline',
    shell:{present:false,groundable:false},numbering:{scheme:'numeric',order:'row'},
    defaultBoot:'none',defaultBackshell:'none',commonPinCounts:[n],fixedPinCount:n,
    pitchMm:s.pitch,massG:null,ehsimStockNo:null,
    source:'https://www.jst-mfg.com/product/pdf/eng/'+s.pdf,
    sourceCheckedAt:'2026-11-06',checkedFields:['partPattern','commonPinCounts','pitchMm'],verified:false,
    note:'Üretici gövde tablosunda listelenen parça; '+s.pitch+' mm adım. Kontaklar ve kart karşılığı ayrı sipariş edilir. '+
      'Yüz çizimi şematiktir; ilk pin ve kilit yönünü üretici çizimiyle kontrol edin. Kütle ve akım sınırı bu kayıtta belirtilmemiştir.'
  })));
})();

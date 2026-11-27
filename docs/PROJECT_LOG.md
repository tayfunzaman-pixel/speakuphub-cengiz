# CENGİZ SpeakUpHub — Proje Günlüğü

## cz-update-1: ilk kurulum (24.11.2026)
Tayfun 24.11.2026: Cengiz Holding için ComplyHub II SpeakUpHub modülünün çok daha basit bir sürümü; ayrı klasör "CENGİZ SpeakUpHub"; mobil uyumlu web uygulaması.

Kararlar (Tayfun):
- Kod tabanı: ComplyHub II'den sadeleştirilmiş çatal. Altyapı aynen alındı (auth.js, evidence.js, store, server/local.js, worker.js, app.css, core.js); SpeakUpHub mantığı yeniden ve sade yazıldı. ComplyHub II'nin speakup.js'i soruşturma, korumalı kanal, mühür, analiz gibi modüllere bağlı olduğu için doğrudan kopyalanamadı.
- Kapsam: halka açık bildirim + takip anahtarı + anonim iki yönlü yazışma; basit vaka masası.
- ComplAInce Assistant yok; müşteri isterse sonra eklenir (README → "Adding the assistant later").
- Erişim: yalnızca holding uyum ekibi; şirket bildirimdeki bir alan.
- İhlal türleri: grup geneli tek liste (31 tür, enerji, elektrik ticareti, madencilik, metal, inşaat). TASLAK, Tayfun onayı bekliyor.
- Dil: TR + EN.
- Grup şirketleri (client.config.js): Cengiz Holding, Cengiz Enerji, Cengiz Elektrik Toptan Satış, Cenal Elektrik Üretim, Cengiz İnşaat, Eti Bakır, Eti Alüminyum, Truva Bakır, Anagold Madencilik, Çayeli Bakır İşletmeleri.

Yapılan:
- Bildirimci ekranları ComplyHub II safechannel.js'ten uyarlandı: şirket sorusu eklendi; ilişki seçenekleri grup çalışanı / taşeron / tedarikçi / yöre halkı / diğer; mühürlü ve korumalı kanal soruları çıkarıldı.
- Vaka sayfası:
  - bildirimin aslı (değiştirilemez, parmak izli)
  - "Aslını okudum" kaydı (sınıflandırma ve kapatma için şart)
  - tür, aciliyet (türün seviyesinin altına inemez), şirket düzeltmesi (bildirimcinin seçimi korunur, düzeltme `companyFixed` alanında), sorumlu, aşama
  - alındı bildirimi
  - yazışma
  - numaralı iç notlar
  - delil
  - bütünlük doğrulama
  - gerekçeli kapatma (sonuç, iç gerekçe, bildirimciye mesaj)
- Gizli bildirimcinin adını yalnızca Uyum Sorumlusu görür; Uyum Uzmanı ••• görür.
- Kullanıcılar ve Denetim İzi (hash zinciri) ekranları; demo sıfırlama.
- Mobil: 760 px altında yan menü üstte yatay çubuk; vaka masası tablo yerine kart; vaka sayfası tek sütun; sayı kutuları 2 sütun; girişler 16 px (iOS yakınlaştırmasın); takip anahtarı tek satır.
- Port 8788 (ComplyHub II 8787 ile birlikte çalışabilir). Başlat/Durdur komut dosyaları.

Test:
- API 47/47: bildirim, dosya, yazışma, misilleme bağı, okuma şartı, aciliyet tabanı, şirket düzeltmesi, alındı, not, delil, bütünlük, kapatma, kapalı vakanın kilitlenmesi, bildirimci görünümü, gizli ad, yetkiler, kullanıcı ekleme, son Uyum Sorumlusu koruması, şifreli giriş.
- Tarayıcı: 375 px telefon boyutunda tam bildirim akışı; giriş, vaka masası, vaka sayfası, sınıflandırma, alındı bildirimi; masaüstü görünüm; konsol hatası yok; yatay kaydırma yok.

Açık işler:
1. İhlal listesinin onayı (violations.js, TASLAK).
2. ~~Uyum ekibi veya üst yönetim hakkındaki bildirimler~~ → cz-update-2'de yapıldı.
3. Canlıya çıkmadan önce:
   - `demoMode: false`, ADMIN_EMAIL ve ADMIN_PASSWORD
   - Cloudflare loglarında IP adresi tutulmamalı
   - dosyalar R2'ye taşınmalı
   - yetkili tarafı için güçlü şifre veya Access
4. Müşteri isterse ComplAInce Assistant.
5. Bildirimci metinleri ComplyHub II'den alındı ("DileGetirmeMerkezi" adı dahil); Cengiz için marka ve ad tercihi Tayfun'a sorulmalı.

## cz-update-2: mühürlü vaka ve korumalı kanal (24.11.2026)
Tayfun 24.11.2026 ("Add it now"): üst yönetim veya uyum ekibi hakkındaki bildirimler ayrı yoldan gitsin. ComplyHub II'deki karar sadeleştirildi.

- Mühürlü: bildirimci olaya Genel Müdür, üst yönetim veya Yönetim Kurulu üyesinin dahil olduğunu söylerse vaka mühürlenir. Yalnızca Uyum Sorumlusu (cco) görür, Uyum Uzmanı görmez. Numara WB-.
- Korumalı kanal: bildirimci "Bildiriminiz Uyum Sorumlusu veya uyum ekibi hakkında mı?" sorusuna "Evet" derse ya da metinde aktif bir uyum ekibi üyesinin tam adı geçerse (düz metin eşleşmesi, yapay zekâ yok) vaka korumalı kanala gider.
  - Numara KK-001… (WB sırasında boşluk bırakmaz).
  - Yalnızca yeni rol `board` (Yönetim Kurulu Temsilcisi) görür.
  - Uyum birimi liste, sayı, ayrıntı ya da 404 dışında bir iz görmez.
  - Denetim izinde yalnızca nötr "Korumalı kanal · protected.event" kaydı kalır (vaka numarası yok, ayrıntı yok, hash).
  - Vakanın kendi kaydı `protectedLog` koleksiyonunda tutulur.
- Bağlı misilleme bildirimi asıl bildirimin yolunu izler.
- Gizli bildirimcinin adını korumalı kanalda Uyum Sorumlusu yerine alıcı görür.
- Sorumlu atama: korumalı vakada yalnızca board, mühürlü vakada yalnızca cco, diğerlerinde uyum ekibi.
- Güvence: board hesabı uygulamadan eklenemez, değiştirilemez, şifresi atanamaz, pasifleştirilemez (API 403 `board_locked`). Hesap sunucu ayarından (BOARD_EMAIL, BOARD_PASSWORD, BOARD_NAME) ya da demoda seed'den gelir. Böylece uyum birimi kendisi hakkındaki bildirimlere erişim veremez.
- `aboutFunction` bildirimin aslına (parmak izi alanları) eklendi.
- Demo: Kemal Ersoy (KURGUSAL, Denetim Komitesi Başkanı, board); mühürlü WB-005 (anahtar WB-2026-DEMO-KEYE-EEEE); korumalı KK-001 (anahtar WB-2026-DEMO-KEYF-FFFF).

Test:
- API 67/67. Yeni 20 test: Uyum Uzmanı ve Uyum Sorumlusu korumalı vakayı listede ve doğrudan adreste göremez; Uyum Uzmanı mühürlüyü göremez; denetim izinde KK numarası geçmez; board hesabı uyum biriminden değiştirilemez ve oluşturulamaz; board yalnızca korumalıları görür; ad eşleşmesi ve misilleme bağı korumalıya gider; board gizli adı görür, sınıflandırır, sahiplenir; Uyum Uzmanı korumalı vakaya atanamaz; korumalı kayıt ayrı tutulur.
- Tarayıcı, telefon boyutu: board vaka masası (yalnızca KK-001 ve açıklama), Uyum Sorumlusu mühürlü vaka sayfası (uyarı bandı ve rozet).

Açık:
- Board alıcısının kim olacağı Cengiz Holding Yönetim Kurulunca belirlenmeli; yedek alıcı yok (ComplyHub II'deki komite sırası bu sürümde yok).
- Alıcının kendisi bildirimde adı geçen kişiyse bir sonraki kişiye geçiş yok.

## cz-update-3: Cengiz logosu, renkler, iki kullanıcı (24.11.2026)
Tayfun 24.11.2026:
- Cengiz Holding logosu (`CENGIZ_HOLDING_LOGO.png`, kökte) giriş sayfasında. Kopyası `public/img/cengiz-logo.png`.
- Vurgu renkleri: açık temada koyu mavi #00416E, koyu temada açık mavi #14A8D5. Logo koyu temada CSS maskesiyle tamamen açık mavi çizilir. `theme-color` #00416E. Kurallar app.css sonunda (cz-update-3 bloğu).
- Yalnızca iki kullanıcı: Burçe Demirdağ (Etik ve Uyum Yöneticisi, rol `cco`) ve Jane Doe (Hukuk Müşaviri, yeni rol `legal`). Demo Uyum Uzmanları ve Yönetim Kurulu Temsilcisi kaldırıldı; `board` rolü kaldırıldı.
- Jane'in yetkisi (Tayfun seçti: "Both"): vakalarda Burçe ile birlikte çalışır (olağan ve mühürlü) ve korumalı kanalı alır. İzinler:
  - cco: cases, sealed, admin
  - legal: cases, sealed, boardcases
  - co: cases (sonra eklenebilir)
- Güvence: `boardcases` izni olan hesap Kullanıcılar sayfasından değiştirilemez (403 `board_locked`); sunucu ayarından gelir (LEGAL_EMAIL, LEGAL_PASSWORD, LEGAL_NAME). Böylece Burçe, Jane'in şifresini atayıp kendisi hakkındaki bildirimleri okuyamaz.
- Yeni kural: bildirimde tam adı geçen personel o vakayı göremez (`excluded`). Burçe'nin adı geçerse vaka korumalı kanala gider (yalnızca Jane). Jane'in adı geçerse vaka olağan kalır ama Jane'den gizlenir (yalnızca Burçe).
- Metinler: TR'de "Uyum Sorumlusu" → "Etik ve Uyum Yöneticisi", EN'de "Chief Compliance Officer" → "Ethics and Compliance Manager". Korumalı kanal metinleri artık "Hukuk Müşaviri"ne gittiğini söylüyor.

Test:
- API 67/67. Yeni testler: Burçe korumalıyı göremez; Jane korumalı, mühürlü ve olağanı görür; Burçe'nin adı → korumalı; Jane'in adı geçen bildirim Jane'den gizli; Burçe Jane'in hesabını değiştiremez, pasifleştiremez, `legal` rolü veremez; Burçe korumalı vakaya atanamaz.
- Tarayıcı: giriş sayfası açık ve koyu tema (logo ve renkler), demo girişte yalnızca iki kullanıcı, Jane'in vaka masası.

Not:
- ch-writing-standards "Uyum Yöneticisi"ni yasaklıyor; ancak "Etik ve Uyum Yöneticisi" Cengiz'in kendi unvanı olduğu için yalnızca bu müşteride kullanıldı.
- Hukuk Müşavirinin hem vakaları yürütüp hem korumalı kanalı alması ayrımı zayıflatır (Tayfun bilerek seçti). Uyum ile birlikte çalıştığı konulardaki şikâyetler ona gidebilir; müşteriye anlatılmalı.

## cz-update-4: EBRD ve IFC eksikleri (25.11.2026)
Tayfun 25.11.2026: EBRD ve IFC'nin şikâyet mekanizmalarından beklentileri tabloya döküldü (`docs/EBRD-IFC-Uyum-Tablosu.html`; kaynak: IFC PS1 ve PS2 2012, EBRD ESP 2024 ESR 2 ve ESR 10, EBRD PR2 rehberi 2023). Karşılanmayan üç madde eklendi ("Yes, add them").

- Başka kanaldan gelen bildirim (`#/intake`, `POST /cases/intake`):
  - Yetkili, telefon, yüz yüze, e-posta, mektup, kutu, yönetici ya da İK aracılığıyla gelen bildirimi kaydeder.
  - `channel`, `receivedOn` ve `intakeBy` tutulur. `channel` ve `receivedOn` parmak izine dahildir; eski vakaların parmak izi değişmez.
  - Süreler `receivedOn`dan işler. Mühürlü, korumalı kanal ve adı geçen kişi kuralları aynen uygulanır.
  - Takip anahtarı yetkiliye bir kez gösterilir. Kaydı yapan kişi vakayı göremiyorsa (korumalı kanal ya da adı geçiyor) yalnızca anahtar ve bilgi notu görür.
- İtiraz (`POST /public/speakup/appeal`):
  - Kapanıştan sonraki 30 gün içinde, bir kez.
  - Vaka "Ön değerlendirmede" aşamasına döner. İlk karar `prevClosure`, itiraz `appeal` alanında tutulur; itiraz mesajı işaretlenir.
  - İlk kararı veren kişi itirazı sonuçlandıramaz (403 `appeal_same`); vakayı görebilecek başka kimse yoksa sonuçlandırabilir.
  - İtiraz kararı için süre 30 gündür (`appeal` / `appealLate`). Kapanışlarda artık `closedById` tutulur.
- Raporlar (`#/reports`, `GET /reports`):
  - Satırlarda ad, iletişim, yer ve bildirim metni yoktur; yalnızca kullanıcının görebildiği vakalar gelir.
  - Dönem filtresi, sayı kutuları ve 7 dağılım var. Sayfa yazdırılabilir; CSV indirilebilir. Görüntüleme denetim izine yazılır.
- Bildirimde bulunanın "Haklarınız" bölümüne "yasal yollar açıktır" notu eklendi.
- Teklif (aynı gün):
  - Kapaktaki Cengiz logosu ve son sayfadaki kaşe ve imza kaldırıldı; kaşe ve imza yalnızca mektupta.
  - Compliance House adresi kaldırıldı.
  - Hitap "Sayın Demirdağ,".
  - Mobil uygulama vurgusu eklendi.
  - Bu kurallar `~/Documents/Compliance House Teklif Formatı/` şablonunda da var.

Test:
- API 93/93. Yeni 26 test: itiraz akışı, ilk kararı verenin engellenmesi, ikinci itirazın reddi, demo D vakasında itiraz hakkı, başka kanaldan kayıt (zorunlu alanlar, kanal ve tarih, süreler, bütünlük, takip anahtarı, korumalı kanala yönlendirme), raporlarda kişisel veri olmaması, korumalı vakaların yalnızca Hukuk Müşavirinde görünmesi.
- Tarayıcıda denendi: telefonla gelen bildirimin kaydı ve vaka sayfası, Raporlar sayfası, demo D anahtarıyla itiraz ekranı. Konsolda hata yok.

Uygulamaya geçmek için: SpeakUpHub Durdur, sonra Başlat; tarayıcıda Cmd+Shift+R. Demo sıfırlaması gerekmez.


## cz-update-5: şirket seçimi butonlarla, sektöre göre (27.11.2026)
Tayfun 27.11.2026: bildirim formunda şirket seçimi açılır liste yerine buton olsun; butonlar sektöre göre gruplansın; sektörler arasında dikey ayırıcı.

- `client.config.js`: `sectors` sırası (holding, energy, construction, mining) ve her şirkete `sector`. Gruplama:
  - Holding: Cengiz Holding
  - Enerji: Cengiz Enerji, Cengiz Elektrik Toptan Satış, Cenal Elektrik Üretim
  - İnşaat: Cengiz İnşaat
  - Madencilik ve Metal: Eti Bakır, Eti Alüminyum, Truva Bakır, Anagold Madencilik, Çayeli Bakır İşletmeleri
  Sektörü olmayan şirket "Diğer" grubunda en sona düşer.
- `/bootstrap` artık `sectors` da gönderiyor. i18n: `su.sec.*` (TR/EN).
- Bildirim formu (report.js): şirketler çip buton; sektör başlığı; masaüstünde sütunlar arasında dikey çizgi; 760 px altında gruplar alt alta, aralarında yatay çizgi. "Bilmiyorum / birden fazla" grupların altında ayrı buton.
- Yetkili tarafı (başka kanaldan kayıt, vaka sayfasında şirket düzeltmesi): açılır liste kaldı, sektör başlıklarıyla gruplandı (`companyOptions` core.js).
- Sunucu tarafında veri biçimi değişmedi; demo sıfırlaması gerekmez.

Test: tarayıcıda masaüstü açık/koyu tema ve 375 px telefon; seçim işaretleniyor, konsol hatası yok, yatay kaydırma yok; Eti Alüminyum seçili bildirim gönderildi (200); yetkili listesinde 4 grup.

Not (27.11.2026): Başlat çalışmıyordu — iCloud uygulama dosyalarını yalnızca buluta almıştı (EDEADLK). Dosyalar indirildi; klasör için Finder'da "İndirilmiş Olarak Tut" önerildi.

## cz-update-6: şirket adları, eşit butonlar (27.11.2026)
Tayfun 27.11.2026:
- Bildirim formundaki "Bilmiyorum / birden fazla" butonu ve altındaki yardım satırı kaldırıldı; bildirimci bir şirket seçmek zorunda. Yetkili tarafındaki listelerde (başka kanaldan kayıt, şirket düzeltmesi) bu seçenek duruyor; sunucu `unsure` değerini kabul etmeye devam ediyor (eski vakalar ve yetkili kaydı için).
- Şirketlerin tam unvanları `client.config.js`'e yazıldı (Cengiz Holding A.Ş., Cengiz Enerji Sanayii ve Ticaret A.Ş., Cenal Elektrik Üretim A.Ş., Cengiz Elektrik Toptan Satış A.Ş., Cengiz İnşaat Sanayi ve Ticaret A.Ş., Eti Bakır A.Ş., Eti Alüminyum A.Ş., Truva Bakır Maden İşletmeleri A.Ş., Anagold Madencilik Sanayi ve Ticaret A.Ş., Çayeli Bakır İşletmeleri A.Ş.). Kimlikler (id) değişmedi; eski vakalar yeni adla görünür.
- Butonlar: her satırda bir şirket; tüm butonlar aynı genişlik ve yükseklik (masaüstünde eşit sütunlar, 54 px; telefonda tam genişlik, 44 px); uzun ad iki satıra kırılır.

Test: masaüstü açık/koyu, 375 px telefon; seçim çalışıyor, konsol hatası yok, yatay kaydırma yok.

## cz-update-7: 112 uyarısı kutuda, şirket seçiminin altında (27.11.2026)
Tayfun 27.11.2026: bildirim formundaki "Can güvenliği için acil bir tehlike varsa bu formu beklemeyin; 112'yi arayın." uyarısı büyütüldü (16 px, kalın), kırmızı çerçeveli ve %50 şeffaf kırmızı zeminli kutuya alındı (`.emergency-box`), uyarı ikonu eklendi. Yeri: şirket butonlarının hemen altı (önceden açıklama alanının altındaydı). Koyu temada yazı beyaz. "Bildirmeden önce" penceresindeki aynı uyarı değişmedi.
Test: masaüstü açık/koyu, 375 px telefon; konsol hatası yok, yatay kaydırma yok.

## cz-update-8: 112 uyarısı metni (27.11.2026)
Tayfun 27.11.2026: "Can güvenliği için acil bir tehlike…" → "Can güvenliği gibi acil bir tehlike varsa bu formu beklemeyin; 112’yi arayın." EN aynı anlama getirildi: "If there is an emergency such as a danger to life, do not wait for this form: call 112." Metin hem formdaki kutuda hem "Bildirmeden önce" penceresinde değişti.

## cz-update-9: 112 kutusunda beyaz yazı (27.11.2026)
Tayfun 27.11.2026: açık temada da yazı beyaz (deneme). Geri almak için `.emergency-box` içinde color: #1f1f1f.

## cz-update-10: 112 kutusu zemini %85 dolu (27.11.2026)
Tayfun 27.11.2026: şeffaflık azaltıldı (rgba .5 → .85); beyaz yazı okunur hâle geldi.

## cz-update-11: bildirim formu soruları müşteri talebine göre (27.11.2026)
Müşteri talebi (Tayfun 27.11.2026), sıra bu şekilde:
1. Bildirim konusu olay hangi Şirketimizde gerçekleşmiştir? (butonlar; altında 112 kutusu)
2. … hangi tesis/santral/işletmede gerçekleşmiştir? — metin alanı (`location`, 200 karakter)
3. … ne zaman gerçekleşti veya ne zaman başladı? — tarih (`incidentDate`); "Günün hangi saatinde" yanında kaldı
4. … devam ediyor mu? — Evet / Hayır / Bilmiyorum (`ongoing`: yes/no/unsure). Eski değerler (once/ongoing/repeated) sunucuda hâlâ geçerli, eski vakalar etiketleriyle görünür. Misilleme formu da aynı üç seçeneğe geçti.
5. … ilgili kişi veya kişiler kimlerdir? — yeni alan `involved` (1000 karakter), yardım: "Biliyorsanız, ilgili kişilerin isimlerini ve görevlerini belirtebilirsiniz."
6. Lütfen bildiriminizi ayrıntılı olarak açıklayınız: * — altında kalın açıklama (olayın ne olduğu, nasıl gerçekleştiği, bildirim nedeni; anonimlik uyarısı). Eski yer tutucu metin kaldırıldı.
Ardından değişmeden: üst yönetici sorusu, uyum birimi sorusu, etkilenen kişi sayısı, dosyalar.

- `involved` bildirimin aslına (parmak izi) dahil; yalnızca bu alanı taşıyan yeni vakalarda, eski vakaların parmak izi değişmez.
- `involved` içinde tam adı geçen personel de vakadan dışlanır (Burçe → korumalı kanal; Jane → gizlenir).
- Vaka sayfasında "İlgili kişiler", başka kanaldan kayıtta "İlgili kişiler" alanı eklendi. Kısa etiketler: Tesis / santral / işletme; Olay tarihi / başlangıcı; Devam ediyor mu?
- Şirket sorusunun metni de müşteri ifadesine çevrildi. EN karşılıkları eklendi.

Test: API — eski 7 demo vakanın parmak izi tutuyor; yeni vaka `involved`, `ongoing: yes`, tesis kaydediliyor, parmak izi tutuyor; "Jane Doe" ilgili kişilerde → Jane listede yok, doğrudan adreste 404. Tarayıcı: masaüstü ve 375 px telefon, tam akış, özet ekranında "İlgili kişiler" ve "Devam ediyor mu?: Evet"; konsol hatası yok, yatay kaydırma yok.

## cz-update-12: tarih ve saat kutuları hizalı (27.11.2026)
Tayfun: kutuları hizala. Izgaraya `g-end` (alta hizalı), iki kutu da 48 px yükseklik. Telefonda alt alta, etkisi yok.

## Satışa hazırlık — Faz 0 kararları (27.11.2026)
Süreç belgesi: "CENGİZ SpeakUpHub — Satışa Hazırlık Süreci" (Claude Docs). Roller: Tayfun product owner, Claude yazılım mühendisi.
Tayfun kararları:
1. Ürün yalnızca Cengiz için (tek müşteri, tek kurulum; çok müşterili mimari yok).
2. Cloudflare hesabı ve alan adı Compliance House üzerinde.
3. Alan adı: CengizSpeakUpHub (uzantı bekleniyor; öneri cengizspeakuphub.com). Deneme: test.<alanadı>.
Açık: Cengiz adının alan adında kullanımı için Cengiz Holding yazılı onayı; GitHub hesabı.

## Alan adı kararı (27.11.2026)
Tayfun: CengizSpeakUpHub yerine Compliance House adına bir SpeakUpHub alan adı alınacak; müşteriler alt adres alır. Cengiz: `cengiz.speakuphub.<uzantı>`, deneme `cengiz-test.speakuphub.<uzantı>` (Cloudflare ücretsiz sertifikası tek seviye alt adresi kapsar). Uzantı uygunluğa göre (.com doluysa .app/.io/.net); almadan önce TÜRKPATENT/USPTO marka araması (SpeakerHub benzerliği).
Cengiz logosu Platform’da kalır (Sözleşme md. 3 "marka uyarlaması"). Ek protokole gerek yok; hazırlanan "Ek Protokol No. 1" taslağı kullanılmayacak. Her müşteri ayrı kurulum (Worker + D1 + R2); ortak olan yalnızca alan adı. Bildirim e-postaları tek gönderici adresten (ör. bildirim@speakuphub.<uzantı>).

## YAPILACAK (unutma) — Destek ajanı ve merkezi destek paneli · v1.1 (27.11.2026)
Tayfun 27.11.2026: personel kısıtlı; müşteri teknik sorun yaşayıp bilet açtığında süreci yönetecek bir ajan her ürün paketinde olsun (Anthropic API ile). "Mutlaka proje notlarına ekle, geri dönüp kurmayı unutmayalım."

Karar ve kapsam:
- Zamanlama: Cengiz v1'e yalnızca basit destek formu + e-posta bildirimi. Ajan ve merkezi panel canlıya çıkıştan sonra v1.1.
- Ortak modül: bir kez yazılır; SpeakUpHub, ComplyHub II ve sonraki ürünlere takılır.
- Ajan (birinci hat): kılavuzdan kullanım soruları; sınıflandırma (kullanıcı hatası / ayar / gerçek hata); teknik bilgiyi kendisi toplar (sürüm, sayfa, tarayıcı, hata kodu, saat); sistem durumuna bakar; bilet açar, önceliklendirir; acilde Tayfun'a e-posta/telefon bildirimi; müşteriyi bilgilendirir; "insana aktar" her zaman var; yapay zekâ olduğu açıkça söylenir.
- Yapmaz: canlıda kod/veri değişikliği (düzeltme normal döngüyle: Mac → deneme → canlı; ajan hatayı tekrar üretilebilir biçimde yazar), hesap/şifre/yetki işlemi.
- SpeakUpHub kırmızı çizgi: vaka içeriği, bildirim metni, bildirimci bilgisi ajana asla gitmez; yalnızca teknik bilgi (Sözleşme md. 8.3). Destek düğmesi yalnızca yetkili tarafta; bildirimci sayfasında yapay zekâ yok. Ekran görüntüsü eki: kapalı ya da gönderim öncesi uyarı.
- Merkezi destek paneli (Compliance House): tüm müşterilerin biletleri, durum, SLA.
- Otomatik sağlık kontrolü: sorunu müşteriden önce yakalayıp bildirir.
- Hukuk: Claude API yurt dışında → KVKK yurt dışı aktarım; Sözleşme md. 9 onayı destek ajanını da kapsayacak şekilde genişletilmeli; Anthropic kurumsal koşulları ve zero data retention avukatla kontrol edilecek.

## Alan adı: speakuphub.online (27.11.2026)
Tayfun (PO) kararı: speakuphub.online. Cengiz: cengiz.speakuphub.online, deneme: cengiz-test.speakuphub.online.
Claude notu: .online e-posta itibarı zayıf → bildirim e-postaları compliancehouse.net üzerinden bir göndericiyle (ör. bildirim@compliancehouse.net) gönderilecek; SPF/DKIM/DMARC ayarlanacak. Yenileme fiyatı alım öncesi kontrol edilecek.

## Alan adı güncellendi: speakuphub.app (27.11.2026)
Tayfun (PO): .online yerine speakuphub.app. Cengiz: cengiz.speakuphub.app, deneme: cengiz-test.speakuphub.app. .app tüm alan adında HTTPS zorunlu (HSTS preload) — Cloudflare ile sorun yok. Bildirim e-postaları bu alan adından gönderilebilir (ör. bildirim@speakuphub.app); SPF/DKIM/DMARC ayarlanacak. Önceki .online kararı geçersiz.

- 27.11.2026 17:18: speakuphub.app Compliance House Cloudflare hesabında kaydedildi (Faz 0 · Adım 2 tamam).
- 27.11.2026 17:29: R2 etkin (bucket yok; AB bölgesinde wrangler ile oluşturulacak). Workers Paid: Tayfun yükseltti (teyit bekleniyor). Cloudflare Paid planı e-posta gönderimini içeriyor → bildirimler Cloudflare Email ile.
- 27.11.2026 17:38: Workers Paid planı teyit edildi (Faz 0 · Adım 3 tamam).
- 27.11.2026 17:41: proje klasörü iCloud dışına taşındı: ~/CENGİZ SpeakUpHub (Faz 0 · Adım 5 tamam). wrangler login yapıldı (Adım 6). Not: ilk wrangler kurulumu yanlışlıkla ana klasöre gitti (~/node_modules, ~/package.json, ~/package-lock.json) — zararsız, sonra temizlenebilir.
- 27.11.2026 17:44: Cloudflare kaynakları oluşturuldu, hepsi AB (jurisdiction eu, Cloudflare API ile teyit): D1 speakuphub-cengiz-test (666996a7-…), D1 speakuphub-cengiz (e82ba111-…), R2 speakuphub-cengiz-test-files, R2 speakuphub-cengiz-files. wrangler.toml iki ortamla güncellendi (test, production; DB ve FILES bağları; alan adları cengiz-test/cengiz.speakuphub.app). Henüz yayın yapılmadı. Faz 0 kalan: GitHub.
- 27.11.2026 17:51: GitHub hesabı: tayfunzaman-pixel. Özel depo: speakuphub-cengiz (Tayfun açacak, boş).

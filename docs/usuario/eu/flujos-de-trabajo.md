# Lan-fluxuak

Gida honek «zer egin orain» galderari erantzuten dio, helburuaren arabera. Appak azalera
asko ditu, baina saio gehienak zazpi fluxutan sartzen dira.

## Genero bat entzun

1. Ireki appa eta sakatu `Play`.
2. Aktibatu `Auto DJ`.
3. Aukeratu generoa, giroa eta intentsitatea.
4. Itxaron sarrera igaro arte, generoak hasiera geldoa badu.
5. Ireki `Soinu-kalitatea` (🎧), balantzea eta masterra alderatu nahi badituzu.

Zerbait isilik dagoela badirudi, begiratu lehenik errazena: mute/solo, busaren bolumena,
sarrera-fasea, eta ea generoa aldatu berri den eta oraindik instrumentuak kargatzen ari den.

## Hainbat genero kateatu

1. `Auto DJ` panelean, bilatu **Erreprodukzio-zerrenda**.
2. Gehitu estiloak `➕ Gehitu estiloa…` botoiarekin. **Abesti bat estiloko** entzuten da.
3. Aukeratu ordena (`Sekuentziala` edo `Ausazkoa`) eta trantsizioa (`Leuna`, `Mozketa lehorra`
   edo `Fusioa`).
4. Sakatu `▶ Jo zerrenda`. `🔁 Begizta` aktibatuta, amaitzean berriro hasten da.

Zerrendarik gabe, AutoDJak bere kabuz txandakatzen ditu generoak.

## Abesti bat sortu

1. Erabili `Kontrol-zentroa` > `Estudio-fokua`.
2. Sartu `Sortu` atalean.
3. Aktibatu `Auto DJ` hasierako egitura eraikitzeko.
4. Erabili `Arrangement` blokeak ordenatzeko.
5. Zuzendu esaldiak `Piano Roll` panelean.
6. Izoztu edo esportatu `Freeze/Bounce` bidez, zati batek jada funtzionatzen duenean.
7. Gorde 🎵 liburutegian, jotzen jarraitu aurretik: ikusi
   [Gorde eta partekatu](guardar-compartir.md).

Arau praktikoa: lehenik forma, gero xehetasuna. Ibilbidea izan aurretik tinbrea doitzen
baduzu, erraza da begizta polit batekin baina abestirik gabe amaitzea.

## Zuzenean jo

1. Erabili `Zuzenean` edo `Zuzenean Pro` profila.
2. Aktibatu `Bisualen zaintza`, `Auto-doikuntza` eta `Auto Snapshot`.
3. Erabili `Live Kontrola` makroetarako, MIDIrako, eszenetarako eta neurketarako.
4. Izan beti eskura `Panic` (`Shift+P`).
5. Ez ireki tresna astunik une kritiko batean jotzen ari zarela.

Zuzenean, egonkortasunak irabazten dio fintasunari. Aldaketa artistiko handiak eszena gisa
prestatzen dira (`Shift+A`, `Shift+B`, `Shift+C`).

## Soinua diseinatu

1. Erabili `Soinu-diseinua` eszena.
2. Egin lan `Instrumentua`, `Theremin`, `Musika Zerra` eta `Soinu Lab` panelekin eta efektuekin.
3. Erabili `Samples` benetako testura bila bazabiltza.
4. Grabatu edo izoztu, keinu baliagarri bat aurkitzen duzunean.

Hemen helburua ez da abesti bat amaitzea, nortasuna duen materiala sortzea baizik.

## Audioa diagnostikatu

1. Begiratu nabigatzailearen kontsola: `404`, `bank_without_valid_zones`, samplerraren erroreak
   edo planifikatzailearen abisuak.
2. Erabili `Soinu-kalitatea` masterrerako eta balantzerako.
3. `Kontrol-zentroa` > `Osotasuna` atalean, diagnostikatu arrangementa, MIDIa, patroiak eta
   bideak.
4. Esportatu argazki bat (snapshota), ezer hondatuta dagoela erabaki aurretik.

Ez nahastu diseinua eta akatsa: Loa, Ambient eta Grabitaterik gabe generoek agian ez dute
bateriarik eta baxu nabarmenik izango, **nahita**.

## Esportatu edo partekatu

1. Erabili `Master`, limitatzailearen aurretik zentzuzko tarte bat uzteko.
2. Erabili `Freeze/Bounce` itxita dauden zatietarako.
3. Azken irteerarako, erabili `Esportatu` edo 🎵 liburutegiko `WAV` botoia.
4. Gorde argazki bat edozein aldaketa suntsitzaileren aurretik.

Xehetasunak hemen daude: [Gorde eta partekatu](guardar-compartir.md).

## Kode-aldaketa bat prestatu

Biltegiaren gainean lan egiten baduzu bakarrik, ez argitaratutako appean:

1. Aurkitu modulua, arduraren arabera, `docs/desarrollo/arquitectura.md` fitxategian.
2. Irakurri aldaketak ukitzen duen erabiltzaile-orria.
3. Egin aldaketa txiki bat.
4. Exekutatu `npm run check` eta gero `npm test`.
5. Audioa edo generoak ukitzen baditu, exekutatu balidatzaile espezifikoa ere.
6. Entzun lokalean, ontzat eman aurretik.

# Tresnak, utilitateak eta menuak

Orri hau apparen mapa praktikoa da: zer dagoen menu bakoitzean, zer egiten duen
kontrol-zentroak, eta zein zati diren egunerokoak, zuzenekoak, estudiokoak edo
mantentze-lanetakoak.

Musika entzun besterik ez baduzu nahi, ez duzu hemengo ezer behar: nahikoa duzu `Play`,
`Auto DJ` eta genero-hautagailuarekin.

## Goiko barra

**Saioa:**

- `Play`: erreprodukzio orokorra abiarazten du.
- `Stop`: garraioa eta ilara nagusiak gelditzen ditu.
- `Auto DJ`: generoaren araberako sorkuntza automatikoa aktibatu edo desaktibatzen du.
- Desegin / berregin: `Ctrl+Z` eta `Ctrl+Y`.
- **BPM**: saioaren tempoa. AutoDJa aktibo dagoenean, genero bakoitzak berea ezartzen du,
  BPM blokeoa aktibatzen ez baduzu behintzat.
- **Master bolumena**.

**Sistema:**

- `Tutoriala`: interfazean zeharreko ibilbide gidatua, urratsez urrats.
- `Eskuliburua`: gida hau.
- `Instalatu`: appa instalatzen du (PWA). Nabigatzaileak onartzen badu bakarrik agertzen da.
- 🎧 `Soinu-kalitatea`: masterraren ikuskatzailea eta A/B konparatzailea.
- 🎵 `Abestiak`: gordetako abestien liburutegia. Ikusi
  [Gorde eta partekatu](guardar-compartir.md).
- ❤ Dohaintza egin: proiektuari laguntzeko.
- **Audioa: …**: audioaren osasun-adierazlea; sakatzean Errendimendua irekitzen du.
- `Dev`: ezkutuko kontrol teknikoak. Garapen modua aktibo dagoenean bakarrik.

## Kontrol-zentroa

`Kontrol-zentroa` botoiak panel operatibo handia irekitzen du, ekintzen bilatzailearekin,
eszenaren laburpenarekin eta ondorengo atalekin.

### Eszena

**Profilak** — testuinguru orokorra, xehetasunik ukitu aurretik:

- `Zuzenean`: latentzia baxua eta CPU ertaina.
- `Zuzenean Pro`: zuzenekoa, efektu eta bisual gehiagorekin.
- `Estudioa`: kalitate handiena; efektu gehiago eta latentzia gehiago.
- `Mugikorra`: kontsumo txikia.

**Eszena azkarrak:**

- `Zuzeneko minimoa`: ikusten den azalera murrizten du, jendaurrean jotzeko.
- `Estudio-fokua`: appa ekoizpenean eta nahasketan biltzen du.
- `Soinu-diseinua`: tinbre-, laborategi- eta modulazio-tresnak erakusten ditu.

### Ikuspegia eta UI

- `Osoa` / `Trinkoa` / `Step-ak Bakarrik`: zenbat interfaze ikusten den.
- `Sortu` / `Konfiguratu` / `Orekatua`: lan-fluxua.
- `Ekoizpena` / `Zuzenean` / `Edizioa`: lan-eremuaren modua.
- `Pro Modua`: kontrolen xehetasuna handitzen du.
- `UI`: Oinarrizkoa, Aurreratua (lehenetsia) edo Pro.
- `Argibideak On` eta `Argibideak` (Oinarrizkoa / Pro): tooltipak eta haien xehetasun-maila.
- `Hizkuntza`: Español, English edo Euskara.
- `Fokua`: zarata bisuala murrizten du.
- `Hover Assist` eta `Hover` (Leuna / Ertaina / Indartsua / Max): sagua gainetik pasatzean
  jasotzen duzun laguntza.
- `Kontraste handia` eta `Gaia` (Default / Hi-Contrast / Studio Dim): irisgarritasuna eta
  irakurketa.

### Saioa eta edizioa

- `Konpasa`: 4/4, 3/4, 2/4, 5/4, 6/4, 7/4, 6/8, 9/8, 12/8, 7/8, 5/8 eta 11/8.
- `Snap`: edizioa saretari lotzen dio. `Alt` sakatuta, aldi baterako saihesten da.
- **Snap balioa**: konpas 1, 1/2, 1/4, 1/8, 1/16, 1/32, hirukoteak (T) eta balio
  puntudunak (D).
- `Joan MIDIra`: mapaketen, erlojuaren eta MIDI Learnen panelera jauzi egiten du.

### Nabigazioa eta panelak

- `Joan Masterrera`, `Joan Errendimendura`, `Joan Instrumentura`, `Joan Laborategira`.
- `Masterra ikusgai`, `Instrumentua ikusgai`, `Laborategia ikusgai`: bloke handiak ezkutatu edo
  erakusten dituzte.

### Errendimendua

- `Monitorea`: errendimendu-panela.
- `HUD`: egoeraren gainjartze azkarra.
- `Auto-doikuntza`: karga sistemaren presioaren arabera doitzen uzten dio appari.
- `Kalitatea` / `CPU`: audioari lehentasuna ematen dio, edo ekipo ahulak arintzen ditu.
- `Birkalibratu audioa`: latentzia eta sinkronia berriro ebaluatzen ditu.
- `Bisualen zaintza`: bisualak mugatzen ditu, audioari eragiten ari badira.
- `Auto Snapshot`: egoera babesten du ekintza arriskutsuen aurretik.
- `Saio luzea`: egonkortasun iraunkorra lehenesten du.
- `Perf profila`: Ultra, Balanced edo Eco.
- `Audio modua`: Auto, Live, Studio edo Eco.

### Layout

- `Reset Layout`: oinarrizko antolaketa itzultzen du.
- `Layout Slot L1/L2/L3`: ikuspegiak gordetzeko hiru tarte.
- `Gorde hasiera` / `Aplikatu hasiera`: appa zein eszena bisualekin abiatzen den zehazten du.
- `Save Layout`, `Load Layout`, `Clear Layout`.

### Osotasuna eta konponketa

Atal hau mantentze-lanetarako da: ez du ezer estetikorik aldatzen, barne-egoera txukuntzen du.

- `Run All Safe Repairs`: konponketa seguru guztiak exekutatzen ditu.
- `Export Snapshot`: egoera kritikoaren diagnostiko bat esportatzen du.
- `Arrangement Diagnose/Repair`: klip baliogabeak, indizeak eta cachea.
- `MIDI Diagnose/Repair`: hautsitako erreferentziak, umezurtzak eta birsor daitezkeen klipak.
- `Pattern Bank Diag/Repair`: hautsita edo deslerrokatuta dagoen patroi-bankua.
- `Pattern Workspace Diag/Repair`: patroien egoera bisuala, bankuarekin alderatuta.
- `Routing Inspect/Repair`: busak, bidalketak eta bideen biltegiratzea.
- `Compact` eta `Clear Log`: ikuspegi trinkoa eta erregistroaren garbiketa.

Musikako zerbait hondatuta dagoela erabaki aurretik, klipetan, patroietan edo bideetan
portaera arraroa ikusten baduzu, pasatu diagnostiko espezifikoa eta esportatu argazkia.

## Tresna aurreratuak

Panel espezializatuak irekitzen dituzte:

- `Comping`: hartualdien eta erreien kudeaketa.
- `Step Seq Pro`: sekuentziazio aurreratua, swinga eta patroi euklidestarrak.
- `Score Editor`: edizioa partituran.
- `Spectral`: edizio espektrala.
- `Spatial 3D`: soinuak espazioan kokatzea.
- `Drum Kit`: kiten diseinua.
- `Modular`: bideratze modularra.
- `Video Sync`: bideoarekin sinkronizatzea.
- `Tempo Detect`: tempoa detektatzea.
- `Freeze/Bounce`: pistak izoztea edo audioa esportatzea.
- `Samples`: laginen esploratzailea.
- `Session`: abiaraz daitezkeen klipak.
- `Templates`: proiektu-txantiloiak.
- `Stem AI`: stemen bereizketa.

Tresna hauetako batzuk estudiorako edo prototipo mailako azalerak dira. Lan egonkorrerako,
eman lehentasuna hauei: `Auto DJ`, `Arrangement`, `Mixer`, `Master FX`, `Samples` eta
`Freeze/Bounce`.

## Lan-eremuko panelak

- `Pisten Kudeatzailea`: pistak, urratsak, mute/solo, patroiak eta aldakuntzak.
- `Master FX`: busak, nahasketa orokorra, sidechaina, errendimendua eta berreskuratzea.
- `Auto DJ`: motor sortzailearen generoa, asmoa, moldaketa, bilakaera eta arazketa.
- `Live Kontrola`: kanpoko kontrola, neurketa, diagnostikoa, eszena azkarrak eta lasterbideak.
- `Estilo Gida`: gidak, helburuak, azterketa eta estiloaren aplikazioa.
- `Instrumentua`: sintesia, mikrofonoaren samplerra, teklatua eta klipa.
- `Theremin`: etengabeko azalera adierazkorra.
- `Musika Zerra`: marruskadurazko instrumentu adierazkorra.
- `Bisualizatzailea`: musikari erantzuten dion eszena, multimedia eta pantaila osoa.
- `Markov`: patroien sorkuntza probabilistikoa.
- `Soinu Lab`: mapaketa abstraktuak, dronea eta tinbrearen esplorazioa.
- `MIDI`: mapaketak, erlojua, learn eta kanpoko kontrola.
- `Harmonia`: akordeak, eskala, teoria eta laguntza harmonikoak.
- `AI Agentea` / `AI Chat`: laguntza sortzailea eta teknikoa saioaren barruan.
- `Freeverb`, `Automatizazioa`, `Neurketa`, `Multibanda`: efektuak, automatizazioa eta
  neurketa.
- `Esportatu`, `Pro MIDI`, `Arrangement`, `Piano Roll`, `Recording`, `Loops`: ekoizpena eta
  irteera.
- `Smart Instrument`, `Drummer AI`, `Amp`, `Pedalboard`: instrumentuak eta prozesatze
  espezializatua.

## Fluxu-menuak

- `Mix`: mixerra, pistak eta masterra.
- `Produzitu`: arrangementa, piano rolla eta AutoDJa.
- `Diseinu`: instrumentua, theremina, zerra, laborategia eta bisualak.
- `Jokatu`: MIDIa, errendimendua, esportazioa, neurketa eta utilitateak.

Arau praktikoa: musika **entzun** nahi baduzu, sartu `Produzitu` eta `Auto DJ` bidez; soinua
**zuzendu** nahi baduzu, `Mix` eta `Soinu-kalitatea` bidez; zerbaitek **erantzuten ez badu**,
`Kontrol-zentroa` > `Osotasuna` bidez.

## Teklatuko lasterbideak

Oinarrizkoak:

| Lasterbidea | Ekintza |
| --- | --- |
| `Space` | Play / Stop |
| `Ctrl/Cmd+Z` | Desegin |
| `Ctrl/Cmd+Y` edo `Ctrl+Shift+Z` | Berregin |
| `Shift+P` | Panikoa: hondar-soinua mozten du |
| `1` … `5` | Bonboa, kaxa, hi-hata, baxua eta txaloak isilarazten ditu |
| `Esc` | Trabatuta geratu diren teklatuko notak askatzen ditu |

Eszenak eta makroak:

| Lasterbidea | Ekintza |
| --- | --- |
| `Shift+A` / `Shift+B` / `Shift+C` | Kargatu A, B edo C eszena |
| `Shift+V` / `Shift+N` | Kargatu A edo B makroa |
| `Shift+Q` / `Shift+W` | Armatu makroa / jo makroa |
| `Shift+Z` / `Shift+X` | Humanizatu / alderantzikatu makroa |
| `Shift+T` | Grabazioa |

Patroiak eta sorkuntza:

| Lasterbidea | Ekintza |
| --- | --- |
| `Shift+F` | AutoDJaren abesti-forma aldatzen du |
| `Shift+M` | Mutatu patroiak |
| `Shift+R` | Berrezarri patroiak |
| `Shift+E` | Aktibatu edo desaktibatu bilakaera |
| `Shift+G` | Hurrengo estilo-gida |
| `Shift+D` | Aplikatu drone erritualista |
| `Shift+L` / `Shift+H` | Erreaktorearen latcha / erreaktorearen kolpea |

Nabigazioa:

| Lasterbidea | Ekintza |
| --- | --- |
| `Alt+1` … `Alt+6` | Fokuratu Mixer, Master, Instrumentua, Lab, Theremin, Bisualizatzailea |
| `Alt+D` | Erakutsi edo ezkutatu kontrol-zentroa |
| `Alt+P` | Atera fokuratutako panela aparteko leiho batera |
| `Alt+Shift+↑` / `Alt+Shift+↓` | Zabaldu edo tolestu fokuratutako panelaren atalak |
| `Shift+O` / `Shift+I` | Theremin: aktibatu / pantaila osoa |
| `Shift+U` | Bisualizatzailea pantaila osoan |
| `Ctrl+Shift+D` | Arazketa modua |

Ordenagailuaren teklatuarekin jotzen duzunean, nota-teklek lehentasuna dute lasterbideen
gainetik, eta `Z` eta `X` teklek zortziduna jaitsi eta igotzen dute (mapa klasikoarekin).

Lasterbide hauek guztiak **editagarriak** dira `Live Kontrola` > `Lasterbideak eta laguntza`
atalean: tekla bat kapturatzen da, ekintza bati esleitzen zaio, eta profila esportatu eta
inportatu daiteke.

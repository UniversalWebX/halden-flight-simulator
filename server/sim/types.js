// The big aircraft list. Each row holds published dimensions, weight, power and speeds; the flight data is worked out from them.
// Trims come from js/trims.js, made by tools/trim.js. Shapes are drawn by js/airframes.js. Shared with the server.
(function () {
  const KT = .514444, G = 9.80665, base = FS.PLANES, L = [], X = FS.TYPES = {}, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // rows: id | name | short | length m | span m | wing area m2 | flying weight t | thrust kN in total, or horsepower each | engines | sweep deg | approach kt | top or cruise kt | Mach limit | options
  const rows = (cat, how, s) => { for (const l of s.trim().split('\n')) { const [id, name, short, ...r] = l.split('|').map(x => x.trim()), n = r.slice(0, 10).map(Number), o = {}; for (const q of (r[10] || '').split(' ').filter(Boolean)) { const [k, v] = q.split(':'); o[k] = v === undefined ? true : isNaN(v) ? v : +v; } L.push({ id, name, short, cat, how, L: n[0], B: n[1], S: n[2], m: n[3] * 1000, p: n[4], n: n[5], sw: n[6], app: n[7], kt: n[8], mach: n[9], ...o }); } };
  rows('Boeing', 'liner', `
    b717|Boeing 717-200|717|37.8|28.5|93|46|165|2|25|133|438|.82|R:1.68 rear T
    b727|Boeing 727-200|727|46.7|32.9|158|72|208|3|32|138|470|.90|R:1.95 rear T tri
    b732|Boeing 737-200|737-200|30.5|28.4|91|42|138|2|25|131|430|.84|er:.62 el:5.2
    b73m|Boeing 737 MAX 8|737 MAX|39.5|35.9|127|63|260|2|25|142|453|.82|wl er:1.12
    b739|Boeing 737-900ER|737-900|42.1|35.8|125|67|242|2|25|144|453|.82|wl er:1.03
    b752|Boeing 757-200|757|47.3|38.1|185|88|357|2|25|132|470|.86|er:1.3 R:1.95 mz:3.9
    b763|Boeing 767-300ER|767|54.9|47.6|283|130|530|2|31|140|470|.86|R:2.65 er:1.45
    b772|Boeing 777-200ER|777-200|63.7|60.9|428|205|832|2|31|138|490|.87|R:3.1 er:1.95
    b77w|Boeing 777-300ER|777-300|73.9|64.8|437|250|1026|2|31|148|490|.87|R:3.1 er:2.05
    b779|Boeing 777-9|777X|76.7|71.8|517|255|934|2|31|144|490|.87|R:3.1 er:2.1
    b788|Boeing 787-8 Dreamliner|787-8|56.7|60.1|377|165|570|2|32|138|488|.90|R:2.92 er:1.72 rake
    b789|Boeing 787-9 Dreamliner|787-9|62.8|60.1|377|188|640|2|32|143|488|.90|R:2.92 er:1.72 rake
    b78x|Boeing 787-10 Dreamliner|787-10|68.3|60.1|377|200|680|2|32|148|488|.90|R:2.92 er:1.72 rake
    b748|Boeing 747-8|747-8|76.3|68.4|554|300|1184|4|37|150|490|.90|R:3.3 er:1.6 jumbo
    b703|Boeing 707-320B|707|46.6|44.4|283|100|338|4|35|135|480|.90|R:1.9 er:.72 el:5
    b737|Boeing 737-700|737-700|33.6|35.8|125|55|214|2|25|130|453|.82|wl er:1.03
    b73j|Boeing 737 MAX 10|737 MAX 10|43.8|35.9|127|72|260|2|25|147|453|.82|wl er:1.12
    b753|Boeing 757-300|757-300|54.4|38.1|185|98|372|2|25|142|470|.86|er:1.3 R:1.95 mz:3.9
    b762|Boeing 767-200ER|767-200|48.5|47.6|283|118|500|2|31|134|470|.86|R:2.65 er:1.45
    b764|Boeing 767-400ER|767-400|61.4|51.9|291|145|564|2|31|150|470|.86|R:2.65 er:1.45 rake
    b742|Boeing 747-200B|747-200|70.7|59.6|511|260|972|4|37|146|490|.90|R:3.3 er:1.4 jumbo
    b74s|Boeing 747SP|747SP|56.3|59.6|511|210|860|4|37|140|490|.90|R:3.3 er:1.4 jumbo`);
  rows('Airbus', 'liner', `
    bcs3|Airbus A220-300|A220|38.7|35.1|112|56|215|2|25|134|447|.82|R:1.76 er:1.05 wl
    a306|Airbus A300-600|A300|54.1|44.8|260|125|524|2|28|135|460|.82|R:2.82 er:1.4
    a310|Airbus A310-300|A310|46.7|43.9|219|110|480|2|28|138|470|.84|R:2.82 er:1.4
    a319|Airbus A319|A319|33.8|35.8|122.6|55|220|2|25|128|450|.82|R:2.05 er:1.05 wl
    a321|Airbus A321neo|A321|44.5|35.8|126|76|294|2|25|146|450|.82|R:2.05 er:1.2 wl
    a333|Airbus A330-300|A330|63.7|60.3|361|185|640|2|30|139|470|.86|R:2.82 er:1.5 wl
    a339|Airbus A330-900neo|A330neo|63.7|64|370|190|648|2|30|139|470|.86|R:2.82 er:1.7 wl
    a343|Airbus A340-300|A340-300|63.7|60.3|361|185|605|4|30|138|470|.86|R:2.82 er:1.05 wl
    a346|Airbus A340-600|A340-600|75.3|63.5|437|250|1000|4|31|146|475|.86|R:2.82 er:1.4 wl
    a359|Airbus A350-900|A350|66.8|64.7|443|205|750|2|32|138|488|.89|R:2.98 er:1.75 wl
    a35k|Airbus A350-1000|A350-1000|73.8|64.7|464|238|864|2|32|145|488|.89|R:2.98 er:1.8 wl
    a3st|Airbus BelugaXL|Beluga|63.1|60.3|361|175|640|2|30|138|400|.76|R:2.82 er:1.5 wl whale
    bcs1|Airbus A220-100|A220-100|35|35.1|112|50|205|2|25|130|447|.82|R:1.76 er:1.05 wl
    a318|Airbus A318|A318|31.4|34.1|122.6|50|210|2|25|121|450|.82|R:2.05 er:1.05
    a20c|Airbus A320-200|A320-200|37.6|34.1|122.6|62|236|2|25|136|450|.82|R:2.05 er:1.05
    a332|Airbus A330-200|A330-200|58.8|60.3|361|175|640|2|30|136|470|.86|R:2.82 er:1.5 wl`);
  rows('Other airliners', 'liner', `
    md11|McDonnell Douglas MD-11|MD-11|61.6|51.7|339|195|800|3|35|152|480|.88|R:3 er:1.4 tri wl
    dc10|McDonnell Douglas DC-10|DC-10|55.5|50.4|368|185|680|3|35|142|475|.88|R:3 er:1.35 tri
    l101|Lockheed L-1011 TriStar|TriStar|54.2|47.3|321|165|560|3|35|142|480|.88|R:3 er:1.35 tri
    md80|McDonnell Douglas MD-80|MD-80|45.1|32.9|112|58|178|2|24|136|440|.84|R:1.68 rear T
    e170|Embraer E175|E175|31.7|26|72.7|34|127|2|24|126|447|.82|R:1.6 er:.8 wl
    e190|Embraer E190|E190|36.2|28.7|92.5|43|178|2|24|128|447|.82|R:1.6 er:.9 wl
    crj9|Bombardier CRJ900|CRJ900|36.4|24.9|71|34|129|2|27|135|447|.84|R:1.35 rear T wl
    b461|BAe 146-200|BAe 146|28.6|26.3|77.3|37|124|4|15|117|400|.72|R:1.75 er:.62 high T
    t154|Tupolev Tu-154M|Tu-154|47.9|37.6|202|82|312|3|35|140|490|.88|R:1.9 rear T tri
    f100|Fokker 100|F100|35.5|28.1|93.5|40|134|2|17|128|430|.77|R:1.65 rear T
    conc|Aerospatiale/BAC Concorde|Concorde|61.7|25.6|358|115|676|4|60|162|1150|2.04|dart w:1.45 h:1.65 ogive eng:box vne:530
    e95e|Embraer E195-E2|E195-E2|41.5|35.1|103|50|205|2|25|130|447|.82|R:1.6 er:1.05 rake
    e145|Embraer ERJ-145|ERJ-145|29.9|20|51.2|18.5|66|2|23|126|430|.78|R:1.14 rear T
    crj2|Bombardier CRJ200|CRJ200|26.8|21.2|48.4|20|78|2|25|135|430|.81|R:1.35 rear T wl
    crj7|Bombardier CRJ700|CRJ700|32.3|23.2|70.6|29|122|2|27|132|447|.83|R:1.35 rear T wl
    dc9|Douglas DC-9-30|DC-9|36.4|28.5|93|42|129|2|24|130|440|.84|R:1.68 rear T
    dc8|Douglas DC-8-63|DC-8|57.1|45.2|271|115|338|4|30|143|470|.88|R:1.87 er:.72 el:5
    ba11|BAC One-Eleven|BAC 1-11|32.6|28.5|95.8|38|111|2|20|128|440|.78|R:1.7 rear T
    vc10|Vickers VC10|VC10|48.4|44.6|264|95|374|4|32|130|490|.90|R:1.9 rear T
    ssj1|Sukhoi Superjet 100|Superjet|29.9|27.8|84|40|156|2|25|130|447|.81|R:1.73 er:.85
    c919|Comac C919|C919|38.9|35.8|129|64|266|2|25|138|450|.82|R:1.98 er:1.15 wl
    il62|Ilyushin Il-62M|Il-62|53.1|43.2|280|105|430|4|32|140|470|.85|R:1.95 rear T
    il96|Ilyushin Il-96-300|Il-96|55.3|60.1|392|175|640|4|30|140|470|.86|R:3.04 er:1.15 wl
    t134|Tupolev Tu-134|Tu-134|37.1|29|127|42|133|2|35|140|460|.84|R:1.45 rear T
    t204|Tupolev Tu-204|Tu-204|46.1|41.8|184|88|316|2|28|138|450|.84|R:1.95 er:1.15 wl`);
  rows('Transports and bombers', 'liner', `
    c17|Boeing C-17 Globemaster III|C-17|53|51.7|353|190|720|4|25|125|450|.82|R:3.4 er:1.2 high T wl col:g
    c5m|Lockheed C-5M Super Galaxy|C-5|75.3|67.9|576|270|915|4|25|138|450|.82|R:4.1 er:1.55 high T col:g
    a124|Antonov An-124 Ruslan|An-124|69.1|73.3|628|270|918|4|30|140|430|.80|R:4 er:1.5 high col:w
    k35r|Boeing KC-135 Stratotanker|KC-135|41.5|39.9|226|90|385|4|35|140|460|.88|R:1.9 er:1.05 col:g
    k46a|Boeing KC-46 Pegasus|KC-46|50.5|48.1|283|130|554|2|31|142|460|.86|R:2.65 er:1.4 col:g
    p8a|Boeing P-8 Poseidon|P-8|39.5|37.6|125|65|242|2|25|142|453|.82|er:1.03 col:g rake
    e3b|Boeing E-3 Sentry|E-3|46.6|44.4|283|120|374|4|35|142|450|.84|R:1.9 er:.72 el:5 dish col:g
    b52|Boeing B-52H Stratofortress|B-52|48.5|56.4|370|150|608|4|35|135|450|.86|R:1.9 er:.95 el:3.4 high twinpod col:d bomber
    t160|Tupolev Tu-160|Tu-160|54.1|45|293|170|980|4|35|150|1050|2.05|dart w:1.5 h:1.7 ogive eng:box swing vne:600 col:w
    b1b|Rockwell B-1B Lancer|B-1|44.5|38|181|130|550|4|28|155|800|1.25|dart w:1.5 h:1.7 ogive eng:box swing vne:600 col:d
    b2|Northrop B-2 Spirit|B-2|21|52.4|478|120|308|4|34|140|480|.85|flying w:3 h:1.5 vne:440 col:d
    kc10|McDonnell Douglas KC-10 Extender|KC-10|55.4|50.4|368|185|700|3|35|142|475|.88|R:3 er:1.35 tri col:g
    c141|Lockheed C-141 Starlifter|C-141|51.3|48.8|300|110|374|4|25|130|440|.82|R:2.15 er:.9 high T col:g
    il76|Ilyushin Il-76|Il-76|46.6|50.5|300|140|470|4|25|125|430|.77|R:2.4 er:1.0 high T col:w
    y20|Xian Y-20|Y-20|47|50|330|155|480|4|24|130|430|.75|R:2.6 er:1.05 high T col:g
    t22m|Tupolev Tu-22M Backfire|Tu-22M|42.5|34.3|184|90|450|2|35|155|1100|1.88|dart w:1.3 h:1.35 ogive eng:box swing vne:580 col:g`);
  rows('Fighters and jets', 'jet', `
    f16|General Dynamics F-16 Fighting Falcon|F-16|15|10|27.9|11|127|1|40|141|1150|2.0|w:.72 h:.80 chin
    f15|McDonnell Douglas F-15 Eagle|F-15|19.4|13|56.5|19|211|2|45|138|1300|2.4|w:1.15 h:.85 fins:2 side
    f15e|Boeing F-15EX Eagle II|F-15EX|19.4|13|56.5|24|258|2|45|146|1300|2.4|w:1.15 h:.85 fins:2 side col:d
    f18|Boeing F/A-18E Super Hornet|F/A-18|18.3|13.6|46.5|19|196|2|28|136|1030|1.7|w:1.05 h:.85 fins:2 cant:.36 side lerx
    f22|Lockheed Martin F-22 Raptor|F-22|18.9|13.6|78|27|312|2|42|138|1150|2.1|w:1.35 h:.80 fins:2 cant:.5 side col:d
    f35|Lockheed Martin F-35 Lightning II|F-35|15.7|10.7|42.7|18|191|1|35|140|1050|1.6|w:1.05 h:.95 fins:2 cant:.45 side col:d
    f14|Grumman F-14 Tomcat|F-14|19.1|17.5|52.5|24|247|2|28|132|1300|2.3|w:1.3 h:.85 fins:2 side
    f4|McDonnell Douglas F-4 Phantom II|F-4|19.2|11.7|49.2|18|159|2|50|145|1250|2.2|w:1.05 h:.95 side anhedral col:o
    f5|Northrop F-5E Tiger II|F-5|14.5|8.1|17.3|7|44|2|32|145|930|1.6|w:.6 h:.65 side
    f104|Lockheed F-104 Starfighter|F-104|16.7|6.6|18.2|9.5|79|1|24|170|1150|2.0|w:.62 h:.7 T side col:s
    f86|North American F-86 Sabre|F-86|11.4|11.3|29.1|6.8|26.5|1|38|118|590|.95|w:.65 h:.8 nosein col:s
    f117|Lockheed F-117 Nighthawk|F-117|20.1|13.2|85|18|96|2|66|150|530|.92|w:1.8 h:.9 fins:2 cant:.8 vtail col:k facet
    f106|Convair F-106 Delta Dart|F-106|21.6|11.7|61.5|13|109|1|60|150|1200|2.2|w:.8 h:.9 delta side
    a10|Fairchild A-10 Thunderbolt II|A-10|16.3|17.5|47|15|80.6|2|2|122|370|.65|w:.65 h:.8 pods fins:2 endfin
    av8b|Boeing AV-8B Harrier II|Harrier|14.1|9.3|22.6|9|105|1|36|130|580|.96|w:.75 h:.85 high side anhedral bigin
    a4|Douglas A-4 Skyhawk|A-4|12.2|8.4|24.2|7.5|41|1|42|128|580|.94|w:.6 h:.75 side
    a6|Grumman A-6 Intruder|A-6|16.7|16.2|49.1|18|83|2|25|122|560|.90|w:.95 h:1.0 side
    euf|Eurofighter Typhoon|Typhoon|15.9|10.9|51.2|15|180|2|53|130|1150|2.0|w:.85 h:.85 delta canard chin
    rfal|Dassault Rafale|Rafale|15.3|10.9|45.7|14|150|2|47|125|1030|1.8|w:.8 h:.85 delta canard side
    jas|Saab JAS 39 Gripen|Gripen|14.1|8.4|30|9|80.5|1|50|130|1150|2.0|w:.6 h:.75 delta canard side
    m2k|Dassault Mirage 2000|Mirage|14.4|9.1|41|10|95|1|58|140|1200|2.2|w:.65 h:.75 delta side
    torn|Panavia Tornado|Tornado|16.7|13.9|26.6|18|148|2|25|128|1200|2.2|w:1 h:.95 side high
    mg15|Mikoyan-Gurevich MiG-15|MiG-15|10.1|10.1|20.6|4.8|26.5|1|38|112|560|.92|w:.68 h:.75 nosein T col:s
    mg21|Mikoyan-Gurevich MiG-21|MiG-21|14.7|7.15|23|8|70|1|57|160|1150|2.05|w:.6 h:.62 nosein dtail col:s
    mg29|Mikoyan MiG-29|MiG-29|17.3|11.4|38|14.5|163|2|42|135|1250|2.25|w:1.05 h:.8 fins:2 lerx under
    mg31|Mikoyan MiG-31|MiG-31|22.7|13.5|61.6|33|304|2|41|155|1500|2.8|w:1.3 h:1 fins:2 side
    su27|Sukhoi Su-27|Su-27|21.9|14.7|62|22|245|2|42|130|1300|2.3|w:1.15 h:.85 fins:2 lerx under col:b
    su57|Sukhoi Su-57|Su-57|20.1|14.1|78.8|26|294|2|48|132|1150|2.0|w:1.4 h:.8 fins:2 cant:.45 lerx under col:b
    su25|Sukhoi Su-25|Su-25|15.5|14.4|30.1|14|88|2|18|125|520|.82|w:.75 h:.9 side high col:o
    j20|Chengdu J-20|J-20|21.2|13|73|25|290|2|48|138|1150|2.0|w:1.3 h:.85 fins:2 cant:.4 canard side col:d
    sr71|Lockheed SR-71 Blackbird|SR-71|32.7|16.9|167|38|300|2|60|155|1900|3.3|w:.85 h:.8 delta wingnac fins:2 cant:-.25 nacfin col:k chine
    u2|Lockheed U-2|U-2|19.2|31.4|92.9|13|75|1|8|78|410|.72|w:.75 h:.85 side vne:240 col:k
    t38|Northrop T-38 Talon|T-38|14.1|7.7|15.8|5|26|2|32|140|740|1.3|w:.55 h:.62 side col:w
    hawk|BAE Systems Hawk|Hawk|12.4|9.9|16.7|5.5|29|1|26|115|540|.88|w:.5 h:.7 side col:r
    l39|Aero L-39 Albatros|L-39|12.1|9.5|18.8|4.3|16.9|1|6|100|400|.80|w:.5 h:.75 side
    t33|Lockheed T-33 Shooting Star|T-33|11.5|11.8|21.8|5.7|24|1|9|110|500|.80|w:.6 h:.75 side col:s
    m262|Messerschmitt Me 262|Me 262|10.6|12.6|21.7|6|17.6|2|18|115|470|.82|w:.45 h:.75 wingnac col:o
    f100d|North American F-100 Super Sabre|F-100|15.2|11.8|37.2|12|75|1|45|145|750|1.3|w:.75 h:.85 nosein col:s
    f105|Republic F-105 Thunderchief|F-105|19.6|10.6|35.8|17|118|1|45|165|1190|2.0|w:.75 h:.9 side col:o
    f111|General Dynamics F-111 Aardvark|F-111|22.4|19.2|61|30|224|2|28|138|1400|2.4|w:1.2 h:.9 side high col:o
    f8|Vought F-8 Crusader|F-8|16.5|10.9|34.8|12|80|1|42|138|1060|1.8|w:.62 h:.85 chin high col:w
    a7|Vought A-7 Corsair II|A-7|14.1|11.8|34.8|13|67|1|35|135|600|.95|w:.7 h:1.0 chin high col:g
    f2|Mitsubishi F-2|F-2|15.5|11.1|34.8|13|131|1|33|140|1150|2.0|w:.74 h:.80 chin col:n
    kf21|KAI KF-21 Boramae|KF-21|16.9|11.2|46.5|17|196|2|35|135|1030|1.8|w:1.05 h:.85 fins:2 cant:.4 side lerx
    j10|Chengdu J-10|J-10|16.9|9.8|33.1|12|132|1|50|138|1150|1.9|w:.72 h:.85 delta canard chin
    teja|HAL Tejas|Tejas|13.2|8.2|38.4|9|84|1|50|132|1050|1.7|w:.65 h:.75 delta side
    mir3|Dassault Mirage III|Mirage III|15|8.2|35|9|60|1|60|160|1200|2.1|w:.62 h:.72 delta side col:s
    mirf|Dassault Mirage F1|Mirage F1|15.3|8.4|25|11|70|1|47|142|1260|2.2|w:.62 h:.8 side high col:b
    vigg|Saab 37 Viggen|Viggen|16.4|10.6|46|15|125|1|45|122|1150|2.1|w:.8 h:.95 delta canard side col:o
    drak|Saab 35 Draken|Draken|15.4|9.4|49.2|10|78|1|57|135|1150|2.0|w:.62 h:.75 delta side col:s
    jagu|SEPECAT Jaguar|Jaguar|16.8|8.7|24.2|11|65|2|40|132|900|1.5|w:.7 h:.85 side high col:o
    mg17|Mikoyan-Gurevich MiG-17|MiG-17|11.3|9.6|22.6|5.4|33|1|45|115|620|.95|w:.7 h:.75 nosein T col:s
    mg19|Mikoyan-Gurevich MiG-19|MiG-19|12.5|9|25|7.5|64|2|52|132|780|1.35|w:.75 h:.75 nosein col:s
    mg23|Mikoyan-Gurevich MiG-23|MiG-23|16.7|14|37.4|14.5|127|1|28|140|1300|2.3|w:.8 h:.85 side high
    mg25|Mikoyan-Gurevich MiG-25|MiG-25|19.8|14|61.4|29|220|2|41|155|1440|2.8|w:1.3 h:.95 fins:2 side
    su24|Sukhoi Su-24|Su-24|22.5|17.6|55.2|30|220|2|25|145|900|1.6|w:1.15 h:.95 side high
    su34|Sukhoi Su-34|Su-34|23.3|14.7|62|28|275|2|42|142|1030|1.8|w:1.3 h:.95 fins:2 lerx under canard col:b
    su35|Sukhoi Su-35S|Su-35|21.9|15.3|62|25|284|2|42|135|1300|2.25|w:1.15 h:.85 fins:2 lerx under col:g`);
  rows('Business jets', 'biz', `
    glf6|Gulfstream G650|G650|30.4|30.4|119|34|150|2|33|115|516|.92|w:1.25 h:1.3 rear T wl
    gl7t|Bombardier Global 7500|Global|33.8|31.7|117|38|168|2|35|115|516|.92|w:1.25 h:1.28 rear T wl
    lj45|Learjet 45|Learjet|17.7|14.6|29|8|31|2|13|117|450|.81|w:.85 h:.9 rear T wl
    e55p|Embraer Phenom 300|Phenom|15.6|15.9|28.5|7|29.8|2|22|108|450|.78|w:.82 h:.87 rear T wl
    c750|Cessna Citation X|Citation X|22|19.4|49|14|62|2|37|125|525|.92|w:.9 h:.95 rear T
    f900|Dassault Falcon 900|Falcon|20.2|21.4|49|16|66|3|29|110|480|.87|w:1.2 h:1.2 rear tri wl
    hdjt|Honda HA-420 HondaJet|HondaJet|13|12.1|17.3|4.4|18.2|2|10|108|420|.72|w:.75 h:.8 overwing T wl
    glf4|Gulfstream G450|G450|27.2|23.7|88.3|27|123|2|27|118|480|.88|w:1.17 h:1.22 rear T wl
    g280|Gulfstream G280|G280|20.3|19.2|46|15|68|2|27|115|482|.85|w:1.02 h:1.08 rear T wl
    cl35|Bombardier Challenger 350|Challenger|20.9|21|48.5|15|65|2|26|115|460|.83|w:1.1 h:1.15 rear T wl
    fa7x|Dassault Falcon 7X|Falcon 7X|23.4|26.2|70.7|21|85|3|30|106|490|.90|w:1.2 h:1.22 rear tri wl
    pc24|Pilatus PC-24|PC-24|16.8|17|31|7|30|2|8|100|440|.74|w:.85 h:.9 rear T
    c25c|Cessna Citation CJ4|CJ4|16.3|15.5|30.7|6.8|32|2|12|105|450|.77|w:.8 h:.85 rear T
    c68a|Cessna Citation Latitude|Latitude|19|22|50.4|12|52.6|2|17|107|440|.80|w:1.0 h:1.06 rear T
    h25b|Hawker 800XP|Hawker|15.6|15.7|34.8|10.5|41.4|2|20|117|447|.80|w:.95 h:1.0 rear T`);
  rows('Propeller aircraft', 'prop', `
    c152|Cessna 152|C152|7.3|10.2|14.9|.70|110|1|0|58|107|0|high fixed w:.5 h:.62 D:1.75 seats:1
    c182|Cessna 182 Skylane|C182|8.8|11|16.2|1.3|230|1|0|66|145|0|high fixed w:.56 h:.7 D:2.08 seats:3
    p28a|Piper PA-28 Cherokee|PA-28|7.3|10.7|15.8|1.05|180|1|0|66|125|0|fixed w:.55 h:.62 D:1.93 seats:3
    da40|Diamond DA40|DA40|8.1|11.9|13.5|1.1|180|1|1|68|145|0|fixed w:.55 h:.6 D:1.9 bubble T seats:3
    be36|Beechcraft Bonanza G36|Bonanza|8.4|10.2|16.8|1.55|300|1|0|76|174|0|w:.57 h:.68 D:2.03 seats:5
    c208|Cessna 208 Caravan|Caravan|11.5|15.9|26|3.3|675|1|0|78|175|0|high fixed turb w:.82 h:.88 D:2.7 seats:9
    pc12|Pilatus PC-12|PC-12|14.4|16.3|25.8|4.1|1200|1|1|86|270|0|turb T w:.8 h:.85 D:2.67 seats:9 wl
    tbm9|Daher TBM 940|TBM|10.7|12.8|18|2.9|850|1|4|85|300|0|turb w:.65 h:.75 D:2.3 seats:5 wl
    be58|Beechcraft Baron 58|Baron|9.1|11.5|18.5|2.2|300|2|2|95|195|0|w:.57 h:.66 D:1.98 seats:5
    da42|Diamond DA42|DA42|8.6|13.4|16.3|1.7|168|2|1|80|175|0|T w:.58 h:.6 D:1.87 seats:3
    b350|Beechcraft King Air 350|King Air|14.2|17.7|28.8|5.8|1050|2|3|102|305|0|turb T w:.75 h:.85 D:2.67 seats:9 wl
    dc3|Douglas DC-3|DC-3|19.7|29|91.7|10.8|1200|2|8|75|185|0|radial tailw w:1.2 h:1.3 D:3.5 seats:28 cab
    at72|ATR 72-600|ATR 72|27.2|27|61|20|2475|2|3|108|275|0|turb T high w:1.4 h:1.4 D:3.93 seats:72 cab
    dh8|De Havilland Dash 8-300|Dash 8|25.7|27.4|56|17|2500|2|3|103|285|0|turb T high w:1.34 h:1.35 D:3.96 seats:50 cab
    c130|Lockheed C-130J Hercules|C-130|29.8|40.4|162|55|4637|4|1|115|350|0|turb high w:2.1 h:2.2 D:4.11 seats:90 cab col:g
    a400|Airbus A400M Atlas|A400M|45.1|42.4|225|100|11060|4|15|125|400|0|turb T high w:2.5 h:2.5 D:5.33 seats:110 cab col:g
    p3|Lockheed P-3 Orion|P-3|35.6|30.4|120.8|48|4600|4|3|125|350|0|turb w:1.7 h:1.75 D:4.1 seats:20 cab col:g
    t95|Tupolev Tu-95 Bear|Tu-95|46.2|50.1|310|125|14800|4|35|145|440|0|turb w:1.45 h:1.5 D:5.6 seats:6 cab col:s
    e2c|Grumman E-2 Hawkeye|E-2|17.6|24.6|65|20|5100|2|3|105|330|0|turb high w:1.05 h:1.25 D:4.1 seats:4 cab dish col:g
    c210|Cessna 210 Centurion|C210|8.6|11.2|16.3|1.6|310|1|0|74|185|0|high w:.56 h:.7 D:2.03 seats:5
    m20p|Mooney M20 Ovation|Mooney|8.2|11.1|16.2|1.45|280|1|2|72|195|0|w:.54 h:.62 D:1.9 seats:3
    p46t|Piper M500 Meridian|Meridian|9|13.1|17|2.2|500|1|1|82|255|0|turb w:.62 h:.7 D:2.1 seats:5
    pc6|Pilatus PC-6 Porter|Porter|10.9|15.9|30.2|2.4|550|1|0|60|130|0|high fixed turb w:.6 h:.78 D:2.55 seats:9
    pa34|Piper PA-34 Seneca|Seneca|8.7|11.9|19.4|2|220|2|1|85|190|0|w:.6 h:.66 D:1.93 seats:5
    c310|Cessna 310|C310|9.7|11.3|16.6|2.3|285|2|1|95|205|0|w:.6 h:.68 D:1.95 seats:5
    da62|Diamond DA62|DA62|9.2|14.6|17.1|2.1|180|2|1|85|190|0|T w:.65 h:.65 D:1.94 seats:6 wl
    b190|Beechcraft 1900D|1900D|17.6|17.7|28.8|7|1280|2|3|113|280|0|turb T w:.8 h:1.0 D:2.78 seats:19 cab wl
    sf34|Saab 340|Saab 340|19.7|21.4|41.8|12|1750|2|3|108|285|0|turb w:1.15 h:1.15 D:3.35 seats:34 cab
    at42|ATR 42-600|ATR 42|22.7|24.6|54.5|16.5|2160|2|3|104|275|0|turb T high w:1.4 h:1.4 D:3.93 seats:48 cab
    dh84|De Havilland Dash 8-400|Q400|32.8|28.4|63.1|26|5070|2|3|120|360|0|turb T high w:1.34 h:1.35 D:4.1 seats:78 cab
    c295|Airbus C295|C295|24.5|25.8|59|19|2645|2|2|108|260|0|turb high w:1.4 h:1.4 D:3.9 seats:70 cab col:g
    an12|Antonov An-12|An-12|33.1|38|121.7|50|4000|4|7|128|360|0|turb high w:2.0 h:2.05 D:4.5 seats:60 cab col:g
    dc6|Douglas DC-6B|DC-6|32.2|35.8|135.9|42|2400|4|3|108|290|0|radial w:1.6 h:1.65 D:4.1 seats:80 cab`);
  rows('Warbirds', 'prop', `
    p51|North American P-51D Mustang|P-51|9.8|11.3|21.8|4.2|1490|1|3|100|365|0|w:.45 h:.75 D:3.4 tailw war bubble scoop col:s
    p47|Republic P-47 Thunderbolt|P-47|11|12.4|27.9|5.8|2000|1|3|105|350|0|w:.68 h:.95 D:3.9 tailw war bubble radial col:s
    p38|Lockheed P-38 Lightning|P-38|11.5|15.9|30.4|7.9|1600|2|5|105|350|0|w:.5 h:.75 D:3.5 war bubble boom col:s
    p40|Curtiss P-40 Warhawk|P-40|9.7|11.4|21.9|3.8|1150|1|2|92|300|0|w:.5 h:.8 D:3.35 tailw war shark col:o
    f4u|Vought F4U Corsair|Corsair|10.2|12.5|29.2|5.4|2000|1|2|92|350|0|w:.62 h:.85 D:4.0 tailw war bubble radial gull col:n
    f6f|Grumman F6F Hellcat|Hellcat|10.2|13.1|31|5.6|2000|1|2|88|330|0|w:.65 h:.95 D:4.0 tailw war bubble radial col:n
    spit|Supermarine Spitfire Mk IX|Spitfire|9.5|11.2|22.5|3.2|1560|1|2|85|350|0|w:.42 h:.72 D:3.27 tailw war bubble ellipse col:o
    hurr|Hawker Hurricane|Hurricane|9.8|12.2|23.9|3.2|1180|1|2|80|290|0|w:.45 h:.78 D:3.4 tailw war bubble col:o
    b109|Messerschmitt Bf 109G|Bf 109|9|9.9|16.1|3.1|1450|1|2|95|340|0|w:.42 h:.68 D:3.0 tailw war bubble col:g
    f190|Focke-Wulf Fw 190|Fw 190|9|10.5|18.3|4.1|1700|1|2|105|345|0|w:.55 h:.75 D:3.3 tailw war bubble radial col:g
    zero|Mitsubishi A6M Zero|Zero|9.1|12|22.4|2.5|950|1|1|72|285|0|w:.5 h:.72 D:2.9 tailw war bubble radial col:w
    yak3|Yakovlev Yak-3|Yak-3|8.5|9.2|14.9|2.6|1300|1|2|92|345|0|w:.42 h:.68 D:3.0 tailw war bubble col:g
    mosq|De Havilland Mosquito|Mosquito|13.6|16.5|42.2|8.5|1480|2|3|108|340|0|w:.62 h:.85 D:3.66 tailw war bubble col:g
    b17|Boeing B-17 Flying Fortress|B-17|22.7|31.6|131.9|22|1200|4|7|92|220|0|radial tailw w:1.1 h:1.25 D:3.54 seats:9 cab bigfin col:o
    b24|Consolidated B-24 Liberator|B-24|20.6|33.5|97.4|23|1200|4|3|100|220|0|radial high w:1.1 h:1.5 D:3.54 seats:9 cab fins:2 endfin col:o
    b25|North American B-25 Mitchell|B-25|16.1|20.6|57|13|1700|2|3|100|235|0|radial w:.75 h:1.15 D:3.84 seats:5 cab fins:2 endfin col:o
    b29|Boeing B-29 Superfortress|B-29|30.2|43|161|48|2200|4|5|112|285|0|radial w:1.45 h:1.45 D:5.05 seats:10 cab bigfin col:s
    lanc|Avro Lancaster|Lancaster|21.1|31.1|120.5|23|1280|4|2|92|230|0|tailw w:.95 h:1.35 D:3.96 seats:7 cab fins:2 endfin col:k
    t6g|North American T-6 Texan|Texan|8.8|12.8|23.6|2.4|600|1|4|72|170|0|w:.55 h:.78 D:2.74 tailw war radial col:y
    t6b|Beechcraft T-6B Texan II|Texan II|10.2|10.2|16.3|2.7|1100|1|3|95|300|0|w:.48 h:.75 D:2.46 war turb bubble col:r
    a29|Embraer Super Tucano|Tucano|11.3|11.1|19.4|3.8|1600|1|2|95|310|0|w:.48 h:.78 D:2.39 war turb bubble col:g
    f4f|Grumman F4F Wildcat|Wildcat|8.8|11.6|24.2|3.4|1200|1|2|80|280|0|w:.6 h:.88 D:2.97 tailw war bubble radial col:n
    f8f|Grumman F8F Bearcat|Bearcat|8.6|10.9|22.7|4.4|2100|1|2|95|370|0|w:.6 h:.85 D:3.6 tailw war bubble radial col:n
    p39|Bell P-39 Airacobra|P-39|9.2|10.4|19.8|3.4|1200|1|2|95|330|0|w:.45 h:.75 D:3.4 war bubble col:o
    typh|Hawker Typhoon|Typhoon IB|9.7|12.7|25.9|5.2|2180|1|2|95|355|0|w:.55 h:.85 D:4.0 tailw war bubble scoop col:o
    la7|Lavochkin La-7|La-7|8.6|9.8|17.6|3.2|1850|1|2|95|370|0|w:.52 h:.75 D:3.1 tailw war bubble radial col:g
    ki84|Nakajima Ki-84 Hayate|Hayate|9.9|11.2|21|3.6|1900|1|2|95|345|0|w:.55 h:.78 D:3.1 tailw war bubble radial col:o
    ju87|Junkers Ju 87 Stuka|Stuka|11|13.8|31.9|4.3|1400|1|2|75|225|0|w:.55 h:.85 D:3.4 tailw war bubble fixed gull col:o
    sbd|Douglas SBD Dauntless|Dauntless|10.1|12.7|30.2|4.2|1200|1|3|78|222|0|w:.6 h:.9 D:3.3 tailw war bubble radial col:n
    tbf|Grumman TBF Avenger|Avenger|12.2|16.5|45.5|7|1900|1|3|80|240|0|w:.78 h:1.1 D:3.96 tailw war bubble radial col:n
    b110|Messerschmitt Bf 110|Bf 110|12.1|16.2|38.4|6.5|1300|2|3|92|300|0|w:.55 h:.8 D:3.4 tailw war bubble fins:2 endfin col:g
    h111|Heinkel He 111|He 111|16.4|22.6|87.6|12|1300|2|5|80|235|0|tailw w:.85 h:1.0 D:3.5 seats:5 cab col:g
    b26m|Martin B-26 Marauder|B-26|17.8|21.7|61.1|15|2000|2|2|115|260|0|radial high w:1.0 h:1.1 D:4.1 seats:6 cab col:s
    a26|Douglas A-26 Invader|A-26|15.3|21.3|50.2|13|2000|2|2|110|320|0|radial high w:.8 h:1.0 D:3.84 seats:4 cab col:s`);

  const gears = (nx, mx, tr, z, nz, W, soft) => { const kn = W * .22 / soft, km = W * .42 / soft, c = k => k * (soft > .11 ? .085 : .09); return [{ p: [nx, 0, nz], k: kn, c: c(kn), steer: nx < 0 ? -1 : 1 }, { p: [mx, -tr, z], k: km, c: c(km), brake: 'l' }, { p: [mx, tr, z], k: km, c: c(km), brake: 'r' }]; };
  const mode = t => t.dart || t.flying ? 'jet' : t.how === 'liner' ? 'liner' : t.how, RHO = 1.225;
  // Where things sit, in metres. The drawing and the flight data both read this
  FS.layoutOf = t => { if (t.g) return t.g; const g = t.g = {}, L = t.L, B = t.B, big = mode(t) === 'liner'; const R = g.R = t.R || t.h || 2, W = g.W = t.w || R * .97;
    g.nose = L * (t.rear ? .54 : t.flying ? .42 : t.tailw && t.how === 'prop' ? .30 : t.how === 'prop' ? (t.cab ? .42 : .36) : t.how === 'jet' ? (t.canard || t.delta ? .60 : .56) : t.dart ? .57 : .465); g.tail = L - g.nose; g.half = B / 2;
    const taper = t.delta || t.dart && !t.swing ? .06 : t.how === 'jet' ? .3 : t.flying ? .35 : t.how === 'prop' ? (t.ellipse ? .45 : .55) : 0; g.c0 = big ? t.S / (B * .531) * 1.08 : 2 * t.S / (B * (1 + taper)); g.ct = big ? g.c0 * .21 : g.c0 * taper; g.ck = big ? g.c0 * .6 : 0; const tan = Math.tan((t.sw + (big ? 3 : 0)) * Math.PI / 180); g.tan = tan;
    g.ch = x => { const u = Math.min(1, Math.abs(x) / g.half); return big ? u < .32 ? g.c0 + (g.ck - g.c0) * u / .32 : g.ck + (g.ct - g.ck) * (u - .32) / .68 : t.ellipse ? g.c0 * 1.02 * Math.sqrt(Math.max(.05, 1 - u * u * .93)) : g.c0 + (g.ct - g.c0) * u; }; const ym = g.half * (big ? .42 : (1 + 2 * taper) / (3 * (1 + taper))), cm = g.ch(ym); g.mac = cm; g.z0 = -(ym * tan) - cm * (t.how === 'jet' ? .32 : .27); g.le = x => g.z0 + Math.abs(x) * tan + (t.ellipse ? (g.c0 - g.ch(x)) * .35 : 0);
    const an = t.anhedral || big && t.high ? -.05 : t.how === 'jet' ? .0 : t.high ? .012 : big ? .105 : .07; g.y0 = t.high ? R * (big ? .86 : t.how === 'jet' ? .5 : .92) + (t.how === 'prop' && t.n === 1 && !t.war ? Math.max(0, .97 - R * .92) : 0) : t.how === 'jet' ? (t.lerx || t.fins === 2 ? .1 : -.05) * R : -R * .72; g.wy = x => t.gull ? g.y0 - Math.min(Math.abs(x), 1.6) * .32 + Math.max(0, Math.abs(x) - 1.6) * .16 : g.y0 + Math.abs(x) * an; g.dih = an;
    // engines: [x, y, z of the front, radius, length]
    const E = g.eng = []; g.props = []; if (big && !t.rear) { const n = (t.tri ? 2 : t.n), r = t.er || 1, el = r * (t.el || 4.3); for (const f of n === 2 ? [t.high ? .3 : .27] : t.high ? [.31, .56] : [.37, .66]) { const x = f * g.half; E.push([x, g.wy(x) - r * (t.high ? 1.35 : 1.05), g.le(x) - el * .62, r, el]); } } else if (t.rear || t.overwing) { const r = big ? Math.sqrt(t.p / t.n / 80) * .72 : Math.sqrt(t.p / t.n / 75) * .62; if (t.overwing) E.push([g.half * .33, g.wy(g.half * .33) + r * 2.1, g.le(0) + g.c0 * .55, r, r * 5]); else { E.push([W + r * 1.15, R * .35, g.tail - L * .30, r, r * 5]); if (big && t.n === 4) E.push([W + r * 3.25, R * .35, g.tail - L * .30, r, r * 5]); } } else if (t.pods) E.push([W + .95, R * 1.1, g.tail - L * .42, .72, 3.6]); else if (t.wingnac) { const r = t.id === 'sr71' ? .85 : .45, x = g.half * (t.id === 'sr71' ? .47 : .33); E.push([x, g.wy(x) - (t.id === 'sr71' ? 0 : .5), g.le(x) - (t.id === 'sr71' ? 3 : 1), r, t.id === 'sr71' ? 11.5 : 3.9]); } g.tri = !!t.tri;
    if (t.how === 'prop' && t.n > 1) { const r = clamp(t.D * .155, .36, .95), in_ = Math.max(W + t.D / 2 + .25, .19 * g.half); for (const x of t.n === 2 ? [in_] : [in_, in_ + t.D * 1.22]) { const len = g.ch(x) * (t.boom ? 1 : 1.15) + r * 2; g.props.push([x, g.wy(x) - (t.high ? .1 : -.05) * r, g.le(x) - r * 2.6, r, len]); } }
    // undercarriage: height of the wheels' underside below the centre of gravity
    let h = R * (big ? 1.55 : t.how === 'jet' ? 1.75 : t.high && t.cab ? 1.38 : t.high ? 1.72 : 1.65); for (const [, y, , r] of E) if (!t.rear && !t.overwing && !t.pods) h = Math.max(h, -y + r * 1.0 + (big ? .32 + r * .1 : .35)); if (t.how === 'prop' && !(t.high && t.cab)) { const y = g.props.length ? g.props[0][1] : 0; h = Math.max(h, t.D / 2 - y + (t.tailw ? -.12 * L * .1 : .22)); } if (t.dart) h = R * 2.2; if (t.flying) h = R * 1.5 + .8; h = t.mz || Math.max(h, 1.05); g.h = h;
    g.track = t.high && (big || t.cab) ? W * .98 : Math.max(W * 1.3, B * (t.how === 'prop' ? .14 : t.flying ? .11 : big ? .083 : .1)); if (g.props.length && !t.high) g.track = g.props[0][0]; if (t.high && !big && !t.cab) g.track = t.how === 'jet' ? W * 1.4 : 1.25; g.mx = t.tailw ? L * .055 : -L * (big ? .034 : t.cab ? .03 : .045); g.nx = t.tailw ? -(g.tail - L * .07) : g.nose - L * (big ? .10 : t.how === 'jet' ? .27 : t.dart ? .2 : t.flying ? .12 : t.cab ? .11 : .15); if (t.how === 'prop' && !t.tailw && !t.cab) g.nx = g.nose - .55; g.nz = t.tailw ? (t.cab ? h * .30 : .42 * R + .12) : h; g.wr = clamp(.56 * Math.pow(t.m / 59000, .22), .16, .7) * (t.war ? 1.25 : 1); if (t.fixed) g.wr = .2; g.axles = big || t.dart || t.flying ? t.m > 85000 ? t.m > 215000 ? 3 : 2 : 1 : t.cab && t.m > 40000 ? 2 : 1;
    g.fin = big ? B * .215 : t.dart ? 7 : L * (t.how === 'jet' ? .17 : t.bigfin ? .2 : t.cab ? .19 : .135); if (big) g.fin = clamp(g.fin, R * 2.4, R * 4); g.top = R * .77 + g.fin;
    g.eyeZ = t.jumbo ? -g.nose + 5.6 : big ? -g.nose + 3.2 * R / 2 + .1 : t.dart ? -g.nose + L * .13 : t.flying ? -g.nose + 3.6 : t.cab ? -g.nose + 2.2 * R / 1.3 + .5 : t.how === 'biz' ? -g.nose + 2.35 * R / .82 : t.how === 'jet' ? -g.nose + L * (t.L > 25 ? .2 : .265) : t.boom || t.id === 'mosq' ? -1.1 : t.war ? g.c0 * .22 : -.25; g.eyeY = t.jumbo ? 4.55 : big ? (R > 2.4 ? R * .30 + .495 : R * .52) : t.dart ? R * .5 : t.flying ? R * .75 : t.cab ? R * .45 : t.how === 'biz' ? R * .52 : t.how === 'jet' ? R * .66 + .30 : t.war ? R * .8 + .32 : t.high ? .58 : .6;
    // aircraft with a traced outline: the real wing and seat
    const D = (FS.SHAPES || {})[t.id]; if (D) { const row = s => s.split(',').map(r => r.trim().split(/\s+/).map(Number)), pw = (T, k) => x => { x = Math.abs(x); let i = 0; while (i < T.length - 2 && x > T[i + 1][0]) i++; const a = T[i], b = T[i + 1], u = Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))); return a[k] + (b[k] - a[k]) * u; }; g.D = D; g.row = row; if (D.wing) { const w = row(D.wing.r), le = pw(w, 1), te = pw(w, 2), yy = D.wing.yy && pw(row(D.wing.yy), 1), dih = D.wing.dih || 0; g.rows = w; g.le = x => le(x) - g.nose; g.ch = x => te(x) - le(x); g.wy = yy || (x => D.wing.y + Math.abs(x) * dih); g.dih = dih; g.half = w[w.length - 1][0]; g.y0 = g.wy(0); g.tan = (le(g.half * .8) - le(g.half * .3)) / (g.half * .5); g.c0 = g.ch(0); g.ct = g.ch(g.half); } if (D.eye) { g.eyeZ = D.eye[0] - g.nose; g.eyeY = D.eye[1]; } if (D.gear) { if (D.gear.x) g.track = D.gear.x; if (D.gear.wr) g.wr = D.gear.wr; } if (D.eng) D.eng.forEach((e, i) => { if (g.props[i]) g.props[i] = [e[0], e[1], e[2] - g.nose, e[3], e[4]]; }); }
    return g; };

  // what the tanks really hold, tonnes
  const TANK = Object.fromEntries('b717:11.2 b727:24.7 b732:15.6 b73m:20.7 b739:23.8 b752:34.3 b763:73.4 b772:137.5 b77w:145.5 b779:158 b788:101.5 b789:101.5 b78x:101.5 b748:191 b703:72.5 bcs3:17.3 a306:54.7 a310:49 a319:19.2 a321:18.8 a333:112 a339:112 a343:113 a346:157 a359:111 a35k:127 a3st:50 md11:117 dc10:110 l101:96 md80:17.8 e170:9.3 e190:13 crj9:8.8 b461:9.4 t154:39.8 f100:10.7 conc:95.7 c17:110 c5m:150 a124:210 k35r:90.7 k46a:96 p8a:34 e3b:70 b52:141.6 t160:148 b1b:88 b2:75.7 glf6:20 gl7t:23.4 lj45:2.75 e55p:2.43 c750:5.9 f900:9.5 hdjt:1.3 dc3:2.2 at72:5 dh8:5.3 c130:28 a400:50.5 p3:28 t95:84 b17:7.6 b24:6.8 b25:2.9 b29:21 lanc:7 b737:20.7 b73j:20.7 b753:34.8 b762:73.4 b764:73.4 b742:160 b74s:153 bcs1:17.3 a318:19.2 a20c:19.2 a332:112 e95e:13.7 e145:5.1 crj2:6.5 crj7:8.8 dc9:11.1 dc8:73 ba11:11.2 vc10:65 ssj1:12.7 c919:19.6 il62:84 il96:120 t134:13 t204:32.8 kc10:160 c141:71 il76:90 y20:90 t22m:53 glf4:13.4 g280:6.6 cl35:6.4 fa7x:14.5 pc24:2.7 c25c:2.6 c68a:5.2 h25b:4.5 b190:2 sf34:2.6 at42:4.5 dh84:5.3 c295:6.3 an12:22 dc6:12 h111:2.6 b26m:4.2 a26:3.5'.split(' ').map(x => { const [k, v] = x.split(':'); return [k, +v]; }));
  function make(t) {
    const g = FS.layoutOf(t), k = mode(t), B0 = k === 'liner' ? base.b738 : k === 'prop' ? t.n > 1 ? base.dhc6 : base.sr22 : base.cj1, W = t.m * G, C = t.S / t.B * 1.06, ws = W / t.S, AR = t.B * t.B / t.S, jet = k !== 'prop', big = t.m > 25000, fighter = k === 'jet';
    const cosS = Math.cos(t.sw * Math.PI / 180), CLa = clamp(2 * Math.PI * AR / (2 + Math.sqrt(4 + AR * AR / cosS / cosS)), 2.2, 5.7), app = t.app, qs = .5 * RHO * (app / 1.3 * KT) ** 2, clm = ws / qs; // lift needed to stall at the published approach speed / 1.3
    const kx = .118 * t.B, ky = (fighter ? .19 : .178) * t.L, fuel = t.m * (jet ? .12 : .08), pay = t.liner ? t.m * .15 : Math.min(t.m * .1, 9000), fk = jet || t.turb ? 3.04 : 2.72, gal = fuel / fk / 2; let vmo = t.vne || (k === 'liner' ? t.id === 'a3st' ? 330 : t.R > 2.4 ? 350 : 340 : k === 'biz' ? 330 : fighter ? t.mach > 1 ? 750 : t.id === 'a10' ? 420 : 560 : t.kt * 1.32), soft = big ? .14 : t.fixed ? .05 : .08;
    if (!fighter && k === 'prop') vmo = Math.min(vmo, t.war && !t.cab ? 460 : t.cab ? t.kt * 1.15 : vmo);
    const P = { ...B0, id: t.id, name: t.name, short: t.short, cat: t.cat, kind: t.cat, maker: t.cat === 'Airbus' || t.id === 'a400' ? 'airbus' : 'boeing', S: t.S, B: t.B, C, hw: Math.max(.05, g.h * .5 + g.y0), CLa, K: 1 / (Math.PI * AR * (fighter ? .72 : .82)), m0: t.m - fuel - pay, payload: pay, fuel0: [gal, gal], cap: TANK[t.id] ? [Math.max(gal, TANK[t.id] * 500 / fk), Math.max(gal, TANK[t.id] * 500 / fk)] : [gal * 2.2, gal * 2.2], fuelKg: fk, I: [t.m * kx * kx, t.m * ky * ky, t.m * (kx * kx + ky * ky) * .95], seats: t.seats || (k === 'liner' && !/^Trans/.test(t.cat) ? Math.round((t.L - 14) * (t.R > 2.4 ? 5.4 : 5.2) * (t.R > 2.4 ? 1.25 : 1)) : k === 'biz' ? 9 : k === 'liner' ? 80 : 1), reg: 'N' + (100 + [...t.id].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7) % 899) + 'HF', type: t, wing: t.high ? 'high' : 'low', floats: undefined, travel: big ? .9 : undefined, near: Math.max(5, t.B * .4) };
    delete P.floats; if (!P.travel) delete P.travel; P.gear = gears(g.nx, g.mx, g.track, g.h, g.nz, W, soft); P.eye = [t.how === 'jet' || t.war && !t.cab || t.id === 'c152' && 0 ? 0 : k === 'liner' ? -.53 : -.28, g.eyeY, g.eyeZ];
    P.hull = [[-g.le(g.half) - g.ct * .4, -g.half + .1, -g.wy(g.half), 'wingtip'], [-g.le(g.half) - g.ct * .4, g.half - .1, -g.wy(g.half), 'wingtip'], [-g.tail * .8, 0, t.tailw ? 0 : .15 * g.R, 'tail'], [g.nose * .94, 0, .25 * g.R, 'nose'], [0, 0, g.R * 1.0, 'belly'], [0, 0, -g.R, 'roof'], [-g.tail * .9, 0, -g.top, 'fin']]; if (k === 'liner' && !t.rear) for (const [x, y, z, r] of g.eng.slice(0, 1)) for (const s of [-1, 1]) P.hull.push([-z - 2, s * x, -y + r * .95, 'engine']); if (k === 'prop') P.hull.push([g.props.length ? -g.props[0][2] : g.nose, 0, Math.min(t.D / 2 - (g.props.length ? g.props[0][1] : 0), g.h * .9), 'propeller']);
    // engines
    if (jet) P.eng = { ...B0.eng, T: t.p * 1000, n: t.n, y: t.n === 1 ? [0] : t.n === 2 ? (g.eng[0] ? [-g.eng[0][0], g.eng[0][0]] : [-.6, .6]) : t.n === 3 ? [-(g.eng[0] || [2])[0], 0, (g.eng[0] || [2])[0]] : g.eng.length > 1 ? [-g.eng[1][0], -g.eng[0][0], g.eng[0][0], g.eng[1][0]] : [-4.5, -3, 3, 4.5], tArm: k === 'liner' ? t.rear ? -.2 : clamp(-(g.eng[0] || [0, 0])[1] * .7, -.5, 1.8) : 0, tsfc: fighter ? .8 : .42, lag: big ? .62 : 1 };
    else { const pw = t.p * 745.7, n = clamp(Math.cbrt(pw / (RHO * .055 * t.D ** 5)), 21, 45), rpm = n * 60, tq = pw / (2 * Math.PI * n); P.eng = { ...B0.eng, type: 'cs', turbine: !!t.turb, n: t.n, y: t.n === 1 ? undefined : t.n === 2 ? [-g.props[0][0], g.props[0][0]] : [-g.props[1][0], -g.props[0][0], g.props[0][0], g.props[1][0]], D: t.D, blades: t.D > 3.6 && t.turb ? 6 : t.p > 700 ? 4 : t.p > 200 ? 3 : 2, rpm, T0: tq * 1.14, J: 2.6 * tq * 1.14 / 930, start: 150 * tq * 1.14 / 930 * (rpm < 2000 ? 1.3 : 1), beta: .7, betaMax: 5, ctK: 1.08, Q0: t.n === 1 ? tq * .6 : 0, q0: .5 * RHO * (t.kt * .85 * KT) ** 2, slip: .1, tArm: t.n > 1 ? .2 : .02, x: t.n > 1 ? -g.props[0][2] : g.nose }; if (t.n === 1) { delete P.eng.y; P.eng.n = 1; } }
    // lift: flaps make up what the clean wing cannot give
    if (t.m > (fighter ? 26000 : 20000)) P.heavy = true; P.aSt = fighter ? .48 : big && jet ? .245 : .275; if (fighter && (t.delta || t.dart && !t.swing)) { P.CLa = clamp((clm / 1.69 - .05) / .23, CLa, 4.8); P.aSt = clamp((clm * 1.05 - .05) / P.CLa + .03, .36, .6); } P.aStN = P.aSt * .8; P.aStF = 0; P.CL0 = fighter ? .05 : .24; const clean = P.CL0 + P.CLa * (P.aSt - .02), need = Math.max((clm - clean) * (fighter ? 1.25 : 1.03) + (fighter ? .12 : 0), .1); P.flaps = k === 'liner' ? (P.maker === 'airbus' ? [0, 10, 15, 20, 35] : [0, 5, 15, 30, 40]) : t.delta || t.dart && !t.swing ? [0] : fighter ? [0, 20, 35] : t.how === 'prop' && t.war && !t.cab ? [0, 20, 40] : [0, 15, 35]; const nF = P.flaps.length; if (nF > 3) { const q = Math.max(need, .55); P.dCL = [0, .38, .66, .9, 1].map(f => f * q); P.dCD = [0, .012, .030, .062, .088]; } else if (nF === 3) { P.dCL = [0, .5 * need, need]; P.dCD = [0, .015, .062]; } else { P.dCL = [0]; P.dCD = [0]; if (clm > clean) P.sepG = 2.2; } P.flapRate = big ? 2.6 : 6;
    // stability and control
    if (fighter) { Object.assign(P, { Cma: -.38, Cmq: big ? -16 : -11, Cmde: .85, deU: .42, deD: .32, trimG: .28, Cm0: .012, CmF: -.01, Clb: -.05, Clp: -.30, Clda: big ? .055 : clamp(.095 * t.B / 11, .06, .11), da: .35, Cnb: .13, Cnr: -.28, Cndr: .07, CmS: .3, CLde: .3, g: [14, -7], qA: 26000, steer: t.flying ? [.55, .02] : [.5, .03], brakeCD: .05, gearCD: .025, CDb: .4, aStN: .4 }); P.qE = clamp((big ? 3.5 : 8.5) * ws * .38 / (P.CLa * .42 * .85), 1500, 40000); if (big) { P.g = [5, -2]; } } else if (k === 'liner') { P.qE = clamp(7000 * ws / 4675, 4000, 11000); P.qA = 9000; } else { const s = Math.sqrt(t.m / (jet ? 4100 : t.n > 1 ? 5100 : 1400)); P.qE = clamp(ws * (t.war && !t.cab ? 3 : 1.7), 2500, 14000); P.qA = t.war ? 16000 : 7000; if (t.war && !t.cab) { P.Clda = .19; P.g = [11, -6]; } else if (t.cab) { P.g = [4.5, -2]; P.Clda = .125; } P.CLa = Math.min(CLa, 5.4); }
    P.retract = !t.fixed; P.gearCD = P.retract ? P.gearCD || .02 : 0; P.CDoff = jet || t.n > 1 ? 0 : .008; P.brakeCD = jet ? P.brakeCD || .04 : 0;
    // drag from the published speed: top speed for fighters and propeller aircraft, cruise at height for airliners
    const alt = k === 'liner' ? 10600 : k === 'biz' ? 11000 : t.id === 'sr71' ? 24000 : t.id === 'conc' ? 16500 : fighter && t.mach > 1 ? 11000 : 0, atm = alt > 11000 ? { T: 216.65, rho: .3639 * Math.exp(-(alt - 11000) / 6341.6) } : { T: 288.15 - .0065 * alt, rho: RHO * Math.pow(1 - .0065 * alt / 288.15, 4.256) }, V = t.kt * (!jet && t.war && t.p > 900 || t.id === 'b29' ? .86 : 1) * KT; if (jet && k !== 'jet') { P.CD0 = k === 'liner' ? .0178 : .0205; P.mach = t.mach; } else if (fighter) { P.CD0 = t.id === 'u2' ? .016 : t.id === 'a10' ? .032 : t.id === 'f86' ? .0175 : .0195; if (t.mach > 1) { const M = V / Math.sqrt(401.9 * atm.T), T = t.p * 1000 * Math.pow(atm.rho / RHO, .75) * (1 - .75 * M + .4 * M * M), q = .5 * atm.rho * V * V; const room = T / (q * t.S) - P.K * (W / (q * t.S)) ** 2; if (room < .0225) P.CD0 = clamp(room - .0025, .0075, .0195); P.wave = clamp(room - P.CD0, .002, t.id === 'sr71' ? .2 : .11); P.topAlt = alt; P.mTop = t.mach * 1.01; } else { P.mach = Math.max(t.mach + .02, .6); P.wave = .0001; } P.qmax = .5 * RHO * (vmo * KT) ** 2; if (t.mach > 1) delete P.mach; if (t.id === 'b2') P.CD0 = .0105; if (t.flying) { P.Cnb = .045; P.steer = [.55, .05]; } }
    else { const q = .5 * RHO * V * V, eta = .80, pw = t.p * t.n * 745.7 * (t.turb ? .95 : 1); P.CD0 = clamp(pw * eta / V / (q * t.S) - P.K * (W / (q * t.S)) ** 2, .016, .075); }
    P.vne = Math.round(vmo * (k === 'prop' ? 1 : 1)); P.vno = Math.round(k === 'prop' ? vmo * .85 : vmo); const cru = Math.round(k === 'liner' ? Math.max(250 + (t.R > 2.4 ? 15 : 0), app * 1.86) : k === 'biz' ? 240 : fighter ? t.id === 'u2' ? 140 : t.id === 'b2' ? 240 : Math.max(280, Math.min(app * 2.2, vmo * .72)) : t.kt * (t.war || t.id === 'b29' ? .68 : .82)); const FA = k === 'liner' ? 1.13 : 1.16;
    P.v = { r: Math.round(app * (fighter ? 1.0 : k === 'liner' ? 1.0 : .92)), climb: Math.round(k === 'liner' ? 250 : fighter ? cru : k === 'biz' ? 200 : Math.max(app * 1.12, t.kt * (t.war ? .48 : .55))), app, final: Math.round(app * FA), cruise: cru, flapFinal: nF > 3 ? 2 : nF > 1 ? 1 : 0, flapLand: t.id === 'torn' || t.id === 'mg31' ? 1 : nF - 1, flapTO: nF > 1 ? 1 : 0, thrFinal: .3, thrCruise: .5, trimTO: .1, trimFinal: 0, trimCruise: 0, pitchCruise: .02, pitchFinal: 0 };
    P.asi = [k === 'prop' ? 20 : 40, k === 'prop' ? Math.ceil(vmo / 20) * 20 + 20 : fighter && t.mach > 1 ? 800 : Math.ceil(vmo / 50) * 50 + 50]; P.arcs = { white: nF > 1 ? [Math.round(app / 1.3), Math.round(app * 1.55)] : null, green: [Math.round(app / 1.18), P.vno] }; P.placard = `${jet ? 'VMO' : 'VNE'} ${P.vne}${jet ? '  MMO ' + (t.mach < 1 ? String(t.mach).slice(1) : t.mach) : '  VNO ' + P.vno}  VREF ${app}`;
    P.need = Math.round((k === 'liner' ? 6000 : fighter ? 6500 : t.cab ? 3500 : k === 'biz' ? 4800 : 1800) * clamp(app / 135, .5, 1.3) / 100) * 100; P.ap = k !== 'prop' || !(t.war && !t.cab); P.apG = k === 'liner' ? 3200 : t.id === 'a26' ? 2600 : 1786; if (big && k !== 'liner') { P.apD = 2.6; P.apBank = 25; P.apG = 3200; } if (fighter) { P.apV = t.id === 'mg31' || t.dart && big ? .7 : t.dart || big ? .45 : .6; P.apI = P.heavy ? .5 : .2; if (P.heavy) { P.apD = 2.6; P.apBank = 25; P.apG = 3200; } } else if (k === 'liner' && !jet || t.id === 'c750' || t.id === 'e2c') { P.apV = .6; P.apI = .5; } if (t.id === 'u2') { P.apVS = 500; P.apBank = 20; P.apV = .5; P.apI = .5; P.v.cruise = P.v.climb = 160; } P.liner = k === 'liner' && !/^Trans/.test(t.cat) ? true : k === 'liner' ? true : undefined; if (!P.liner) delete P.liner; P.military = /^(Trans|Fight|Warb)/.test(t.cat);
    P.cockpit = k === 'liner' ? 'deck' : t.how === 'jet' || t.war && !t.cab ? 'tandem' : 'side'; P.panel = k === 'liner' ? 'deck' : jet || t.turb || t.id === 'da40' || t.id === 'da42' ? 'glass' : 'round'; if (P.cockpit === 'side' && jet) P.kitZ = g.eyeZ + .1; else delete P.kitZ;
    P.stats = `${t.kt} kt ${k === 'liner' || k === 'biz' ? 'cruise' : 'top speed'}, ${t.m >= 10000 ? Math.round(t.m / 1000) + ' tonnes' : t.m.toLocaleString('en-US') + ' kg'}, ${jet ? t.n + (t.n > 1 ? ' jet engines' : ' jet engine') : (t.n > 1 ? t.n + ' x ' : '') + t.p.toLocaleString('en-US') + ' hp'}`; P.blurb = `${Math.round(t.L * 3.2808)} ft long, ${Math.round(t.B * 3.2808)} ft across. Approach at about ${app} knots.`; if (k === 'jet' && t.dart) P.seats = t.id === 'conc' ? 100 : 4;
    const T = (FS.TRIMS || {})[t.id]; if (T) { [P.v.thrFinal, P.v.thrCruise, P.v.trimFinal, P.v.trimCruise, P.v.pitchCruise, P.v.pitchFinal, P.v.trimTO] = T; if (T[7] !== undefined) P.eng.slip = T[7]; } return P;
  }
  for (const t of L) { X[t.id] = t; base[t.id] = make(t); } for (const id of ['b738', 'b744']) base[id].cat = 'Boeing'; for (const id of ['a320', 'a388']) base[id].cat = 'Airbus'; for (const id in base) if (!base[id].cat) base[id].cat = 'Classics'; FS.CATS = ['Classics', ...new Set(L.map(t => t.cat))];
})();

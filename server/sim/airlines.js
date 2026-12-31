// Airlines: fleets, radio callsigns, route networks and flight numbers. Shared with the server: no page or graphics code.
(function () {
  const ROUTES = {
    // every airport an airline serves. Capitals first in `hubs`: other stations mostly fly there
    ACA: { hubs: 'CYYZ CYUL CYVR CYYC', main: 'CYYZ CYUL CYVR CYYC CYEG CYOW CYWG CYHZ CYYT CYQB CYLW CYXE CYQR CYYJ CYQM CYYG CYFC CYZF', prop: 'CYYJ CYCD CYXX CYYF CYCG CYKA CYXS CYXT CYYD CYPR CYXJ CYXC CYQL CYMM CYQU CYLW CYXY CYXU CYQG CYSB CYTS CYQT CYAM CYYB CYGK CYQB CYZV CYBG CYUY CYVO CYBC CYFC CYQM CYSJ CYYG CYDF CYQY CYQX CYYR CYWK CYTZ CYOW CYUL CYYZ CYVR CYYC CYHZ', far: 'EGLL LFPG EDDF RJAA VHHH KLAX KSFO KJFK' },
    WJA: { hubs: 'CYYC CYYZ CYEG CYVR', main: 'CYYC CYYZ CYEG CYVR CYWG CYOW CYUL CYHZ CYYT CYXE CYQR CYLW CYYJ CYXX CYMM CYQQ CYXS CYQU CYKF CYHM CYXU CYQM CYYG CYDF CYXY', prop: 'CYYC CYEG CYVR CYLW CYXC CYQL CYXH CYKA CYYF CYCD CYQQ CYXJ CYQU CYMM CYLL CYBR CYXT CYXS CYPA CYWG CYQR CYXE CYQT', far: 'KLAS KPHX KLAX PHNL' },
    POE: { hubs: 'CYYZ CYTZ CYOW CYUL', main: 'CYYZ CYOW CYUL CYVR CYYC CYEG CYHZ CYYT CYWG CYYJ CYXE CYQB CYYG CYQM', prop: 'CYTZ CYOW CYUL CYQB CYHZ CYQM CYSB CYTS CYQT CYAM CYQG CYFC CYYT CYYB', far: 'KMCO KFLL KBOS' },
    TSC: { hubs: 'CYUL CYYZ', main: 'CYUL CYYZ CYQB CYVR CYYC CYHZ CYOW', prop: '', far: 'LFPG LEBL LPPT MMUN MUVR' },
    FLE: { hubs: 'CYEG CYYZ CYVR CYYC', main: 'CYEG CYYZ CYVR CYYC CYWG CYXX CYLW CYYJ CYKF CYHZ CYUL CYOW CYXE CYQR CYSJ CYYT', prop: '', far: 'KLAS KFLL MMUN' },
    // the United States, Mexico, and long-haul visitors whose own base lies off the map
    AAL: { hubs: 'KDFW KCLT KMIA KORD KPHX KPHL KLAX KJFK', main: 'KDFW KCLT KMIA KORD KPHX KPHL KLAX KJFK KDCA KBOS KSFO KSEA KLAS KDEN KATL KMCO KTPA KAUS KSAT KBNA KSTL KMSP KDTW KSAN KPDX KSLC KMSY KRDU KPIT KIND KELP KTUS KABQ KOKC KTUL CYYZ CYVR MMMX MMUN MMSD MMPR TJSJ', prop: '', far: 'EGLL LEBL' },
    DAL: { hubs: 'KATL KDTW KMSP KSLC KJFK KLAX KSEA KBOS', main: 'KATL KDTW KMSP KSLC KJFK KLAX KSEA KBOS KMCO KTPA KFLL KMIA KDFW KDEN KLAS KPHX KSFO KSAN KPDX KMSY KBNA KRDU KCVG KIND KMCI KSTL KPIT KPHL KDCA KIAD KORD KAUS KSAT PANC CYYZ CYUL CYVR MMMX MMUN MMSD', prop: '', far: 'LFPG EGLL EHAM' },
    UAL: { hubs: 'KORD KDEN KIAH KEWR KSFO KIAD KLAX', main: 'KORD KDEN KIAH KEWR KSFO KIAD KLAX KBOS KSEA KPDX KLAS KPHX KSAN KMCO KTPA KFLL KATL KAUS KSAT KDFW KMSY KMCI KSTL KMSP KDTW KCLE KPIT KPHL KDCA KSLC PHNL PHOG PANC CYYZ CYVR CYYC MMMX MMUN MMPR', prop: '', far: 'EGLL EDDF' },
    SWA: { hubs: 'KDAL KMDW KBWI KDEN KLAS KPHX KHOU KMCO KOAK', main: 'KDAL KMDW KBWI KDEN KLAS KPHX KHOU KMCO KOAK KBNA KSTL KAUS KSAT KSAN KLAX KSJC KSMF KBUR KSNA KABQ KMSY KTPA KFLL KATL KRDU KIND KCMH KPIT KMCI KTUL KOKC KELP KSLC KPDX KSEA KGEG KRNO KBOI PHNL MMUN', prop: '', far: '' },
    ASA: { hubs: 'KSEA KPDX PANC KSFO KLAX', main: 'KSEA KPDX PANC KSFO KLAX KSAN KSJC KOAK KSMF KGEG KBOI KLAS KPHX KSLC KDEN KDFW KORD KBOS KJFK KEWR KIAD KMCO KAUS PAFA PAJN PAKT PASI PABE PAOM PABR PHNL PHOG PHKO PHLI CYVR MMSD MMPR', prop: '', far: '' },
    JBU: { hubs: 'KJFK KBOS KFLL KMCO TJSJ', main: 'KJFK KBOS KFLL KMCO TJSJ KLAX KSFO KSEA KLAS KTPA KRSW KJAX KRDU KBUF KROC KSYR KDCA KDEN KPHX KSLC KSAN KAUS KMSY MMUN', prop: '', far: 'EGLL' },
    FFT: { hubs: 'KDEN KMCO KLAS KATL KPHL', main: 'KDEN KMCO KLAS KATL KPHL KORD KDFW KMIA KTPA KPHX KSEA KSFO KSLC KMSP KCLE KDTW KRDU KAUS KSAT KBNA KSTL KTTN KISP MMUN TJSJ', prop: '', far: '' },
    HAL: { hubs: 'PHNL PHOG', main: 'PHNL PHOG PHKO PHLI PHTO KLAX KSFO KSEA KPDX KOAK KSJC KSMF KSAN KLAS', prop: '', far: '' },
    AAY: { hubs: 'KLAS KSFB KPIE', main: 'KLAS KSFB KPIE KPGD KAVL KBLI KFAT KPVU KBIL KFAR KGFK KSGF KXNA KDSM KCID KPIA KGRR KABE KTYS KLAX', prop: '', far: '' },
    AMX: { hubs: 'MMMX MMMY MMGL', main: 'MMMX MMMY MMGL MMUN MMTJ MMHO MMCU MMCL MMMD MMPR MMSD MMVR MMTG MMOX MMAA MMBT KLAX KSFO KJFK KORD KDFW KIAH KMIA KATL KDEN KLAS CYYZ CYUL CYVR', prop: '', far: 'LEMD LFPG' },
    VOI: { hubs: 'MMGL MMMX MMTJ MMUN', main: 'MMGL MMMX MMTJ MMUN MMMY MMLO MMCU MMCL MMHO MMML MMOX MMMD MMPR MMSD MMAS MMMM MMZC KLAX KOAK KORD KDEN KLAS KPHX KDFW', prop: '', far: '' },
    VIV: { hubs: 'MMMY MMMX MMGL MMUN', main: 'MMMY MMMX MMGL MMUN MMTJ MMCU MMCL MMHO MMMD MMVR MMOX MMPR MMSD MMTC MMAS KIAH KLAS KSAT KDFW KLAX', prop: '', far: '' },
    BAW: { hubs: 'EGLL', main: 'EGLL KJFK KBOS KORD KLAX KSFO KSEA KIAD KMIA KDFW KIAH KPHX KDEN KATL CYYZ CYUL CYVR MMMX MMUN', prop: '', far: '' },
    DLH: { hubs: 'EDDF', main: 'EDDF KJFK KBOS KORD KLAX KSFO KSEA KIAD KMIA KDFW KIAH KDEN KATL CYYZ CYUL CYVR MMMX', prop: '', far: '' },
    AFR: { hubs: 'LFPG', main: 'LFPG KJFK KBOS KORD KLAX KSFO KSEA KIAD KMIA KATL KIAH CYYZ CYUL CYVR MMMX MMUN', prop: '', far: '' },
    KLM: { hubs: 'EHAM', main: 'EHAM KJFK KBOS KORD KLAX KSFO KATL KIAD KIAH CYYZ CYUL CYVR CYYC CYEG MMMX MMUN', prop: '', far: '' },
    UAE: { hubs: 'OMDB', main: 'OMDB KJFK KLAX KSFO KIAD KMCO KDFW KIAH KORD KBOS KSEA CYYZ CYUL', prop: '', far: '' },
    QTR: { hubs: 'OTHH', main: 'OTHH KJFK KLAX KORD KIAD KMIA KDFW KIAH KATL KBOS KSEA KSFO CYUL CYYZ', prop: '', far: '' },
    SIA: { hubs: 'WSSS', main: 'WSSS KJFK KLAX KSFO KSEA CYVR', prop: '', far: '' },
    ANA: { hubs: 'RJTT', main: 'RJTT KLAX KSFO KSEA KORD KJFK KIAD KIAH PHNL CYVR MMMX', prop: '', far: '' },
    JAL: { hubs: 'RJTT', main: 'RJTT KLAX KSFO KSEA KORD KJFK KBOS KDFW PHNL CYVR', prop: '', far: '' },
    QFA: { hubs: 'YSSY', main: 'YSSY KLAX KSFO KDFW KJFK PHNL CYVR', prop: '', far: '' },
    CPA: { hubs: 'VHHH', main: 'VHHH KLAX KSFO KJFK KORD KBOS KDFW KSEA CYVR CYYZ', prop: '', far: '' },
    THY: { hubs: 'LTFM', main: 'LTFM KJFK KBOS KORD KLAX KSFO KSEA KIAD KMIA KATL KIAH KDFW CYYZ CYUL CYVR MMMX MMUN', prop: '', far: '' },
    FDX: { hubs: 'KMEM KIND KOAK KAFW PANC', main: 'KMEM KIND KOAK KAFW PANC KLAX KSEA KDEN KORD KEWR KBOS KATL KMIA KPHX KMSP KDFW CYYZ CYVR CYMX', prop: '', far: '' },
    UPS: { hubs: 'KSDF KPHL KONT KDFW PANC', main: 'KSDF KPHL KONT KDFW PANC KOAK KSEA KDEN KORD KRFD KEWR KBOS KATL KMIA KPHX KMSP CYYZ CYVR CYHM', prop: '', far: '' }
  };
  // Colours are simple schemes of our own, in linear light: body, belly, tail, tail accent, engines, lettering. pattern picks the tail design
  const A = (id, icao, name, call, fleet, colours, pattern, font, emblem = '') => ({ id, icao, name, call, fleet, colours, pattern, font, emblem, net: Object.fromEntries(Object.entries(ROUTES[id]).map(([k, v]) => [k, v ? v.split(' ') : []])) });
  FS.AIRLINES = [
    A('ACA', 'ACA', 'Air Canada', 'Air Canada', ['b73m', 'a20c', 'a319', 'a321', 'bcs3', 'b788', 'b789', 'b77w', 'a333', 'e170', 'crj9', 'dh8d'], [[.78, .78, .77], [.10, .10, .11], [.020, .020, .022], [.46, .022, .025], [.020, .020, .022], [.020, .020, .022]], 4, '800 100px "Arial Narrow", Arial, sans-serif', 'maple'),
    A('WJA', 'WJA', 'WestJet', 'WestJet', ['b73m', 'b738', 'b737', 'b789', 'dh8d'], [[.78, .79, .79], [.62, .64, .66], [.012, .035, .095], [.010, .32, .33], [.012, .035, .095], [.012, .040, .105]], 1, '700 100px Verdana, Arial, sans-serif'),
    A('POE', 'POE', 'Porter', 'Porter', ['e295', 'dh8d'], [[.80, .80, .78], [.72, .72, .71], [.010, .022, .070], [.56, .57, .58], [.010, .022, .070], [.010, .022, .070]], 2, '700 104px Georgia, serif'),
    A('TSC', 'TSC', 'Air Transat', 'Air Transat', ['a321', 'a332', 'a333'], [[.78, .79, .80], [.22, .42, .62], [.008, .11, .36], [.16, .50, .74], [.70, .71, .72], [.008, .09, .32]], 3, 'italic 700 96px Arial, sans-serif'),
    A('FLE', 'FLE', 'Flair', 'Flair', ['b73m', 'b738'], [[.78, .78, .77], [.018, .018, .020], [.30, .58, .015], [.018, .018, .020], [.30, .58, .015], [.018, .018, .020]], 1, '900 108px Arial, sans-serif'),
    A('AAL', 'AAL', 'American', 'American', ['b738', 'b73m', 'a319', 'a20c', 'a321', 'b772', 'b77w', 'b788', 'b789', 'e170', 'crj7', 'crj9'], [[.62, .64, .66], [.62, .64, .66], [.62, .64, .66], [.50, .015, .03], [.62, .64, .66], [.03, .06, .14]], 5, '700 96px Arial, sans-serif', 'wing'),
    A('DAL', 'DAL', 'Delta', 'Delta', ['b738', 'b739', 'b717', 'b752', 'b753', 'b763', 'b764', 'a319', 'a20c', 'a321', 'a332', 'a333', 'a339', 'a359', 'bcs1', 'bcs3', 'e170', 'crj7', 'crj9'], [[.78, .78, .78], [.012, .025, .10], [.012, .025, .10], [.55, .02, .045], [.012, .025, .10], [.012, .025, .10]], 4, '700 104px Arial, sans-serif', 'delta'),
    A('UAL', 'UAL', 'United', 'United', ['b737', 'b738', 'b739', 'b73m', 'a319', 'a20c', 'a321', 'b752', 'b753', 'b763', 'b764', 'b772', 'b77w', 'b788', 'b789', 'b78x', 'e170', 'crj2', 'crj7'], [[.78, .78, .78], [.45, .50, .58], [.010, .045, .24], [.10, .30, .62], [.010, .045, .24], [.010, .035, .18]], 4, '600 100px Arial, sans-serif', 'globe'),
    A('SWA', 'SWA', 'Southwest', 'Southwest', ['b737', 'b738', 'b73m'], [[.020, .06, .42], [.020, .06, .42], [.50, .02, .03], [.75, .42, .015], [.020, .06, .42], [.75, .75, .75]], 6, '700 96px Arial, sans-serif', 'heart'),
    A('ASA', 'ASA', 'Alaska', 'Alaska', ['b737', 'b738', 'b739', 'b73m', 'e170'], [[.78, .78, .78], [.008, .06, .16], [.008, .06, .16], [.22, .52, .10], [.008, .06, .16], [.008, .06, .16]], 4, 'italic 800 104px Georgia, serif', 'peak'),
    A('JBU', 'JBU', 'JetBlue', 'JetBlue', ['a20c', 'a321', 'bcs3'], [[.78, .78, .78], [.70, .72, .75], [.008, .035, .20], [.10, .28, .60], [.008, .035, .20], [.008, .035, .20]], 7, '700 100px Verdana, sans-serif', 'squares'),
    A('FFT', 'FFT', 'Frontier', 'Frontier', ['a320', 'a20c', 'a321'], [[.78, .78, .78], [.70, .70, .70], [.010, .14, .06], [.40, .42, .43], [.010, .14, .06], [.010, .14, .06]], 7, 'italic 700 96px Arial, sans-serif', 'leaf'),
    A('HAL', 'HAL', 'Hawaiian', 'Hawaiian', ['b717', 'a332', 'a321'], [[.78, .78, .78], [.70, .70, .72], [.12, .015, .16], [.55, .05, .28], [.70, .70, .72], [.12, .015, .16]], 4, '600 96px Georgia, serif', 'flower'),
    A('AAY', 'AAY', 'Allegiant', 'Allegiant', ['a20c', 'a319', 'b73m'], [[.78, .78, .78], [.70, .70, .72], [.008, .035, .20], [.75, .28, .01], [.70, .70, .72], [.008, .035, .20]], 4, '700 96px Arial, sans-serif', 'sun'),
    A('AMX', 'AMX', 'Aeroméxico', 'Aeromexico', ['b738', 'b73m', 'b788', 'b789', 'e190'], [[.78, .78, .78], [.40, .42, .46], [.010, .035, .16], [.55, .02, .04], [.010, .035, .16], [.010, .035, .16]], 4, '600 96px Arial, sans-serif', 'head'),
    A('VOI', 'VOI', 'Volaris', 'Volaris', ['a320', 'a20c', 'a321'], [[.78, .78, .78], [.70, .70, .70], [.025, .02, .03], [.55, .03, .30], [.55, .03, .30], [.025, .02, .03]], 7, '700 100px Verdana, sans-serif', 'cross'),
    A('VIV', 'VIV', 'Viva', 'Aeroenlaces', ['a320', 'a20c', 'a321'], [[.78, .78, .78], [.010, .22, .06], [.010, .22, .06], [.45, .55, .05], [.010, .22, .06], [.010, .22, .06]], 4, 'italic 800 110px Arial, sans-serif', 'star'),
    A('BAW', 'BAW', 'British Airways', 'Speedbird', ['a388', 'a35k', 'b772', 'b77w', 'b788', 'b789', 'b78x'], [[.78, .78, .78], [.010, .030, .13], [.010, .030, .13], [.50, .015, .03], [.010, .030, .13], [.010, .030, .13]], 5, '600 92px Georgia, serif', 'ribbon'),
    A('DLH', 'DLH', 'Lufthansa', 'Lufthansa', ['b744', 'b748', 'a388', 'a359', 'a343', 'a346', 'a333', 'b789'], [[.78, .78, .78], [.70, .70, .72], [.006, .018, .075], [.78, .78, .78], [.70, .70, .72], [.006, .018, .075]], 4, '700 100px Arial, sans-serif', 'crane'),
    A('AFR', 'AFR', 'Air France', 'Air France', ['a359', 'a332', 'b772', 'b77w', 'b789'], [[.78, .78, .78], [.72, .72, .73], [.78, .78, .78], [.010, .035, .22], [.70, .70, .72], [.010, .030, .16]], 8, '700 96px Arial, sans-serif', ''),
    A('KLM', 'KLM', 'KLM', 'KLM', ['a332', 'a333', 'b772', 'b77w', 'b789', 'b78x'], [[.10, .38, .66], [.78, .78, .78], [.78, .78, .78], [.010, .19, .50], [.70, .70, .72], [.75, .76, .78]], 4, '800 110px Arial, sans-serif', 'crown'),
    A('UAE', 'UAE', 'Emirates', 'Emirates', ['a388', 'b77w', 'a359'], [[.78, .78, .78], [.78, .78, .78], [.78, .78, .78], [.45, .012, .018], [.70, .70, .72], [.42, .24, .04]], 9, '700 106px Georgia, serif', ''),
    A('QTR', 'QTR', 'Qatar', 'Qatari', ['a388', 'a359', 'a35k', 'b77w', 'b788', 'b789'], [[.60, .61, .62], [.60, .61, .62], [.60, .61, .62], [.13, .008, .045], [.60, .61, .62], [.13, .008, .045]], 4, '600 104px Georgia, serif', 'oryx'),
    A('SIA', 'SIA', 'Singapore Airlines', 'Singapore', ['a388', 'a359', 'b78x', 'b77w'], [[.78, .78, .78], [.78, .78, .78], [.008, .020, .095], [.62, .36, .05], [.70, .70, .72], [.008, .020, .095]], 4, '600 92px Georgia, serif', 'bird'),
    A('ANA', 'ANA', 'ANA', 'All Nippon', ['b77w', 'b788', 'b789', 'b78x'], [[.78, .78, .78], [.62, .63, .65], [.008, .045, .26], [.10, .42, .72], [.62, .63, .65], [.008, .045, .26]], 4, '800 110px Arial, sans-serif', 'slash'),
    A('JAL', 'JAL', 'Japan Airlines', 'Japanair', ['a35k', 'b77w', 'b788', 'b789'], [[.78, .78, .78], [.78, .78, .78], [.78, .78, .78], [.52, .010, .012], [.70, .70, .72], [.02, .02, .022]], 4, '700 96px Arial, sans-serif', 'circlebird'),
    A('QFA', 'QFA', 'Qantas', 'Qantas', ['a388', 'b789', 'a332', 'a333'], [[.78, .78, .78], [.78, .78, .78], [.55, .012, .016], [.78, .78, .78], [.70, .70, .72], [.02, .02, .022]], 4, 'italic 700 104px Arial, sans-serif', 'roo'),
    A('CPA', 'CPA', 'Cathay Pacific', 'Cathay', ['a35k', 'a359', 'b77w', 'a333'], [[.78, .78, .78], [.60, .62, .62], [.004, .12, .11], [.78, .78, .78], [.70, .70, .72], [.004, .12, .11]], 4, '600 92px Georgia, serif', 'brush'),
    A('THY', 'THY', 'Turkish Airlines', 'Turkish', ['a359', 'a333', 'a332', 'b77w', 'b789'], [[.78, .78, .78], [.62, .63, .65], [.55, .010, .018], [.78, .78, .78], [.62, .63, .65], [.03, .05, .12]], 4, '700 92px Arial, sans-serif', 'goose'),
    A('FDX', 'FDX', 'FedEx', 'FedEx', ['b752', 'b763', 'b772', 'md11', 'a306'], [[.78, .78, .78], [.62, .63, .65], [.045, .010, .16], [.68, .16, .005], [.62, .63, .65], [.045, .010, .16]], 1, '800 112px Arial, sans-serif', ''),
    A('UPS', 'UPS', 'UPS', 'UPS', ['b752', 'b763', 'a306', 'b744', 'b748'], [[.78, .78, .78], [.62, .63, .65], [.045, .016, .004], [.62, .33, .010], [.62, .63, .65], [.045, .016, .004]], 4, '800 112px Arial, sans-serif', 'shield')
  ];
  FS.airline = id => FS.AIRLINES.find(a => a.id === id) || null;
  // places outside the map that long flights go to: name, lat, lon
  const FAR = FS.FARPORTS = { EGLL: ['London Heathrow', 51.47, -.45], LFPG: ['Paris', 49.01, 2.55], EDDF: ['Frankfurt', 50.03, 8.57], RJAA: ['Tokyo', 35.76, 140.39], VHHH: ['Hong Kong', 22.31, 113.91], KLAX: ['Los Angeles', 33.94, -118.41], KSFO: ['San Francisco', 37.62, -122.38], KJFK: ['New York', 40.64, -73.78], KLAS: ['Las Vegas', 36.08, -115.15], KPHX: ['Phoenix', 33.43, -112.01], PHNL: ['Honolulu', 21.32, -157.92], KMCO: ['Orlando', 28.43, -81.31], KFLL: ['Fort Lauderdale', 26.07, -80.15], KBOS: ['Boston', 42.36, -71.01], LEBL: ['Barcelona', 41.3, 2.08], LPPT: ['Lisbon', 38.77, -9.13], MMUN: ['Cancun', 21.04, -86.87], MUVR: ['Varadero', 23.03, -81.44], EHAM: ['Amsterdam', 52.31, 4.76], LEMD: ['Madrid', 40.47, -3.56], OMDB: ['Dubai', 25.25, 55.36], OTHH: ['Doha', 25.27, 51.61], WSSS: ['Singapore', 1.36, 103.99], RJTT: ['Tokyo Haneda', 35.55, 139.78], YSSY: ['Sydney', -33.95, 151.18], LTFM: ['Istanbul', 41.26, 28.74] };
  // Works from the airport list alone, so it needs neither the map nor a loaded airport
  let idx = null, idxN = 0; const info = id => { const total = (FS.CANADA || []).length + (FS.NEAR || []).length + (FS.USMX || []).length; if (!idx || idxN !== total) { idxN = total; idx = new Map(); for (const r of (FS.CANADA || []).concat(FS.NEAR || [], FS.USMX || [])) idx.set(r[0], { id: r[0], name: r[1], town: r[2], lat: r[3], lon: r[4], kind: r[6], len: Math.max(0, ...r[8].filter(s => s[6] === 0).map(s => s[4])) }); } const f = FAR[id]; return idx.get(id) || (f ? { id, name: f[0], town: f[0], lat: f[1], lon: f[2], kind: 'L', len: 4000, far: true } : null); };
  FS.portInfo = info;
  const km = (a, b) => { const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
  // runway metres needed, and sensible ranges in km
  const NEED = FS.FLEETNEED = { dh8d: [1200, 120, 1500], e295: [1700, 300, 4800], a320: [1800, 350, 5200], b738: [1850, 350, 5200], b744: [2900, 3200, 14500], a388: [2900, 3500, 15500] };
  for (const [L, n] of [['e170 e190 crj2 crj7 crj9', [1650, 200, 3000]], ['b717', [1700, 150, 3500]], ['b737 b73m b739 a319 a20c a321 bcs1 bcs3 b752 b753', [1850, 350, 5500]], ['b763 b764 b772 b77w b788 b789 b78x a306 a332 a333 a339 a343 a346 a359 a35k md11 b748', [2500, 3200, 14500]]]) for (const t of L.split(' ')) NEED[t] = n;
  const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'niner'], pick = (r, L) => L[Math.min(L.length - 1, Math.floor(r() * L.length))];
  const WIDE = FS.WIDE = new Set('b703 b742 b744 b748 b74s b762 b763 b764 b772 b77w b779 b788 b789 b78x a306 a310 a332 a333 a339 a343 a346 a359 a35k a388 a3st md11 dc10 l101 dc8 il62 il96 vc10'.split(' '));
  function option(al, home) { const cargo = /FDX|UPS/.test(al.id); // every sensible [type, other airport, weight] for this airline here
    const O = [], hub = al.net.hubs, kin = t => t === 'dh8d' ? 0 : WIDE.has(t) ? 1 : 2, many = [0, 0, 0]; for (const t of al.fleet) many[kin(t)]++; /* ten kinds of jet do not make ten times the flights */ for (const t of al.fleet) { const [need, lo0, hi] = NEED[t], lo = cargo ? Math.min(lo0, 700) : lo0, prop = t === 'dh8d', part = (kin(t) === 2 ? Math.min(2, many[2]) : 1) / many[kin(t)]; if (home.len < need) continue; let L = prop ? al.net.prop : al.net.main; const listed = L.includes(home.id); if (!listed && !(prop && home.len < 1800)) continue; if (!listed) L = hub;
      if (!prop && !home.far && hub.includes(home.id)) L = [...L, ...al.net.far]; for (const id of L) { if (id === home.id) continue; const o = info(id); if (!o || o.len < need) continue; const d = km(home, o); if (d < lo || d > hi || WIDE.has(t) && !o.far && !cargo) continue; if (o.far && d > 6500 && !WIDE.has(t)) continue; const h = hub.includes(id), H = hub.includes(home.id); if (!h && !H && !o.far && listed) continue; O.push([t, id, (h ? 3 : 1) * (o.far ? WIDE.has(t) ? .25 : .5 : 1) * (prop ? 1.1 : 1.6) * part]); } }
    return O;
  }
  // rng: () => 0..1. airport: an airport object or id. kind: 'dep' or 'arr'. airline: optional id to insist on. Returns null where no airliner can operate
  // Which airliners each airline flies or used to fly, its regional partners included. (`fleet` above is what the computer's traffic uses: what they fly these days.)
  const FLIES = {
    ACA: 'b73m b788 b789 b77w b772 a20c a319 a321 a333 bcs3 dh8d e170 e190 crj9 crj2 b744 b742 b762 b763 b727 b732 a343 dc8 dc9 l101',
    WJA: 'b73m b738 b737 b789 b763 dh8d b732',
    POE: 'e295 e95e dh8d',
    TSC: 'a321 a332 a333 a310 l101 b752 b738',
    FLE: 'b73m b738',
    AAL: 'b738 b73m b772 b77w b788 b789 a319 a20c a321 e170 e190 e145 crj2 crj7 crj9 b752 b762 b763 a306 a332 a333 md80 md11 dc10 b727 b703 b74s ba11 f100 b461',
    DAL: 'b717 b738 b739 b752 b753 b763 b764 a319 a20c a321 a332 a333 a339 a359 bcs1 bcs3 e170 crj2 crj7 crj9 e145 b744 b772 b737 b732 b762 b727 md80 md11 l101 dc8 dc9 dc10 a310',
    UAL: 'b737 b738 b739 b73m b752 b753 b763 b764 b772 b77w b788 b789 b78x a319 a20c a321 e170 e145 crj2 crj7 b744 b742 b74s b727 b732 b762 dc8 dc10',
    SWA: 'b737 b738 b73m b732 b727',
    ASA: 'b737 b738 b739 b73m b789 e170 a319 a20c a321 md80 b727 b732 dh8d crj7',
    JBU: 'a20c a321 bcs3 e190',
    FFT: 'a320 a20c a321 a319 a318 b732',
    HAL: 'b717 a332 a321 b789 b763 dc9 dc8 dc10',
    AAY: 'a20c a319 b73m md80 b752',
    AMX: 'b738 b73m b737 b788 b789 e170 e190 e145 b752 b762 b763 b772 dc8 dc9 dc10 md80',
    VOI: 'a320 a20c a319 a321',
    VIV: 'a320 a20c a321',
    BAW: 'a319 a320 a20c a321 a388 a35k b772 b77w b788 b789 b78x e190 e170 a318 b744 b742 b752 b763 b732 b703 vc10 ba11 l101 dc10 b461',
    DLH: 'a319 a320 a20c a321 a333 a332 a343 a346 a359 a388 b744 b748 b789 crj9 e190 a306 a310 b703 b727 b732 b742 dc10 crj2 crj7 b461',
    AFR: 'a318 a319 a20c a332 a359 bcs3 b772 b77w b789 e170 e190 a388 a343 a310 b744 b742 b732 b727 b703 crj7 e145',
    KLM: 'b737 b738 b739 a321 a332 a333 b772 b77w b789 b78x e170 e190 e295 e95e b744 b742 b763 a310 dc8 dc9 dc10 md11 f100',
    UAE: 'a388 b77w b772 a359 a332 a343 a310 a306 b727',
    QTR: 'a388 a359 a35k a332 a333 b77w b772 b788 b789 a20c b73m b748 a346 a319 a306 b727',
    SIA: 'a388 a359 b78x b73m b738 b77w b772 b744 b742 a333 a343 a310 b752 b727 b703 dc10 b732',
    ANA: 'b738 b763 b772 b77w b788 b789 b78x a320 a321 a388 dh8d b744 b742 a20c l101 b727 b732 b762 b737',
    JAL: 'b738 b763 b788 b789 b772 b77w a359 a35k e170 e190 b744 b742 b762 dc8 dc10 md11 a306 b727',
    QFA: 'a388 b738 a332 a333 b789 a321 dh8d b717 bcs3 e190 b744 b742 b74s b763 b762 b703',
    CPA: 'a333 a359 a35k b77w a321 b744 b748 b742 a343 a346 l101 b703',
    THY: 'a319 a20c a321 a332 a333 a359 b738 b739 b73m b77w b789 a343 a310 b727 dc9 dc10',
    FDX: 'b752 b763 b772 md11 dc10 b727 a306 a310 b742',
    UPS: 'b752 b763 a306 b744 b748 md11 b727 b742 dc8'
  }; for (const k in FLIES) FLIES[k] = new Set(FLIES[k].split(' '));
  FS.flies = (air, type) => !air || !FLIES[air] || FLIES[air].has(type); FS.fliers = type => FS.AIRLINES.filter(a => FLIES[a.id] && FLIES[a.id].has(type));
  FS.newFlight = function (rng, airport, kind = 'dep', airline, only) { // only: insist on this type
    const home = info(typeof airport === 'string' ? airport : airport.id); if (!home) return null; const all = []; for (const al of FS.AIRLINES) if (!airline || al.id === airline) { const O0 = option(al, home), O = only ? O0.filter(x => x[0] === only) : O0, w = Math.min(6, O.length) * (al.id === 'ACA' ? 2.4 : al.id === 'WJA' ? 1.5 : 1) * (al.net.hubs.includes(home.id) ? 2 : 1); if (O.length) all.push([al, O, w]); } if (!all.length) return null;
    const draw = (L, w) => { let s = 0; for (const x of L) s += w(x); let q = rng() * s; for (const x of L) if ((q -= w(x)) <= 0) return x; return L[L.length - 1]; }, [al, O] = draw(all, x => x[2]), [type, other] = draw(O, x => x[2]);
    let call = al.call, base = 100, top = 1000; if (/^(dh8d|e170|crj9)$/.test(type) && al.id === 'ACA') { call = 'Jazz'; base = 8000; top = 9000; } else if (type === 'dh8d' && al.id === 'WJA') { call = 'Encore'; base = 3000; top = 3700; } else if (al.id === 'POE') { base = type === 'e295' ? 200 : 2100; top = type === 'e295' ? 900 : 2900; } else if (al.id === 'FLE') { base = 500; top = 999; } const num = base + Math.floor(rng() * (top - base)), hv = type === 'a388' ? ' super' : WIDE.has(type) ? ' heavy' : '';
    return { airline: al.id, type, num, reg: (l => l(al.net.hubs[0]))(h => { const c = n => Array(n).fill(0).map(() => String.fromCharCode(65 + Math.floor(rng() * 25.99))).join(''); return /^C/.test(h) ? 'C-' + pick(rng, ['F', 'G']) + c(3) : /^(K|P|TJ)/.test(h) ? 'N' + (100 + Math.floor(rng() * 899)) + c(2) : /^MM/.test(h) ? 'XA-' + c(3) : ({ EG: 'G-', ED: 'D-A', LF: 'F-G', EH: 'PH-', OM: 'A6-', OT: 'A7-', WS: '9V-', RJ: 'JA', YS: 'VH-', VH: 'B-H', LT: 'TC-' }[h.slice(0, 2)] || '') + c(3); }), call: { show: `${call} ${num}${hv}`, say: `${call} ${String(num).split('').map(d => words[+d]).join(' ')}${hv}` }, from: kind === 'arr' ? other : home.id, to: kind === 'arr' ? home.id : other };
  };
})();

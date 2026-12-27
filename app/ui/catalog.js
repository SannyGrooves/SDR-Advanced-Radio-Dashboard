/* catalog.js - frequencies of digital modes, weak-signal modes and satellites, to tune to. The app does not decode any of
 * these yet (see missingfeatures.md); these are the usual, published frequencies, in kHz. Data modes in USB are dial
 * frequencies. Satellites change: the app says so next to the list. */
export const TEXT_MODES = [
  { id: 'APRS', what: 'cat_aprs', f: [[144800, 'fm', 'Europa'], [144390, 'fm', 'Noord-Amerika'], [145825, 'fm', 'ISS']] },
  { id: 'RTTY', what: 'cat_rtty', f: [[4582, 'usb', 'DWD Pinneberg'], [7645, 'usb', 'DWD Pinneberg'], [10099.8, 'usb', 'DWD Pinneberg'], [14080, 'usb', '20 m']] },
  { id: 'NAVTEX', what: 'cat_navtex', f: [[517, 'usb', '518 kHz'], [489, 'usb', '490 kHz'], [4208.5, 'usb', '4209,5 kHz']] },
  { id: 'CW', what: 'cat_cw', f: [[7020, 'cw', '40 m'], [14030, 'cw', '20 m'], [21030, 'cw', '15 m']] },
  { id: 'PSK31', what: 'cat_psk', f: [[3580, 'usb', '80 m'], [7040, 'usb', '40 m'], [14070, 'usb', '20 m']] },
  { id: 'WEFAX', what: 'cat_wefax', f: [[3853.1, 'usb', 'DWD Pinneberg'], [7878.1, 'usb', 'DWD Pinneberg'], [13880.6, 'usb', 'DWD Pinneberg']] },
  { id: 'SSTV', what: 'cat_sstv', f: [[14230, 'usb', '20 m'], [3730, 'lsb', '80 m'], [145800, 'fm', 'ISS']] },
  { id: 'AIS', what: 'cat_ais', f: [[161975, 'fm', 'AIS 1'], [162025, 'fm', 'AIS 2']] },
  { id: 'ACARS', what: 'cat_acars', f: [[131525, 'am', 'Europa'], [131725, 'am', 'Europa'], [131550, 'am', 'wereldwijd']] },
  { id: 'ADS-B', what: 'cat_adsb', f: [[1090000, 'am', '1090 MHz']] },
  { id: 'POCSAG', what: 'cat_pocsag', f: [[439987.5, 'fm', 'DAPNET']] },
  { id: 'DSC', what: 'cat_dsc', f: [[156525, 'fm', 'kanaal 70'], [2186.5, 'usb', '2187,5 kHz']] }
];
export const WEAK_MODES = [
  { id: 'FT8', what: 'cat_ft8', f: [1840, 3573, 7074, 10136, 14074, 18100, 21074, 24915, 28074, 50313, 144174].map(f => [f, 'usb']) },
  { id: 'FT4', what: 'cat_ft4', f: [3575, 7047.5, 10140, 14080, 18104, 21140, 24919, 28180, 50318, 144170].map(f => [f, 'usb']) },
  { id: 'WSPR', what: 'cat_wspr', f: [1836.6, 3568.6, 7038.6, 10138.7, 14095.6, 18104.6, 21094.6, 24924.6, 28124.6, 50293, 144489].map(f => [f, 'usb']) },
  { id: 'JS8', what: 'cat_js8', f: [3578, 7078, 10130, 14078, 18104, 21078, 24922, 28078].map(f => [f, 'usb']) },
  { id: 'MSK144', what: 'cat_msk', f: [50280, 144360].map(f => [f, 'usb']) }
];
export const SATELLITES = [
  { id: 'ISS', what: 'cat_iss', f: [[145800, 'fm', 'spraak'], [437800, 'fm', 'repeater'], [145825, 'fm', 'APRS']] },
  { id: 'Meteor-M', what: 'cat_meteor', f: [[137900, 'fm', 'LRPT'], [137100, 'fm', 'LRPT']] },
  { id: 'SO-50', what: 'cat_so50', f: [[436795, 'fm', 'repeater']] },
  { id: 'RS-44', what: 'cat_rs44', f: [[435605, 'cw', 'baken'], [435640, 'usb', 'transponder']] },
  { id: 'H I', what: 'cat_hi', f: [[1420405.75, 'usb', '21 cm']] }
];

// Currency display per Engine's RGS table. Amounts are integers with six implied decimals.
export const API = 1_000_000;
const META = {
  USD: ['$', 2], CAD: ['CA$', 2], JPY: ['¥', 0], EUR: ['€', 2], RUB: ['₽', 2], CNY: ['CN¥', 2], PHP: ['₱', 2], INR: ['₹', 2], IDR: ['Rp', 0], KRW: ['₩', 0],
  BRL: ['R$', 2], MXN: ['MX$', 2], DKK: ['kr', 2, 1], PLN: ['zł', 2, 1], VND: ['₫', 0, 1], TRY: ['₺', 2], CLP: ['CLP', 0, 1], ARS: ['ARS', 2, 1], PEN: ['S/', 2],
  NGN: ['₦', 2], SAR: ['SAR', 2, 1], ILS: ['₪', 2], AED: ['AED', 2, 1], TWD: ['NT$', 2], NOK: ['kr', 2, 1], KWD: ['KD', 3], JOD: ['JD', 3], CRC: ['₡', 2],
  TND: ['TND', 3, 1], SGD: ['SG$', 2], MYR: ['RM', 2], OMR: ['OMR', 3, 1], QAR: ['QAR', 2, 1], BHD: ['BD', 3], PKR: ['₨', 2], EGP: ['EGP', 2, 1], NZD: ['NZ$', 2],
  BOB: ['Bs', 2], GHS: ['GH₵', 2], KES: ['KSh', 2], MAD: ['MAD', 2, 1], BAM: ['KM', 2], ISK: ['kr', 0, 1], TZS: ['TSh', 2], UGX: ['USh', 0], XOF: ['CFA', 0, 1],
  AUD: ['A$', 2], BWP: ['P', 2], GEL: ['₾', 2], HNL: ['L', 2], JMD: ['J$', 2], KGS: ['KGS', 2, 1], MZN: ['MZN', 2, 1], PGK: ['K', 2], TMT: ['TMT', 2, 1],
  TTD: ['TT$', 2], UAH: ['₴', 2], XCD: ['EC$', 2], APE: ['APE', 4, 1], BCH: ['BCH', 6, 1], BNB: ['BNB', 6, 1], BTC: ['BTC', 6, 1], BUSD: ['BUSD', 2, 1],
  CRO: ['CRO', 4, 1], DAI: ['DAI', 2, 1], DOGE: ['DOGE', 4, 1], EOS: ['EOS', 4, 1], ETH: ['ETH', 6, 1], LINK: ['LINK', 4, 1], LTC: ['LTC', 6, 1], POL: ['POL', 4, 1],
  SAND: ['SAND', 4, 1], SHIB: ['SHIB', 0, 1], SOL: ['SOL', 6, 1], TRUMP: ['TRUMP', 4, 1], TRX: ['TRX', 4, 1], UNI: ['UNI', 4, 1], USDC: ['USDC', 2, 1],
  USDT: ['USDT', 2, 1], XRP: ['XRP', 4, 1], XGC: ['GC', 2, 1], XSC: ['SC', 2, 1], XEC: ['SC', 2, 1], XRC: ['SC', 2, 1], WRW: ['SC', 2, 1],
  FUN: ['FUN', 2, 1],
};
export function currencyMeta(code) {
  const m = META[code];
  if (m) return { symbol: m[0], decimals: m[1], after: !!m[2] };
  const safe = /^[A-Z0-9]{2,6}$/.test(code || '') ? code : '';
  return { symbol: safe, decimals: 2, after: true };
}
function group(intStr) { return intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
/** Formats API units. mode 'balance' uses currency decimals; 'win' shows the exact value (up to 6 dp). */
export function format(amount, code, mode = 'win') {
  const m = currencyMeta(code); const neg = amount < 0; let a = Math.abs(Math.round(amount));
  let dp = m.decimals;
  if (mode === 'win') { while (dp < 6 && a % (10 ** (6 - dp)) !== 0) dp++; }
  if (mode === 'count') mode = 'balance';      // in-flight count-ups use the currency's own decimals
  const scaled = mode === 'win' ? a / 10 ** (6 - dp) : Math.round(a / 10 ** (6 - dp));
  const s = String(scaled).padStart(dp + 1, '0');
  const num = group(s.slice(0, s.length - dp)) + (dp ? '.' + s.slice(s.length - dp) : '');
  const out = m.symbol ? (m.after ? `${num} ${m.symbol}` : `${m.symbol}${num}`) : num;
  return (neg ? '−' : '') + out;
}
/** Payout of a book (hundredths of a base bet) for a base bet in API units — exact integer math. */
export const payoutOf = (hundredths, betApi) => Math.round(hundredths * betApi / 100);

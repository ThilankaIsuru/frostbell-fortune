// Player-facing text. `social` replaces every phrase restricted for stake.us (Engine
// jurisdiction requirements); tests/social_scan.mjs scans the running game for leaks.
const BASE = {
  balance: 'BALANCE', bet: 'BET', win: 'WIN', totalWin: 'TOTAL WIN', tumbleWin: 'TUMBLE WIN', spin: 'Spin', stop: 'Stop',
  auto: 'Autoplay', turbo: 'Turbo', sound: 'Sound', menu: 'Menu', info: 'Game info', settings: 'Settings',
  buyFeature: 'BUY FEATURE', buy: 'BUY', buyTitle: 'Buy a free-spins feature', cost: 'COST', confirmBuy: 'BUY FEATURE', cancel: 'CANCEL',
  buyNote: 'The feature starts immediately. The cost is debited when the round starts.',
  modeWinter: 'Winter Sleigh', modeAurora: 'Aurora Sleigh',
  modeWinterDesc: '15 free spins', modeAuroraDesc: '20 free spins starting at ×2',
  freeSpins: 'FREE SPINS', freeSpinsLeft: 'FREE SPINS LEFT', multiplier: 'MULTIPLIER', extra: '+5 FREE SPINS',
  fsIntroBody: 'Ornaments that land on a winning free spin add to the multiplier for the rest of the feature.',
  fsIntroBought: 'Feature started', pressStart: 'TAP TO START', youWon: 'YOU WON', inSpins: n => `IN ${n} FREE SPINS`,
  insufficient: 'Insufficient balance for this bet.', insufficientBuy: 'Insufficient balance for this feature.',
  autoTitle: 'Autoplay', autoRounds: 'Number of spins', autoStopFeature: 'Stop when free spins start', autoStopWin: 'Stop if a single win exceeds',
  autoStopLoss: 'Stop if balance decreases by', autoStart: 'START AUTOPLAY', autoLeft: n => `AUTO ${n}`, none: 'Off',
  replayTitle: 'Replay', replayPlay: 'PLAY REPLAY', replayAgain: 'PLAY AGAIN', replayMode: 'MODE', replayBet: 'BET', replayCost: 'REAL COST', replayMult: 'COST MULTIPLIER', replayWin: 'WIN', replayPayout: 'PAYOUT',
  loading: 'Loading', tapToPlay: 'PLAY', errorTitle: 'Something went wrong', reload: 'RELOAD',
  matchRule: '8+ MATCHING SYMBOLS WIN ANYWHERE',
  practice: 'PRACTICE — VIRTUAL CREDIT, NO REAL VALUE', demoRound: 'DEMO ROUND — BALANCE UNCHANGED',
  rtp: 'RTP', net: 'NET', session: 'SESSION', maxWin: 'MAX WIN', bigWin: ['BIG WIN', 'SUPER WIN', 'MEGA WIN', 'EPIC WIN'],
  paysLabel: 'pays', pay: 'Pays',
  err: { ERR_IPB: 'Insufficient balance.', ERR_GLE: 'Gambling limits reached for this session.', ERR_LOC: 'This game is not available in your location.', ERR_IS: 'Your session has expired. Please reload the game.', ERR_ATE: 'Your session has expired. Please reload the game.', ERR_VAL: 'The request was rejected. Please reload the game.', ERR_MAINTENANCE: 'The game is under maintenance. Please try again later.', PAUSED: 'New rounds are paused at the moment. Please try again shortly.', ERR_GEN: 'A server error occurred. Please try again.', NET: 'Connection lost. Retrying…', CONNECT: 'Unable to connect to the game server.', REPLAY: 'This replay could not be loaded.' },
};
const SOCIAL = {
  bet: 'PLAY', buyFeature: 'GET BONUS', buy: 'GET', buyTitle: 'Get a free-spins feature', cost: 'PLAY FOR', confirmBuy: 'GET BONUS',
  buyNote: 'The feature starts immediately. The play amount is deducted when the round starts.',
  insufficient: 'Insufficient balance for this play.', insufficientBuy: 'Insufficient balance for this feature.',
  replayBet: 'PLAY AMOUNT', replayCost: 'PLAYED FOR', replayPayout: 'WON',
  paysLabel: 'wins', pay: 'Wins',
  err: { ...BASE.err, ERR_GLE: 'Play limits reached for this session.', ERR_IPB: 'Insufficient balance.' },
};
export function makeStrings(social) { return social ? { ...BASE, ...SOCIAL } : BASE; }
export const RESTRICTED = ['at the cost of', 'be awarded to', 'bet', 'bets', 'betting', 'bonus buy', 'bought', 'buy', 'cash', 'cost of', 'credit', 'currency', 'deposit', 'fund', 'gamble', 'money', 'paid', 'pay', 'pays', 'payer', 'pay out', 'place your bets', 'purchase', 'rebet', 'stake', 'total bet', 'wager', 'withdraw', 'win feature'];

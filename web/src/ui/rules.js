import {names,details} from '../core/features.js';
// Game information: paytable with live amounts, feature rules, mode costs, RTP and max win per
// mode, UI guide and the Engine general disclaimer. Text switches to social wording when needed.
import { esc } from './hud.js';
import { format } from '../core/money.js';
import { SYMBOL_LABELS } from '../scene/models.js';

const LABEL = { holly: 'Holly', mitten: 'Mitten', candy_cane: 'Candy Cane', stocking: 'Stocking', gingerbread: 'Gingerbread', gift: 'Gift', snow_globe: 'Snow Globe', golden_bell: 'Frostbell', golden_star: 'Golden Star' };

export function rulesHTML({ S, social, config, report, bet, currency, art, modes }) {
  const f = a => format(a, currency);
  const W = social ? { pays: 'wins', Pays: 'Wins', bet: 'play amount', Bet: 'Play amount', buy: 'get', Buy: 'Get', cost: 'play for', Cost: 'Played for', bought: 'instantly triggered', purchased: 'started from the menu' }
    : { pays: 'pays', Pays: 'Pays', bet: 'bet', Bet: 'Bet', buy: 'buy', Buy: 'Buy', cost: 'cost', Cost: 'Cost', bought: 'bought', purchased: 'bought' };
  const payKeys = Object.keys(config.pay);
  const rows = payKeys.slice().reverse().map(k => {
    const i = payKeys.indexOf(k), p = config.pay[k];
    return `<div class="pt-row"><img alt="" src="${art.symbols[i]}"><div class="pt-name">${esc(SYMBOL_LABELS[i])}</div>
      <div class="pt-vals"><span><i>12+</i>${f(Math.round(p[2] * 100) * bet / 100)}</span><span><i>10–11</i>${f(Math.round(p[1] * 100) * bet / 100)}</span><span><i>8–9</i>${f(Math.round(p[0] * 100) * bet / 100)}</span></div></div>`;
  }).join('');
  const orn = config.ornaments.map(v => `<span class="orn-chip">×${v}</span>`).join('');
  const rtp = k => report && report[k] ? (report[k].exactRTPPercent).toFixed(2) + '%' : '96.20%';
  const modeRow = (k, name, desc) => modes[k] && modes[k].enabled ? `<tr><td>${esc(name)}</td><td>${esc(desc)}</td><td>${config.modes[k][0]}× ${W.bet} = ${f(bet * config.modes[k][0])}</td><td>${rtp(k)}</td><td>${config.cap.toLocaleString('en')}× ${W.bet}</td></tr>` : '';
  return `
  <nav class="tabs"><button data-t="r-sym" class="on">Paytable</button><button data-t="r-feat">Features</button><button data-t="r-modes">${social ? 'Bonus' : 'Feature buy'}</button><button data-t="r-ui">Controls</button><button data-t="r-info">RTP &amp; info</button></nav>
  <section id="r-sym"><h2>Paytable</h2>
    <div class="match-rule">${esc(S.matchRule)}</div>
    <p>Count matching regular symbols across the whole 6×5 board. They can be in different rows and columns. Each type wins once per tumble at the highest tier reached. Amounts below use your current ${W.bet} of ${f(bet)}.</p>
    <div class="pt-grid">${rows}</div>
    <div class="pt-row special"><img alt="" src="${art.symbols[9]}"><div class="pt-name">Sleigh</div><div class="pt-text">Scatter. 4 or more anywhere on the final board of a base spin award 15 free spins and ${f(3 * bet)} (3× ${W.bet}). 3 or more on the final board of a free spin award 5 more free spins.</div></div>
    <div class="pt-row special"><img alt="" src="${art.ornament}"><div class="pt-name">Ornament</div><div class="pt-text">Multiplier symbol. Values: ${orn}</div></div>
  </section>
  <section id="r-feat"><h2>Tumbles</h2>
    <p>After every win the winning symbols are removed, the remaining symbols fall down within their columns and new symbols drop in from above. Tumbles continue while new wins form. Sleighs and ornaments are never removed by a tumble.</p>
    <h2>Ornament multipliers</h2>
    <p>Ornaments can land on any spin or tumble. When the tumble sequence ends with a win, the values of all ornaments on the board are added together and the total win of the sequence is multiplied by that sum. A sequence without ornaments uses ×1.</p>
    <h2>Free spins</h2>
    <p>4 or more sleighs on the final board of a base spin award 15 free spins plus 3× ${W.bet}. During free spins a running multiplier is kept for the whole feature: on every winning free spin, the ornaments on the board are added to it first, and the spin's tumble win is then multiplied by the running multiplier (minimum ×1). Ornaments on a free spin without a win are not added. 3 or more sleighs on the final board of a free spin award 5 extra free spins; there is no limit on retriggers.</p>
    <h2>Maximum win</h2>
    <p>Every round is capped at ${config.cap.toLocaleString('en')}× the base ${W.bet}. If the cap is reached, the round ends immediately and the capped amount is awarded.</p>
  </section>
  <section id="r-modes"><h2>${social ? 'Bonus features' : 'Feature buy'}</h2>
    <p>${social ? 'Free-spin features can be started directly from the bonus panel. Each one is played for a multiple of the base play amount, shown before you confirm.' : 'Free-spin features can be bought directly from the feature panel. The price is a multiple of the base bet and is shown before you confirm.'}</p>
    <table class="modes"><thead><tr><th>Mode</th><th>What you get</th><th>${W.Cost}</th><th>RTP</th><th>Max win</th></tr></thead><tbody>
    <tr><td>Base game</td><td>One spin</td><td>1× ${W.bet} = ${f(bet)}</td><td>${rtp('base')}</td><td>${config.cap.toLocaleString('en')}× ${W.bet}</td></tr>
    ${modeRow('ante','5× Bonus Chance','One spin with five times the chance of free spins')}
    ${Object.keys(names).map(k=>modeRow(k,names[k],details(k,config))).join('')}
    </tbody></table>
    ${modes.ante?.enabled ? `<p>5× Bonus Chance costs twice the base ${W.bet} on each manual spin. Free-spin probability rises from about 0.08664% to 0.43320%. The paytable still uses the base ${W.bet}. Change this setting in Bonus Modes. It resets on reload, starting a feature or exceeding the limit. Autoplay requires it to be off.</p>`:''}
    <p>Features started this way are ${W.bought}; their round wins follow the same free-spin rules and cap.</p>
  </section>
  <section id="r-ui"><h2>Controls</h2>
    <ul class="ui-guide">
      <li><b>Spin</b> — starts a round. The space bar also starts a round. While symbols are moving, pressing again shows the result faster; it never changes the result.</li>
      <li><b>− / +</b> — change the ${W.bet} through every level offered for your session.</li>
      <li><b>Turbo</b> — shortens animations. Wins and amounts remain on screen long enough to read.</li>
      <li><b>Autoplay</b> — choose a number of rounds and optional stop conditions, then confirm. Press the spin button to stop after the current round.</li>
      <li><b>${social ? 'Bonus' : 'Feature'} panel</b> — ${W.buy} a free-spin feature from the button on the control bar; a confirmation with the exact ${W.cost} is always shown.</li>
      <li><b>Sound</b> — mute or unmute. Music and effect volumes are in the menu settings.</li>
      <li><b>Menu / i</b> — settings, these rules and the paytable.</li>
      <li><b>${S.balance}</b> shows your balance; <b>${S.win}</b> counts up through every step of the round to its final amount.</li>
    </ul>
  </section>
  <section id="r-info"><h2>Return to player</h2>
    <p>The theoretical return to player is ${rtp('base')} for every mode. Volatility is measured as the standard deviation of the return divided by the mode cost. A higher number means more variation.</p>
    <p>Maximum win: ${config.cap.toLocaleString('en')}× the base ${W.bet} in every mode.</p>
    <h2>General disclaimer</h2>
    <p class="disclaimer">Malfunction voids all wins and plays. A consistent internet connection is required. In the event of a disconnection, reload the game to finish any uncompleted rounds. The expected return is calculated over many plays. The game display is not representative of any physical device and is for illustrative purposes only. Winnings are settled according to the amount received from the Remote Game Server and not from events within the web browser. TM and © 2026 Engine.</p>
  </section>`;
}

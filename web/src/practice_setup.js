// Practice edition only: embeds the shared round generator and the published selection weights,
// so offline rounds are drawn from exactly the distribution the RGS uses.
import frostModel from '../../math/model.js';
import lookup from '../../math/lookup.json';
const B = window.FROSTBELL_BUILD;
B.offline = { generate: frostModel(B.config), lookup };

export const names={flurry:'Snow Flurry',comet:'Comet Rush',bonus:'Winter Sleigh',aurora:'Aurora Sleigh'};
export function details(key,config){
 const [,spins,meter]=config.modes[key];
 return `${spins} free spins · ${meter?'Starts at ×'+meter:'Meter starts empty'}`;
}

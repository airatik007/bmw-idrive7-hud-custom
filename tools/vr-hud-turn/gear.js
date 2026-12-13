'use strict';
// BMW VehicleInformation.statusGearboxDrive. Never infer a gear from speed.
const gears = {R:-1,N_OR_P:0};
for (let i=1;i<=10;i++) gears['G'+i]=i;
function decode(p) {
    if (!p || typeof p !== 'object') return null;
    const raw=p.statusActualGearDrive, st=p.statusActualStageDrive;
    const stage=({P:'P',R:'R',N:'N',D:'D',1:'P',2:'R',3:'N',4:'D'})[st];
    const g=typeof raw==='number' ? (raw>=3&&raw<=12 ? raw-2 : raw===1 ? -1 : raw===2 ? 0 : null) : gears[raw];
    if (!stage) return null;
    if (stage==='P'||stage==='N'||stage==='R') return {stage,number:0};
    return Number.isInteger(g)&&g>=1&&g<=10 ? {stage:'D',number:g} : null;
}
module.exports={decode};

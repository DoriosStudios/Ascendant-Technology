export const constants={UNBREAKABLE_BLOCKS:["minecraft:bedrock"]};
export const handlers={},buttons={},host={dims:0,ids:0};
const event=()=>({subscribe(fn){this.callback=fn;}});
export const world={afterEvents:{entityRemove:event()},beforeEvents:{playerInteractWithBlock:event(),playerInteractWithEntity:event()}};
export const system={currentTick:0,run(fn){this.pending=Promise.resolve().then(fn);}};
export const EntityDamageCause={contact:"contact"},EntityTypes={get:id=>id};
export class ItemStack{constructor(typeId,amount=1){this.typeId=typeId;this.amount=amount;}clone(){return new ItemStack(this.typeId,this.amount);}isStackableWith(item){return this.typeId===item.typeId;}}
export const FormCancelationReason={UserBusy:"UserBusy"};
export class ModalFormData{
    title(){return this;} dropdown(){return this;} textField(){return this;} submitButton(){return this;}
    async show(){host.onShow?.();return {formValues:host.values};}
}
export const ButtonManager={registerMachineButton(id,_,callback){buttons[id]=callback;},unwatchEntity(){},ensureWatching(){}};
export const EnergyStorage={formatEnergyToText:n=>String(n)};
export class Machine{constructor(block){return block.machine;}static onDestroy(){}}
export function registerATMachine(id,handler){handlers[id]=handler;}
globalThis.worldLoaded=true;

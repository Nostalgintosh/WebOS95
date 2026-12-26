import { mergeState } from "./merge";
import { normalizeState } from "./storage";

// A single worker serializes read-modify-write, including first launch and
// reset. The response channel keeps a save alive when the sending tab exits.
const key="minios.state.v2", epoch="minios.reset";
let pending=Promise.resolve();
async function run(message:any){
  const area=chrome.storage.local;
  const data=await area.get([key,epoch]);
  const generation=Number(data[epoch]) || 0;
  if(message.action==="clear"){
    await area.set({[epoch]:generation+1,[key]:null});
    await area.remove("minios.onboarding.seen.v2");
    return {};
  }
  if(message.action==="load"){
    const state=normalizeState(data[key] || message.legacy,message.defaults);
    if(!data[key]) await area.set({[key]:state});
    return {state,generation,migrated:!data[key] && !!message.legacy};
  }
  if(message.generation!==generation || !data[key]) throw Error("Desktop was reset in another tab. Copy your edits before reloading.");
  const {result,recovered}=mergeState(message.base,message.edit,normalizeState(data[key],message.base));
  await area.set({[key]:result});
  return {recovered};
}
export function transact(message:any,reply:(value:any)=>void){
  pending=pending.then(()=>run(message)).then(reply,error=>reply({error:error.message}))
    .catch(()=>{}); // A sender can disappear during reload. Keep the queue usable.
}

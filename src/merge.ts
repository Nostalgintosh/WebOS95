import type { MiniOSState } from "./types";

// The baseline is what this particular page last submitted. Never replace
// unedited fields with values from a tab that has been open for hours.
function merge(base:any, edit:any, current:any):any {
  if(base===edit) return current;
  if(!edit || !base || typeof edit!=="object" || typeof base!=="object") return edit;
  if(!current || typeof current!=="object") return current;
  if(Array.isArray(edit)){
    // Folder children and captures have stable IDs. Preserve the latest
    // ordering unless the user explicitly reordered the existing rows.
    if(!Array.isArray(base)||!Array.isArray(current)) return edit;
    const map=(rows:any[])=>new Map(rows.map(row=>[row.id,row]));
    const before=map(base), after=map(edit), live=map(current);
    const kept=base.filter(row=>after.has(row.id));
    const reordered=edit.filter(row=>before.has(row.id)).some((row,i)=>row.id!==kept[i]?.id);
    const order=reordered ? [...after.keys(),...live.keys()] : [...live.keys(),...after.keys()];
    const rows=[];
    for(const id of new Set(order)){
      if(!before.has(id)) rows.push(after.get(id) ?? live.get(id));
      else if(after.has(id) && live.has(id)) rows.push(merge(before.get(id),after.get(id),live.get(id)));
    }
    return rows;
  }
  if(base.id && base.id!==edit.id) return edit; // explicit tree import
  if(base.id && base.id!==current.id) return current;
  const result={...current};
  for(const key of Object.keys(base)) if(!Object.hasOwn(edit,key)) delete result[key];
  for(const key of Object.keys(edit)){
    if(!Object.hasOwn(base,key)) Object.defineProperty(result,key,{value:edit[key],enumerable:true,writable:true,configurable:true});
    else if(Object.hasOwn(current,key)) result[key]=merge(base[key],edit[key],current[key]);
  }
  return result;
}

export function mergeState(base:MiniOSState,edit:MiniOSState,current:MiniOSState){
  const result:MiniOSState=merge(base,edit,current);
  validateTree(result.fs);
  const recovered:Record<string,string>={};
  function protect(name:string,before:string,after:string,latest:string){
    if(before===after || latest===before || latest===after || !latest) return;
    const key="Recovered "+name+" "+new Date().toISOString()+" "+crypto.randomUUID().slice(0,8);
    recovered[key]=latest;
    result.notes[key]=latest;
  }
  for(const key of Object.keys(edit.notes)) protect(key,base.notes[key],edit.notes[key],current.notes[key]);
  protect("MiniEditor",base.npp.text,edit.npp.text,current.npp.text);
  protect("Coto",base.coto.source,edit.coto.source,current.coto.source);
  return {result,recovered};
}

// A duplicate ID would make parent lookup ambiguous, including cycles
// when importing a malformed tree or moving the same folder in two tabs.
export function validateTree(root:MiniOSState["fs"]){
  const ids=new Set<string>();
  function inspect(node:any,level:number){
    if(level>128 || !node || typeof node.name!=="string" || typeof node.id!=="string" ||
      !node.id || ids.has(node.id) || Object.hasOwn(Object.prototype,node.id))
      throw Error("Invalid or duplicate folder or bookmark. Check the backup or conflicting moves.");
    ids.add(node.id);
    if(node.type==="folder" && Array.isArray(node.children)){
      for(const child of node.children)inspect(child,level+1);
    }else if(node.type!=="link" || typeof node.url!=="string")throw Error("Invalid folder or bookmark.");
  }
  if(root?.type!=="folder")throw Error("The root must be a folder.");
  inspect(root,0);
}

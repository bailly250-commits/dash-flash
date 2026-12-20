"use client";
import {useEffect,useId,useState} from "react";
import type {AddressSuggestion} from "@/lib/address-suggestions";

export function AddressField({label,name="address",defaultValue="",value,onValueChange,onSelect,streetOnly=false,required=false,maxLength=300}:{
  label:string;name?:string;defaultValue?:string;value?:string;onValueChange?:(value:string)=>void;onSelect?:(suggestion:AddressSuggestion)=>void;streetOnly?:boolean;required?:boolean;maxLength?:number;
}){
  const id=useId();
  const [local,setLocal]=useState(defaultValue);
  const [enabled,setEnabled]=useState(true);
  const [query,setQuery]=useState("");
  const [result,setResult]=useState<{query:string;items:AddressSuggestion[];error:boolean}|null>(null);
  const [selected,setSelected]=useState<AddressSuggestion|null>(null);
  const [expanded,setExpanded]=useState(false);
  const text=value??local;
  const change=(next:string)=>{setLocal(next);onValueChange?.(next);};
  useEffect(()=>{
    if(!enabled||query.trim().length<4||query.length>200)return;
    const controller=new AbortController();
    const timer=setTimeout(async()=>{
      try{
        const r=await fetch("/api/adresses",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({q:query}),signal:controller.signal,cache:"no-store"});
        if(!r.ok)throw new Error("indisponible");
        const data=await r.json();
        if(!controller.signal.aborted)setResult({query,items:Array.isArray(data.suggestions)?data.suggestions:[],error:false});
      }catch{if(!controller.signal.aborted)setResult({query,items:[],error:true});}
    },450);
    return()=>{clearTimeout(timer);controller.abort();};
  },[query,enabled]);
  const current=expanded&&enabled&&query.length>=4&&result?.query===query?result:null;
  return <div className="space-y-2 min-w-0">
    <label htmlFor={id} className="block text-sm font-medium text-slate-700">{label}</label>
    <input id={id} name={name} value={text} required={required} maxLength={maxLength} autoComplete="off"
      placeholder="Numéro, rue, ville…"
      className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-950"
      onChange={event=>{const next=event.target.value;change(next);setSelected(null);setQuery(next);setExpanded(true);}}
      onKeyDown={event=>{if(event.key==="Escape")setExpanded(false);}}/>
    <label className="flex items-start gap-2 text-xs text-slate-600"><input type="checkbox" checked={enabled} onChange={event=>{setEnabled(event.target.checked);setExpanded(event.target.checked);if(event.target.checked)setQuery(text);}}/>Suggestions IGN (France). Le texte tapé est envoyé au service d’adresses ; désactivez pour saisir manuellement.</label>
    {current?.error && <p role="status" className="text-sm text-slate-600">Recherche indisponible. Vous pouvez saisir l’adresse manuellement.</p>}
    {current&&!current.error&&!current.items.length&&<p role="status" className="text-sm text-slate-600">Aucune suggestion. Complétez la ville ou saisissez librement.</p>}
    {current&&current.items.length>0&&<div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100" aria-label="Adresses proposées">
      {current.items.map(item=><button type="button" className="block w-full px-3 py-3 text-left text-sm text-slate-800 hover:bg-blue-50 focus:bg-blue-50" key={item.label}
        onClick={()=>{change(streetOnly?item.street:item.label);onSelect?.(item);setSelected(item);setExpanded(false);setQuery("");}}>{item.label}</button>)}
    </div>}
    {selected&&<a target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center text-sm font-semibold text-blue-800 underline" href={`https://www.openstreetmap.org/?mlat=${selected.latitude}&mlon=${selected.longitude}#map=18/${selected.latitude}/${selected.longitude}`}>Voir l’adresse sur la carte</a>}
  </div>;
}

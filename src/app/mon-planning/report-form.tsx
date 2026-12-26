"use client";
import {useEffect,useRef,useState,type ChangeEvent} from "react";
import {useFormStatus} from "react-dom";
import Image from "next/image";
import {MAX_PHOTOS,MAX_PHOTO_BYTES,PHOTO_CATEGORIES,type PhotoCategory} from "@/lib/team/photo-config";
import {submitReport} from "./actions";

type Chosen = {file:File;category:PhotoCategory;url:string};
async function preparePhoto(file:File):Promise<File>{
 if(!file.type.startsWith("image/")||file.size>30*1024*1024)throw new Error("Choisissez une photo de 30 Mo maximum.");
 const src=URL.createObjectURL(file);
 try{
   const img=new window.Image();
   img.src=src;
   await img.decode();
   if(!img.naturalWidth||!img.naturalHeight)throw new Error("Photo illisible.");
   const canvas=document.createElement("canvas");
   const ctx=canvas.getContext("2d");
   if(!ctx)throw new Error("Compression indisponible.");
   for(const max of [1600,1280,960]){
     const ratio=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
     canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));
     canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));
     ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);
     ctx.drawImage(img,0,0,canvas.width,canvas.height);
     for(const quality of [.84,.70,.55]){
       const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/jpeg",quality));
       if(blob&&blob.type==="image/jpeg"&&blob.size<=MAX_PHOTO_BYTES)
         return new File([blob],"intervention.jpg",{type:"image/jpeg"});
     }
   }
   throw new Error("Photo trop volumineuse après compression.");
 } finally {URL.revokeObjectURL(src);}
}
function SendReport({busy}:{busy:boolean}){
 const {pending}=useFormStatus();
 return <button disabled={busy||pending} className="min-h-12 w-full rounded-xl bg-blue-800 font-semibold text-white disabled:opacity-60">{pending?"Transmission en cours…":busy?"Préparation des photos…":"Transmettre le compte rendu"}</button>;
}
function PhotoFields(){
 const [chosen,setChosen]=useState<Chosen[]>([]);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const fileInput=useRef<HTMLInputElement>(null);
 const URLs=useRef(new Set<string>());
 const inFlight=useRef(false);
 const {pending}=useFormStatus();
 useEffect(()=>{const urls=URLs.current;return()=>{for(const url of urls)URL.revokeObjectURL(url);};},[]);
 function sync(next:Chosen[]){
   const transfer=new DataTransfer();
   next.forEach(p=>transfer.items.add(p.file));
   if(fileInput.current)fileInput.current.files=transfer.files;
   setChosen(next);
 }
 async function add(e:ChangeEvent<HTMLInputElement>){
   const files=Array.from(e.target.files??[]);e.target.value="";
   if(inFlight.current||pending||!files.length)return;
   if(files.length>MAX_PHOTOS-chosen.length){setMessage("Vous pouvez joindre "+MAX_PHOTOS+" photos au maximum.");return;}
   inFlight.current=true;setBusy(true);setMessage("");
   const next=[...chosen];
   try{
     for(const file of files){
       const compressed=await preparePhoto(file);
       const url=URL.createObjectURL(compressed);URLs.current.add(url);
       next.push({file:compressed,category:"autre",url});
     }
     sync(next);
   }catch{
     for(const photo of next.slice(chosen.length)){URL.revokeObjectURL(photo.url);URLs.current.delete(photo.url);}
     setMessage("Impossible de préparer cette photo. Essayez une image JPEG, PNG ou WebP moins volumineuse.");
   }finally{setBusy(false);inFlight.current=false;}
 }
 return <>
 <fieldset disabled={busy||pending} className="space-y-3 rounded-xl border border-blue-100 bg-blue-50 p-3">
 <legend className="px-1 text-sm font-bold text-blue-900">Photos de l’intervention (facultatif)</legend>
 <p className="text-xs text-slate-600">Avant / après, matériel et anomalies. {chosen.length}/{MAX_PHOTOS} photos · compression automatique.</p>
 <div className="grid grid-cols-2 gap-2">
 <label className="relative flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-blue-200 bg-white px-2 text-center text-sm font-semibold text-blue-800">Prendre une photo<input aria-label="Prendre une photo" type="file" accept="image/*" capture="environment" disabled={chosen.length>=MAX_PHOTOS} onChange={add} className="absolute inset-0 h-full w-full cursor-pointer opacity-0"/></label>
 <label className="relative flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-blue-200 bg-white px-2 text-center text-sm font-semibold text-blue-800">Galerie<input aria-label="Choisir des photos" type="file" accept="image/*" multiple disabled={chosen.length>=MAX_PHOTOS} onChange={add} className="absolute inset-0 h-full w-full cursor-pointer opacity-0"/></label>
 </div>
 {chosen.length>0&&<div className="grid grid-cols-2 gap-2">{chosen.map((photo,i)=><div key={photo.url} className="space-y-1 rounded-lg border border-blue-100 bg-white p-2"><Image src={photo.url} alt={"Aperçu photo "+(i+1)} unoptimized width={240} height={180} className="aspect-[4/3] w-full rounded-md object-cover"/><select aria-label={"Catégorie photo "+(i+1)} value={photo.category} onChange={e=>setChosen(prev=>prev.map((p,j)=>j===i?{...p,category:e.target.value as PhotoCategory}:p))} className="w-full rounded-md border border-slate-300 p-2 text-xs">{Object.entries(PHOTO_CATEGORIES).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select><button type="button" className="min-h-9 w-full text-xs font-semibold text-red-800" onClick={()=>{sync(chosen.filter(p=>p.url!==photo.url));URL.revokeObjectURL(photo.url);URLs.current.delete(photo.url);}}>Retirer</button></div>)}</div>}
 {busy&&<p role="status" className="text-xs text-blue-900">Préparation des photos…</p>}
 {message&&<p role="alert" className="text-xs text-red-800">{message}</p>}
 </fieldset>
 <input type="file" name="photos" ref={fileInput} multiple hidden/>
 {chosen.map(photo=><input key={photo.url} type="hidden" name="photoCategory" value={photo.category}/>)}
 <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="complete" value="yes" className="h-5 w-5 accent-blue-800"/> Intervention terminée</label>
 <SendReport busy={busy}/>
 </>;
}
export function ReportForm({id,date}:{id:string;date:string}){
 return <form action={submitReport} className="space-y-3 border-t border-slate-200 pt-3"><input type="hidden" name="id" value={id}/><input type="hidden" name="date" value={date}/><label className="block text-sm font-semibold">Compte rendu d’intervention<textarea required name="body" maxLength={5000} rows={4} placeholder="Travail réalisé, matériel posé, points à signaler…" className="mt-1 w-full rounded-xl border border-slate-300 p-3 font-normal"/></label><PhotoFields/></form>;
}

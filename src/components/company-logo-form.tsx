"use client";
import Image from "next/image";
import { useActionState, useState } from "react";
import { saveCompanyLogoAction } from "@/app/actions/company";
import { isCompanyLogo, MAX_LOGO_LENGTH } from "@/lib/company-logo";
import { FormError } from "./form-ui";

async function prepareLogo(file:File) {
  if(!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size>8*1024*1024)
    throw new Error("Choisissez une image JPG, PNG ou WebP de 8 Mo maximum.");
  const bitmap=await createImageBitmap(file);
  try {
    const canvas=document.createElement("canvas");
    for(const maxEdge of [600,450,300]) {
      const scale=Math.min(1,maxEdge/Math.max(bitmap.width,bitmap.height));
      canvas.width=Math.max(1,Math.round(bitmap.width*scale));
      canvas.height=Math.max(1,Math.round(bitmap.height*scale));
      const ctx=canvas.getContext("2d");
      if(!ctx) throw new Error("Impossible de préparer cette image.");
      ctx.fillStyle="#ffffff";
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
      for(const quality of [0.9,0.75,0.6,0.45]){
        const data=canvas.toDataURL("image/jpeg",quality);
        if(data.length<=MAX_LOGO_LENGTH && isCompanyLogo(data)) return data;
      }
    }
    throw new Error("Cette image ne peut pas être compressée. Essayez un logo plus simple.");
  } finally {bitmap.close();}
}

export function CompanyLogoForm({savedLogo,kind="logo"}:{savedLogo:string|null;kind?:"logo"|"signature"}) {
  const signature=kind==="signature";
  const [candidate,setCandidate]=useState<string|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [state,action,pending]=useActionState(saveCompanyLogoAction,{});
  const preview=candidate??savedLogo;
  return <form action={action} onReset={event=>event.preventDefault()} className="space-y-4">
    <h2 className="font-semibold text-slate-950">{signature?"Signature ou cachet de l’entreprise":"Logo de votre entreprise"}</h2>
    <p className="text-sm text-slate-600">{signature?"Importez une image de votre signature ou cachet autorisé. Elle sera ajoutée uniquement aux documents dont vous confirmez l’inclusion lors de l’émission. Ce n’est pas un dispositif de signature électronique certifiée.":"Votre logo sera imprimé sur vos devis et factures. Les documents déjà émis conservent leur logo d’origine."}</p>
    <div className="flex min-h-24 items-center justify-center rounded-xl border border-slate-200 bg-white p-3">
      {isCompanyLogo(preview)?<Image src={preview} alt={signature?"Aperçu de votre signature ou cachet":"Aperçu de votre logo"} width={600} height={600} unoptimized className="max-h-28 w-auto max-w-full object-contain"/>:<p className="text-sm text-slate-500">{signature?"Aucune signature enregistrée":"Aucun logo personnalisé"}</p>}
    </div>
    <label className="block text-sm font-medium text-slate-700">Choisir une image (JPG, PNG, WebP)
      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy||pending} className="mt-2 block w-full text-sm"
        onChange={async event=>{
          const file=event.currentTarget.files?.[0];
          event.currentTarget.value="";
          if(!file) return;
          setError(""); setCandidate(null); setBusy(true);
          try {setCandidate(await prepareLogo(file));}
          catch(cause){setError(cause instanceof Error?cause.message:"Impossible de lire cette image.");}
          finally {setBusy(false);}
        }}/>
    </label>
    <input type="hidden" name="image_kind" value={kind}/>
    <input type="hidden" name="logo_data_url" value={candidate??""}/>
    <FormError message={error||state.error}/>
    {state.success && !error && (candidate===savedLogo||candidate===null) && <p role="status" className="text-sm text-emerald-800">{state.success}</p>}
    <div className="flex flex-wrap gap-2">
      <button type="submit" name="intent" value="save" disabled={!candidate||candidate===savedLogo||busy||pending} className="min-h-12 rounded-xl bg-blue-800 px-4 font-semibold text-white disabled:opacity-50">{busy?"Préparation…":pending?"Enregistrement…":signature?"Enregistrer la signature":"Enregistrer le logo"}</button>
      {savedLogo && <button type="submit" name="intent" value="remove" disabled={busy||pending} onClick={()=>setCandidate(null)} className="min-h-12 rounded-xl border border-slate-300 px-4 text-sm">{signature?"Retirer la signature":"Retirer le logo"}</button>}
    </div>
  </form>;
}

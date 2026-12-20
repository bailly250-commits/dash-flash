import { NextResponse } from "next/server";
import { getBillingWorkspaceForAction, workspaceHasAccess } from "@/lib/supabase/workspace";
import { searchFrenchAddresses } from "@/lib/address-suggestions";

const headers={"Cache-Control":"private, no-store", "Referrer-Policy":"no-referrer"};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});

export async function POST(request:Request){
  if(request.headers.get("sec-fetch-site")==="cross-site"||!request.headers.get("content-type")?.startsWith("application/json"))return reply({error:"Requête invalide"},400);
  const workspace=await getBillingWorkspaceForAction();
  if("error" in workspace)return reply({error:"Session requise"},401);
  if(!await workspaceHasAccess(workspace))return reply({error:"Accès indisponible"},403);
  let body:unknown;
  try{
    const raw=await request.text();
    if(raw.length>1500)return reply({error:"Requête trop longue"},400);
    body=JSON.parse(raw);
  }catch{return reply({error:"Requête invalide"},400);}
  if(!body||typeof body!=="object"||!("q" in body)||typeof body.q!=="string"||body.q.length>200)return reply({error:"Adresse invalide"},400);
  try{return reply({suggestions:await searchFrenchAddresses(body.q)});}
  catch{return reply({error:"Recherche indisponible. Saisissez l’adresse manuellement."},503);}
}

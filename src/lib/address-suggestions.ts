export type AddressSuggestion = {label:string; street:string; postalCode:string; city:string; latitude:number; longitude:number};

export async function searchFrenchAddresses(query:string, fetcher: typeof fetch = fetch): Promise<AddressSuggestion[]> {
  const q=query.trim().replace(/\s+/g," ");
  if(q.length<4||q.length>200)return [];
  const url=new URL("https://data.geopf.fr/geocodage/search");
  url.search=new URLSearchParams({q,index:"address",limit:"5",autocomplete:"1"}).toString();
  const response=await fetcher(url,{cache:"no-store",signal:AbortSignal.timeout(4500),headers:{Accept:"application/json"}});
  if(!response.ok)throw new Error("Recherche indisponible");
  const payload:unknown=await response.json();
  if(!payload||typeof payload!=="object"||!("features" in payload)||!Array.isArray(payload.features))return [];
  const results:AddressSuggestion[]=[];
  for(const entry of payload.features.slice(0,5)){
    const p=entry?.properties;
    const coordinates=entry?.geometry?.coordinates;
    if(!p||!Array.isArray(coordinates)||coordinates.length<2||!["housenumber","street"].includes(p.type))continue;
    const [longitude,latitude]=coordinates;
    if(typeof longitude!=="number"||typeof latitude!=="number"||!Number.isFinite(longitude)||!Number.isFinite(latitude)||Math.abs(longitude)>180||Math.abs(latitude)>90)continue;
    if(typeof p.label!=="string"||!p.label.trim()||p.label.length>300||typeof p.name!=="string"||!p.name.trim()||p.name.length>200||typeof p.postcode!=="string"||!/^\d{5}$/.test(p.postcode)||typeof p.city!=="string"||!p.city.trim()||p.city.length>120)continue;
    if(!results.some(item=>item.label===p.label))results.push({label:p.label,street:p.name,postalCode:p.postcode,city:p.city,latitude,longitude});
  }
  return results;
}

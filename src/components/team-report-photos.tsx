import Image from "next/image";
import {isPhotoCategory,PHOTO_CATEGORIES} from "@/lib/team/photo-config";
export type ReportPhoto = {id:string;report_id:string;category:string;position:number};
export function TeamReportPhotos({photos}:{photos:ReportPhoto[]}){
 if(!photos.length)return null;
 return <div className="mt-3 space-y-2"><p className="text-xs font-semibold text-slate-600">Photos de l’intervention · {photos.length}</p><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{photos.map(photo=>{
 const src="/api/equipe/photos/"+photo.id;
 const label=isPhotoCategory(photo.category)?PHOTO_CATEGORIES[photo.category]:"Photo";
 return <a key={photo.id} href={src} target="_blank" rel="noopener noreferrer" className="overflow-hidden rounded-xl border border-slate-200 bg-white"><Image src={src} alt={label+" · photo "+photo.position} unoptimized width={320} height={240} className="aspect-[4/3] w-full object-cover"/><span className="block p-2 text-xs font-semibold text-blue-800">{label} · Agrandir</span></a>
 })}</div></div>;
}

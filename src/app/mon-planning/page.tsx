import Link from "next/link";
import type {Metadata} from "next";
import { signOutAction } from "@/app/auth/actions";
import { BrandLogo } from "@/components/brand-logo";
import {TeamCalendarNav} from "@/components/team-calendar";
import {InstallDashFlash} from "@/components/install-dash-flash";
import {getEmployeeAccess} from "@/lib/team/access";
import {calendarWindow,dateLabel} from "@/lib/team/calendar";
import {todayInParis} from "@/lib/format";
import {ReportForm} from "./report-form";
import {TeamReportPhotos} from "@/components/team-report-photos";
export const instant=false;
export const metadata:Metadata={title:"Mon planning",robots:{index:false,follow:false},referrer:"no-referrer"};
export default async function EmployeePlanning({searchParams}:{searchParams:Promise<{vue?:string;date?:string;ok?:string;erreur?:string}>}){
 const a=await getEmployeeAccess(),p=await searchParams,period=calendarWindow(p.vue,p.date,todayInParis());
 const header=<header className="flex items-center justify-between gap-3"><BrandLogo className="h-9 w-auto"/><form action={signOutAction}><button className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm font-semibold">Déconnexion</button></form></header>;
 if(!a.allowed)return <main className="mx-auto max-w-2xl space-y-5 p-5">{header}<h1 className="text-2xl font-bold">Accès indisponible</h1><p>Contactez votre employeur pour vérifier votre accès au planning.</p></main>;
 const {data:jobs,error}=await a.db.from("team_assignments").select("id,title,address,instructions,work_date,start_time,end_time,status").eq("employee_id",a.user.id).gte("work_date",period.start).lt("work_date",period.end).order("work_date").order("start_time");
 if(error)throw new Error("Planning indisponible.");
 const reportResult=jobs.length?await a.db.from("team_reports").select("id,assignment_id,body,created_at").eq("employee_id",a.user.id).in("assignment_id",jobs.map(j=>j.id)).order("created_at"): {data:[],error:null};
 if(reportResult.error)throw new Error("Comptes rendus indisponibles.");
 const photos=reportResult.data?.length?await a.db.from("team_report_photos").select("id,report_id,category,position").in("report_id",reportResult.data.map(r=>r.id)).order("position"):{data:[],error:null};
 if(photos.error)throw new Error("Photos indisponibles.");
 return <main className="mx-auto max-w-2xl space-y-5 px-4 py-6">{header}<div><p className="text-sm text-blue-800 font-semibold">Flash Équipe</p><h1 className="text-3xl font-bold">Mon planning</h1><p className="text-slate-600">Bonjour {a.member.display_name}</p></div><InstallDashFlash/><Link href="/aide/assistant" className="inline-flex min-h-11 items-center rounded-xl border border-blue-200 bg-blue-50 px-3 text-sm font-semibold text-blue-900">Assistant d’aide</Link><TeamCalendarNav period={period} path="/mon-planning"/>{p.ok&&<p role="status" className="rounded-xl bg-green-50 p-3 text-green-900">Compte rendu transmis à votre employeur.</p>}{p.erreur&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">{p.erreur==="photos"?"Impossible de transmettre les photos. Réessayez avec des images valides et vérifiez votre connexion.":"Impossible d’enregistrer. Vérifiez votre accès et le compte rendu."}</p>}{jobs.length===0&&<p className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-slate-600">Aucune intervention sur cette période.</p>}{jobs.map(j=><article key={j.id} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4"><div className="flex flex-wrap justify-between gap-2"><p className="text-sm font-bold text-blue-800 capitalize">{dateLabel(j.work_date)} · {j.start_time.slice(0,5)} – {j.end_time.slice(0,5)}</p><span className={`rounded-full px-3 py-1 text-xs font-bold ${j.status==="completed"?"bg-green-100 text-green-900":"bg-blue-100 text-blue-900"}`}>{j.status==="completed"?"Terminée":"Planifiée"}</span></div><h2 className="text-xl font-bold">{j.title}</h2>{j.address&&<p className="text-sm text-slate-700">{j.address}</p>}{j.instructions&&<p className="whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm">{j.instructions}</p>}{reportResult.data?.filter(r=>r.assignment_id===j.id).map(r=><div key={r.id} className="rounded-xl bg-slate-50 p-3 text-sm"><p className="mb-1 text-xs font-semibold text-slate-600">Compte rendu · {new Date(r.created_at).toLocaleString("fr-FR",{timeZone:"Europe/Paris"})}</p><p className="whitespace-pre-wrap break-words">{r.body}</p><TeamReportPhotos photos={photos.data?.filter(p=>p.report_id===r.id)??[]}/></div>)}{j.status==="planned"&&<ReportForm id={j.id} date={period.date}/>}</article>)}</main>;
}

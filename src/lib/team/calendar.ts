export type CalendarView = "jour" | "semaine" | "mois";
export const views: CalendarView[]=["jour","semaine","mois"];
const toISO=(d:Date)=>d.toISOString().slice(0,10);
function parse(value:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;const t=new Date(value+"T00:00:00Z");return Number.isFinite(t.getTime())&&toISO(t)===value?t:null;}
export function calendarWindow(view:string|undefined,date:string|undefined,today:string){
 const mode:CalendarView=views.includes(view as CalendarView)?view as CalendarView:"semaine";
 const base=(date&&parse(date))||parse(today)||new Date();
 const start=new Date(base),end=new Date(base),previous=new Date(base),next=new Date(base);
 if(mode==="jour"){end.setUTCDate(base.getUTCDate()+1);previous.setUTCDate(base.getUTCDate()-1);next.setUTCDate(base.getUTCDate()+1);}
 else if(mode==="semaine"){start.setUTCDate(base.getUTCDate()-((base.getUTCDay()+6)%7));end.setTime(start.getTime());end.setUTCDate(start.getUTCDate()+7);previous.setTime(start.getTime());previous.setUTCDate(start.getUTCDate()-7);next.setTime(end.getTime());}
 else{start.setUTCDate(1);end.setTime(start.getTime());end.setUTCMonth(start.getUTCMonth()+1);previous.setTime(start.getTime());previous.setUTCMonth(start.getUTCMonth()-1);next.setTime(end.getTime());}
 return {mode,date:toISO(base),start:toISO(start),end:toISO(end),previous:toISO(previous),next:toISO(next)};
}
export type TeamCalendarWindow=ReturnType<typeof calendarWindow>;
export function dateLabel(date:string){return new Intl.DateTimeFormat("fr-FR",{dateStyle:"full",timeZone:"UTC"}).format(new Date(date+"T00:00:00Z"));}

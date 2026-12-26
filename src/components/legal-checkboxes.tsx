import {LEGAL_VERSION} from "@/lib/legal";
export function LegalCheckboxes({employee=false,checkout=false}:{employee?:boolean;checkout?:boolean}){
 return <fieldset className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
 <legend className="px-1 text-sm font-bold text-slate-900">Avant de {checkout?"souscrire":"créer votre compte"}</legend>
 <label className="flex items-start gap-3 text-sm leading-6 text-slate-700"><input required type="checkbox" name="legal_terms" value="yes" className="mt-1 h-5 w-5 shrink-0 accent-blue-800"/><span>J’ai lu et j’accepte les <a href="/conditions-utilisation" target="_blank" rel="noopener noreferrer" className="font-semibold text-blue-800 underline">conditions d’utilisation</a>{!employee&&<> et les <a href="/conditions-vente" target="_blank" rel="noopener noreferrer" className="font-semibold text-blue-800 underline">conditions de vente</a></>}.</span></label>
 <label className="flex items-start gap-3 text-sm leading-6 text-slate-700"><input required type="checkbox" name="legal_privacy" value="yes" className="mt-1 h-5 w-5 shrink-0 accent-blue-800"/><span>J’ai pris connaissance de la <a href="/confidentialite" target="_blank" rel="noopener noreferrer" className="font-semibold text-blue-800 underline">politique de confidentialité</a>.</span></label>
 <p className="text-xs text-slate-600">Version {LEGAL_VERSION}. Les liens s’ouvrent dans un autre onglet. L’acceptation est enregistrée avec sa version et sa date.</p>
 </fieldset>;
}

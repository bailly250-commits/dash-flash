// Change the version in the application AND database migration when terms change.
export const LEGAL_VERSION = "2026-12-26.1";
export function legalAcknowledged(form:FormData){
 return form.get("legal_terms")==="yes"&&form.get("legal_privacy")==="yes";
}
export function legalIdentity(){
 const val=(key:string)=>process.env[key]?.trim()??"";
 return {
  name:val("DASH_FLASH_LEGAL_NAME"),siren:val("DASH_FLASH_LEGAL_SIREN"),
  address:val("DASH_FLASH_LEGAL_ADDRESS"),email:val("DASH_FLASH_LEGAL_EMAIL"),
  phone:val("DASH_FLASH_LEGAL_PHONE"),host:val("DASH_FLASH_LEGAL_HOST"),
  tax:val("DASH_FLASH_LEGAL_TAX"),privacy:val("DASH_FLASH_LEGAL_PRIVACY_DETAILS"),
  registration:val("DASH_FLASH_LEGAL_REGISTRATION"),
 };
}
export function legalApproved(){
 const x=legalIdentity();
 return process.env.DASH_FLASH_LEGAL_APPROVED==="yes"&&Boolean(x.name&&/^\d{9}$/.test(x.siren)&&x.address&&/^\S+@\S+\.\S+$/.test(x.email)&&x.phone&&x.host&&x.tax&&x.privacy&&x.registration);
}
export function legalSignupAllowed(){
 return process.env.VERCEL_ENV!=="production"||legalApproved();
}

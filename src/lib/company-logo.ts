export const MAX_LOGO_LENGTH=100000;
export const LOGO_PREFIX="data:image/jpeg;base64,";
export function isCompanyLogo(value:unknown):value is string {
  return typeof value==="string" && value.length<=MAX_LOGO_LENGTH &&
    /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(value);
}

const defaultNumber = "33752972346";
const message = "Bonjour, j’utilise DASH FLASH et j’ai besoin d’aide technique concernant : ";

export function WhatsAppSupport({ className = "" }: { className?: string }) {
  // Public professional contact, not a credential. No user/account data in URL.
  const configured = process.env.WHATSAPP_SUPPORT_NUMBER?.trim().replace(/^\+/, "");
  const number = configured && /^[1-9]\d{7,14}$/.test(configured)
    ? configured
    : defaultNumber;
  const href = `https://wa.me/${number}?text=${encodeURIComponent(message)}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 ${className}`}
      aria-label="Contacter le service technique DASH FLASH sur WhatsApp (nouvel onglet)"
    >
      <span aria-hidden="true">💬</span>
      Aide technique · WhatsApp
    </a>
  );
}

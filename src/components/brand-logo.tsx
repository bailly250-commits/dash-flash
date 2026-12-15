import Image from "next/image";

export function BrandLogo({ className = "" }: { className?: string }) {
  return (
    <Image
      src="/dash-flash-logo.svg"
      alt="Dash Flash"
      width={560}
      height={132}
      priority
      className={className}
    />
  );
}

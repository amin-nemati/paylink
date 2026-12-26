import Image from "next/image";

export function PaylinkLogo({ alt = "پی‌لینک" }: { alt?: string }) {
  const imageClassName = "h-7 w-auto max-w-none shrink-0";
  return (
    <>
      <Image src="/brand/paylink-logo-light.svg" alt={alt} width={92} height={28}
        className={`${imageClassName} dark:hidden`} unoptimized />
      <Image src="/brand/paylink-logo-dark.svg" alt={alt} width={92} height={28}
        className={`${imageClassName} hidden dark:block`} unoptimized />
    </>
  );
}

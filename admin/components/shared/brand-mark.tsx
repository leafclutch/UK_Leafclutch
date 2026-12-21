import Image from "next/image"

import { cn } from "@/lib/utils"

export function BrandMark({ className }: { className?: string }) {
  return <Image src="/brand/emblem.png" alt="" width={256} height={256} className={className} />
}

export function BrandWordmark({
  className,
  preload = false,
}: {
  className?: string
  preload?: boolean
}) {
  return (
    <>
      <Image
        src="/brand/leafclutch.png"
        alt="Leafclutch"
        width={720}
        height={218}
        preload={preload}
        className={cn("dark:hidden", className)}
      />
      <Image
        src="/brand/leafclutch-light.png"
        alt=""
        aria-hidden
        width={720}
        height={218}
        className={cn("hidden dark:block", className)}
      />
    </>
  )
}

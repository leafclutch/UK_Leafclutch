"use client"

import { Toaster as SonnerToaster, type ToasterProps as SonnerToasterProps } from "sonner"
import "./toaster.css"

type ToasterProps = SonnerToasterProps

export function Toaster(props: ToasterProps) {
  return <SonnerToaster {...props} />
}

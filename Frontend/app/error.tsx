"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import logo from "@/assets/not-found.webp";

type ErrorPageProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function ErrorPage({ reset }: ErrorPageProps): ReactNode {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-5 text-center">
      <div
        aria-hidden="true"
        className="mb-4 flex items-center font-jakarta text-7xl font-bold leading-none text-primary sm:text-8xl lg:text-[12rem]"
      >
        <span>O</span>
        <span className="animate-spin [animation-duration:20s]">
          <Image
            src={logo}
            alt=""
            width={192}
            height={192}
            className="size-[0.75em]"
          />
        </span>
        <span>PS!</span>
      </div>
      <h1 className="font-jakarta text-2xl font-bold text-primary sm:text-3xl">
        Something went wrong
      </h1>
      <p className="mt-3 max-w-md text-text-medium">
        We couldn&apos;t load this page. Try again later.
      </p>
      <div className="mt-8">
        <button type="button" onClick={reset} className="btn btn-outline w-fit">
          Try again
        </button>
      </div>
    </main>
  );
}

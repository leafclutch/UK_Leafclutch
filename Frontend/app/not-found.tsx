import Image from "next/image";
import logo from "@/assets/not-found.webp";
import Button from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center h-screen">
      <p>The page you are looking for does not exist</p>
      <div className="mt-4 mb-12 flex items-center text-7xl leading-none font-jakarta font-bold text-primary sm:text-8xl lg:text-[12rem]">
        <span>4</span>
        <span className="animate-spin [animation-duration:20s]">
          <Image
            src={logo}
            alt="Leaf"
            width={192}
            height={192}
            className="size-[0.75em]"
          />
        </span>
        <span>4</span>
      </div>
      <Button
        href={"/"}
        label={"Go Back"}
        variant="primary"
        showArrow
        className="text-background"
      />
    </div>
  );
}

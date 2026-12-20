import Link from "next/link";
import { ArrowUpRightIcon } from "@phosphor-icons/react/dist/ssr";

type ButtonProps = {
  href: string;
  label: string;
  variant?: "primary" | "outline";
  showArrow?: boolean;
  className?: string;
};

const variantStyles = {
  primary: {
    button: "btn btn-primary",
    arrowBadge: "bg-background",
    arrowIcon: "text-primary",
  },
  outline: {
    button: "btn btn-outline",
    arrowBadge: "border-2 border-primary",
    arrowIcon: "text-primary",
  },
};

export default function Button({
  href,
  label,
  variant = "primary",
  showArrow = false,
  className = "",
}: ButtonProps) {
  const styles = variantStyles[variant];

  return (
    <Link
      href={href}
      className={`${styles.button} w-fit ${showArrow ? "pl-5 pr-2 justify-between" : ""} ${className}`}
    >
      {label}
      {showArrow && (
        <span
          aria-hidden="true"
          className={`${styles.arrowBadge} ml-4 inline-flex size-9 shrink-0 items-center justify-center rounded-full`}
        >
          <ArrowUpRightIcon size={18} className={styles.arrowIcon} />
        </span>
      )}
    </Link>
  );
}

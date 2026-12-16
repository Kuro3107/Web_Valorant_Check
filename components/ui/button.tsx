import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import type { ComponentProps } from "react";
const variants = cva(
  "inline-flex items-center justify-center gap-2 rounded-md font-semibold transition hover:brightness-125",
  {
    variants: {
      variant: {
        default: "bg-[#ff5266] text-white px-4 py-3",
        outline: "border border-white/20 bg-white/5 px-4 py-2",
      },
    },
  },
);
export function Button({
  asChild,
  variant = "default",
  ...props
}: ComponentProps<"button"> & {
  asChild?: boolean;
  variant?: "outline" | "default";
}) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={variants({ variant })} {...props} />;
}

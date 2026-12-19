import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
const buttonVariants = cva("btn", {
  variants: { variant: { default: "", outline: "outlineBtn" } },
  defaultVariants: { variant: "default" },
});
export function Button({
  asChild,
  variant,
  className,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      data-slot="button"
      className={buttonVariants({ variant, className })}
      {...props}
    />
  );
}

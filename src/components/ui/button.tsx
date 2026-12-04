import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF7F2] disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        primary: "bg-[#141210] text-[#FAF7F2] hover:bg-[#2c2723] rounded-md",
        accent: "bg-[#D9381E] text-white hover:bg-[#B82C15] rounded-md",
        outline:
          "border border-[#CFC5B4] bg-transparent text-[#141210] hover:bg-[#F2EDE4] rounded-md",
        ghost: "bg-transparent text-[#141210] hover:bg-[#F2EDE4] rounded-md",
        destructive: "bg-[#9E1C1C] text-white hover:bg-[#7F1515] rounded-md",
        link: "text-[#141210] underline underline-offset-4 hover:text-[#D9381E] p-0 h-auto",
      },
      size: {
        sm: "h-9 px-3.5 text-xs tracking-wide",
        md: "h-10 px-5 text-sm",
        lg: "h-12 px-7 text-sm tracking-wide",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };

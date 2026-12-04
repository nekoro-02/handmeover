import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium tracking-wide transition-colors",
  {
    variants: {
      variant: {
        neutral: "bg-[#F2EDE4] text-[#4E4942] border border-[#E4DDD1]",
        accent: "bg-[#FCEBDF] text-[#B82C15] border border-[#F5C7B8]",
        success: "bg-[#EAF3ED] text-[#245C3E] border border-[#C6DFCF]",
        warning: "bg-[#FBF2DF] text-[#8A5300] border border-[#EED8A8]",
        danger: "bg-[#FBEAEA] text-[#9E1C1C] border border-[#EDC2C2]",
        ink: "bg-[#141210] text-[#FAF7F2]",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

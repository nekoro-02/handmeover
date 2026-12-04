import * as React from "react";
import { cn } from "@/lib/utils";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-10 w-full rounded-md border border-[#CFC5B4] bg-white px-3.5 py-2 text-sm text-[#141210] placeholder:text-[#8E877D] transition-colors focus-visible:outline-none focus-visible:border-[#141210] focus-visible:ring-1 focus-visible:ring-[#141210] disabled:cursor-not-allowed disabled:bg-[#F2EDE4] disabled:opacity-60",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };

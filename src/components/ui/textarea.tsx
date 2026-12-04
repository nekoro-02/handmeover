import * as React from "react";
import { cn } from "@/lib/utils";

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          "flex min-h-[96px] w-full rounded-md border border-[#CFC5B4] bg-white px-3.5 py-2.5 text-sm text-[#141210] placeholder:text-[#8E877D] transition-colors focus-visible:outline-none focus-visible:border-[#141210] focus-visible:ring-1 focus-visible:ring-[#141210] disabled:cursor-not-allowed disabled:bg-[#F2EDE4] disabled:opacity-60",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Textarea.displayName = "Textarea";

export { Textarea };

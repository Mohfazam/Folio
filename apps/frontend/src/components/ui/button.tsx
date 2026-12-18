import { forwardRef } from "react";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary";
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "primary", loading, children, className = "", disabled, ...props }, ref) => (
    <button
      {...props}
      ref={ref}
      disabled={disabled || loading}
      aria-busy={loading || props["aria-busy"]}
      className={`fo-button fo-button--${variant} ${className}`}
    >
      {loading && <span aria-hidden="true" className="size-3.5 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:hidden" />}
      {children}
    </button>
  )
);
Button.displayName = "Button";

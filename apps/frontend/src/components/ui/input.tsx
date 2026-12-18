import { forwardRef, useId } from "react";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, id, className = "", ...props }, ref) => {
    const generatedId = useId();
    const fieldId = id ?? generatedId;
    const errorId = error ? `${fieldId}-error` : undefined;
    const description = [props["aria-describedby"], errorId].filter(Boolean).join(" ");

    return (
      <div className="fo-field">
        {label && <label htmlFor={fieldId} className="fo-label">{label}</label>}
        <input
          {...props}
          ref={ref}
          id={fieldId}
          aria-invalid={error ? true : props["aria-invalid"]}
          aria-describedby={description || undefined}
          className={`fo-control ${className}`}
        />
        {error && <span id={errorId} className="fo-error" role="alert">{error}</span>}
      </div>
    );
  }
);
Input.displayName = "Input";

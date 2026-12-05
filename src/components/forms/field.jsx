'use client';

import { useFormStatus } from 'react-dom';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * Label + control + hint/error, wired for accessibility (aria-describedby / aria-invalid
 * are passed to the child through `render`).
 * @param {{ id: string, label: React.ReactNode, error?: string[] | string, hint?: React.ReactNode, className?: string, children: (a11y: { id: string, 'aria-invalid'?: boolean, 'aria-describedby'?: string }) => React.ReactNode }} props
 */
export function Field({ id, label, error, hint, className, children }) {
  const message = Array.isArray(error) ? error[0] : error;
  const describedBy = message ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cn('grid gap-1.5', className)}>
      <Label htmlFor={id}>{label}</Label>
      {children({ id, 'aria-invalid': message ? true : undefined, 'aria-describedby': describedBy })}
      {message ? (
        <p id={`${id}-error`} className="text-destructive text-xs">
          {message}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-muted-foreground text-xs">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Native <select> styled like the Input primitive: works with FormData and on mobile. */
export function NativeSelect({ className, ...props }) {
  return (
    <select
      className={cn(
        'border-input focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive dark:bg-input/30 h-8 w-full rounded-lg border bg-transparent px-2 text-base outline-none focus-visible:ring-3 md:text-sm',
        className,
      )}
      {...props}
    />
  );
}

/** Submit button that disables itself and shows `pendingText` while the form's action runs. */
export function SubmitButton({ children, pendingText, ...props }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} aria-disabled={pending} {...props}>
      {pending ? (pendingText ?? 'Saving…') : children}
    </Button>
  );
}

/**
 * Card-style radio option (native input, so it submits with the form).
 * @param {{ name: string, value: string, defaultChecked?: boolean, title: string, description?: string, disabled?: boolean }} props
 */
export function RadioCard({ name, value, defaultChecked, title, description, disabled }) {
  return (
    <label
      className={cn(
        'has-checked:border-primary has-checked:bg-primary/5 has-focus-visible:ring-ring/50 flex cursor-pointer gap-3 rounded-lg border p-3 has-focus-visible:ring-3',
        disabled && 'cursor-not-allowed opacity-60',
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        defaultChecked={defaultChecked}
        disabled={disabled}
        className="accent-primary mt-0.5"
      />
      <span className="grid gap-0.5">
        <span className="text-sm font-medium">{title}</span>
        {description && <span className="text-muted-foreground text-xs">{description}</span>}
      </span>
    </label>
  );
}

/** Top-of-form message for useActionState results. */
export function FormMessage({ state }) {
  if (!state?.message) return null;
  return (
    <p
      role={state.ok ? 'status' : 'alert'}
      className={cn(
        'rounded-md p-3 text-sm',
        state.ok
          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
          : 'bg-destructive/10 text-destructive',
      )}
    >
      {state.message}
    </p>
  );
}

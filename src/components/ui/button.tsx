import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cn } from '@/lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'secondary', size = 'md', asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';

    const variantClasses: Record<NonNullable<ButtonProps['variant']>, string> = {
      primary:
        'bg-[var(--btn)] text-white hover:bg-[var(--btn-hover)] shadow-[0_10px_26px_-8px_rgba(238,22,96,0.55)]',
      secondary:
        'border border-[var(--b)] bg-[var(--s)] text-[var(--t)] hover:bg-[var(--s2)] hover:border-[var(--b2)]',
      ghost: 'text-[var(--t2)] hover:text-[var(--t)] hover:bg-[var(--s3)]',
      danger: 'bg-[var(--dg)] text-white hover:opacity-90',
    };

    const sizeClasses: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'h-8 px-3 text-xs rounded-lg',
      md: 'h-10 px-4 text-sm rounded-[10px]',
      lg: 'h-12 px-5 text-[15px] rounded-xl',
      icon: 'h-9 w-9 rounded-lg p-0',
    };

    return (
      <Comp
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center gap-2 font-semibold transition-colors cursor-pointer disabled:pointer-events-none disabled:opacity-50',
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import s from './Button.module.css';
import { cx } from './cx';

export type ButtonVariant =
  'primary' | 'secondary' | 'subtle' | 'dark' | 'accentOutline' | 'tint' | 'ghost' | 'danger' | 'onDark';
export type ButtonSize = 'lg' | 'md' | 'sm' | 'xs';

interface StyleProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  pill?: boolean;
}

const classes = ({ variant = 'primary', size = 'md', block, pill }: StyleProps, extra?: string) =>
  cx(s.btn, s[variant], s[size], block && s.block, pill && s.pill, extra);

type ButtonProps = StyleProps & ButtonHTMLAttributes<HTMLButtonElement>;

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant, size, block, pill, className, type = 'button', ...rest },
  ref,
) {
  return (
    <button ref={ref} type={type} className={classes({ variant, size, block, pill }, className)} {...rest} />
  );
});

type LinkButtonProps = StyleProps & LinkProps;

export function LinkButton({ variant, size, block, pill, className, ...rest }: LinkButtonProps) {
  return <Link className={classes({ variant, size, block, pill }, className)} {...rest} />;
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  bare?: boolean;
  children: ReactNode;
}

export function IconButton({ label, bare, className, children, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cx(s.iconBtn, bare && s.iconBtnBare, className)}
      {...rest}
    >
      {children}
    </button>
  );
}

export function IconLink({ label, className, children, ...rest }: LinkProps & { label: string }) {
  return (
    <Link aria-label={label} title={label} className={cx(s.iconBtn, className)} {...rest}>
      {children}
    </Link>
  );
}

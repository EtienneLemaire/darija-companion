import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react';
import s from './Field.module.css';
import { cx } from './cx';
import { Icon } from './Icon';

interface FieldShellProps {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  id: string;
  children: ReactNode;
  className?: string;
}

function FieldShell({ label, hint, error, id, children, className }: FieldShellProps) {
  return (
    <div className={cx(s.field, className)}>
      <label className={s.label} htmlFor={id}>
        {label}
      </label>
      {children}
      {error ? (
        <div className={s.error} id={`${id}-msg`}>
          {error}
        </div>
      ) : (
        hint && (
          <div className={s.hint} id={`${id}-msg`}>
            {hint}
          </div>
        )
      )}
    </div>
  );
}

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  value: string;
  onChange: (value: string) => void;
  /** 15px regular text, for notes. */
  light?: boolean;
  compact?: boolean;
  /** Darija Latin: no autocapitalisation / autocorrect / spellcheck. */
  latinDarija?: boolean;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, hint, error, value, onChange, light, compact, latinDarija, className, id, ...rest },
  ref,
) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const darijaProps = latinDarija
    ? { autoCapitalize: 'off', autoCorrect: 'off', spellCheck: false, autoComplete: 'off' }
    : {};
  return (
    <FieldShell label={label} hint={hint} error={error} id={fieldId} className={className}>
      <input
        ref={ref}
        id={fieldId}
        className={cx(s.input, light && s.light, compact && s.compact)}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${fieldId}-msg` : undefined}
        {...darijaProps}
        {...rest}
      />
    </FieldShell>
  );
});

/** Right-to-left Arabic input — never mixed with Latin in the same control. */
export const ArabicField = forwardRef<HTMLInputElement, Omit<TextFieldProps, 'latinDarija' | 'light'>>(
  function ArabicField({ label, hint, error, value, onChange, compact, className, id, ...rest }, ref) {
    const autoId = useId();
    const fieldId = id ?? autoId;
    return (
      <FieldShell label={label} hint={hint} error={error} id={fieldId} className={className}>
        <input
          ref={ref}
          id={fieldId}
          dir="rtl"
          lang="ar"
          inputMode="text"
          autoComplete="off"
          spellCheck={false}
          className={cx(s.input, s.arabic, compact && s.compact)}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          {...rest}
        />
      </FieldShell>
    );
  },
);

interface TextAreaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange'> {
  label: ReactNode;
  hint?: ReactNode;
  value: string;
  onChange: (value: string) => void;
}

export function TextArea({ label, hint, value, onChange, className, id, ...rest }: TextAreaProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldShell label={label} hint={hint} id={fieldId} className={className}>
      <textarea
        id={fieldId}
        className={cx(s.input, s.light, s.textarea)}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        {...rest}
      />
    </FieldShell>
  );
}

/** Native select (the phone's own picker), styled like a text field. */
export function SelectField({
  label,
  hint,
  value,
  onChange,
  options,
  className,
  compact,
}: {
  label: ReactNode;
  hint?: ReactNode;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  className?: string;
  compact?: boolean;
}) {
  const fieldId = useId();
  return (
    <FieldShell label={label} hint={hint} id={fieldId} className={className}>
      <select
        id={fieldId}
        className={cx(s.input, s.select, compact && s.compact)}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={hint ? `${fieldId}-msg` : undefined}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

export function SearchField({
  value,
  onChange,
  placeholder = 'Français, darija ou arabe',
  label = 'Rechercher',
  autoFocus,
  lang,
  enterKeyHint,
  onEnter,
  clearLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  label?: string;
  autoFocus?: boolean;
  /** Language of what is typed (the dictionary takes English). */
  lang?: string;
  enterKeyHint?: InputHTMLAttributes<HTMLInputElement>['enterKeyHint'];
  onEnter?: () => void;
  /** Shows a × button that empties the field. */
  clearLabel?: string;
}) {
  return (
    <div className={s.search}>
      <Icon name="search" size={18} />
      <input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        autoFocus={autoFocus}
        lang={lang}
        className={clearLabel ? s.ownClear : undefined}
        enterKeyHint={enterKeyHint}
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={
          onEnter
            ? (e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onEnter();
                }
              }
            : undefined
        }
      />
      {clearLabel && value && (
        <button type="button" className={s.searchClear} aria-label={clearLabel} onClick={() => onChange('')}>
          <Icon name="close" size={18} />
        </button>
      )}
    </div>
  );
}

export function Checkbox({
  label,
  checked,
  onChange,
}: {
  label: ReactNode;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className={s.check}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Image from 'next/image';
import { HeartSpinner, MoshLogo } from './mosh/brand';
import { useTheme } from './theme';
import { LoaderCircle } from 'lucide-react';
import { X, ChevronDown, type StudioIcon } from './icons';

export function Logo() {
  if (useTheme().theme === 'mosh') return <MoshLogo />;
  return (
    <span className="wordmark">
      <Image src="/icon.svg" width={36} height={36} unoptimized alt="" />
      phottly
    </span>
  );
}

export function IconButton({
  icon: Icon,
  label,
  active,
  ...props
}: { icon: StudioIcon; label: string; active?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`icon-btn${active ? ' active' : ''}`}
      title={label}
      aria-label={label}
      {...props}
    >
      <Icon size={18} filled={active} />
    </button>
  );
}

export function Modal({
  title,
  children,
  onClose,
  className = '',
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className={`modal ${className}`}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="dialog-body">
        <div className="dialog-header">
          <h2>{title}</h2>
          <IconButton icon={X} label="Close" onClick={onClose} />
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Control<T extends string>({
  label,
  value,
  options,
  onChange,
  icon,
  format,
  disabled,
}: {
  label: string;
  value: T;
  options: readonly T[];
  onChange: (value: T) => void;
  icon?: ReactNode;
  format?: (value: T) => string;
  disabled?: boolean;
}) {
  return (
    <label className="field">
      <span className="label">{label}</span>
      <span className="select-box">
        {icon}
        <span>{format ? format(value) : value}</span>
        {options.length > 1 && <ChevronDown size={15} />}
        <select
          aria-label={label}
          value={value}
          onChange={(e) => onChange(e.target.value as T)}
          disabled={disabled || options.length < 2}
        >
          {options.map((item) => (
            <option key={item} value={item}>
              {format ? format(item) : item}
            </option>
          ))}
        </select>
      </span>
    </label>
  );
}

export function Spinner() {
  if (useTheme().theme === 'mosh') return <HeartSpinner />;
  return <LoaderCircle aria-hidden size={18} className="spin" />;
}

export function LocalPhoto({ file, alt }: { file: File; alt: string }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url ? <Image unoptimized src={url} alt={alt} fill draggable={false} /> : null;
}

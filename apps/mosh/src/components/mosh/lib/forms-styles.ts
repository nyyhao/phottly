import { cva } from 'class-variance-authority';
export const fieldSurfaceVariants = cva(
  [
    'relative flex w-full min-w-0 bg-mosh-field text-mosh-fg ring-1 ring-inset ring-mosh-field-line',
    'transition-[background-color,box-shadow] duration-160 ease-out',
    'hover:bg-mosh-field-hover',
    'focus-within:ring-2 focus-within:ring-mosh-focus',
    'data-[invalid=true]:ring-2 data-[invalid=true]:ring-mosh-danger-text data-[invalid=true]:focus-within:ring-mosh-danger-text',
    'data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-45 data-[disabled=true]:hover:bg-mosh-field',
  ],
  {
    variants: {
      size: {
        sm: 'min-h-9 rounded-[12px] text-[13px]',
        md: 'min-h-11 rounded-[16px] text-[14.5px]',
        lg: 'min-h-13 rounded-[18px] text-[15.5px]',
      },
    },
    defaultVariants: { size: 'md' },
  },
);
export type FieldSize = 'sm' | 'md' | 'lg';
export const fieldInset: Record<FieldSize, string> = {
  sm: 'gap-2 px-3 [&_[data-slot$=-affix]_svg]:size-4',
  md: 'gap-2.5 px-3.5 [&_[data-slot$=-affix]_svg]:size-[18px]',
  lg: 'gap-3 px-4 [&_[data-slot$=-affix]_svg]:size-5',
};
export const fieldNativeInput =
  'h-full min-w-0 flex-1 bg-transparent font-medium text-mosh-fg outline-none pointer-coarse:text-[16px] placeholder:font-normal placeholder:text-mosh-faint disabled:cursor-not-allowed autofill:shadow-[inset_0_0_0_1000px_var(--mosh-field)] autofill:[-webkit-text-fill-color:var(--mosh-fg)] [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none';

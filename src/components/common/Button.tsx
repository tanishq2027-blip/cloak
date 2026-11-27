import React from 'react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success';
  size?: 'sm' | 'md' | 'lg';
  icon?: React.ReactNode;
  loading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  className = '',
  disabled,
  ...props
}) => {
  const baseClasses =
    'inline-flex items-center justify-center font-medium select-none btn-tactile focus:outline-none focus:ring-2 focus:ring-[#C85A32]/30 focus:ring-offset-1 disabled:opacity-40 disabled:pointer-events-none cursor-pointer';

  const sizeClasses = {
    sm: 'text-xs px-3 py-1.5 gap-1.5 rounded-md',
    md: 'text-sm px-4 py-2 gap-2 rounded-md',
    lg: 'text-base px-5 py-2.5 gap-2.5 rounded-md',
  };

  const variantClasses = {
    primary:
      'bg-[#C85A32] hover:bg-[#B24C26] text-white font-semibold shadow-sm',
    secondary:
      'bg-[#F3F1EC] hover:bg-[#E5E2DC] text-[#1C1917] border border-[#E5E2DC]',
    outline:
      'bg-transparent hover:bg-[#F3F1EC] text-[#1C1917] border border-[#E5E2DC] hover:border-[#D1CCC2]',
    ghost:
      'bg-transparent hover:bg-[#F3F1EC] text-[#57534E] hover:text-[#1C1917]',
    danger:
      'bg-[#FCEEEC] hover:bg-[#f9ddd9] text-[#B9382C] border border-[#B9382C]/20',
    success:
      'bg-[#EDF5F0] hover:bg-[#dceee4] text-[#3D7A5A] border border-[#3D7A5A]/20',
  };

  return (
    <button
      className={`${baseClasses} ${sizeClasses[size]} ${variantClasses[variant]} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <svg
          className="animate-spin -ml-0.5 mr-2 h-4 w-4 text-current"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
      ) : icon ? (
        <span className="shrink-0">{icon}</span>
      ) : null}
      {children}
    </button>
  );
};

import React from "react";

interface Option {
  label: string;
  value: string;
}

interface SelectProps {
  label: string;
  name: string;
  value: string;
  options: Option[];
  required?: boolean;
  error?: string;
  disabled?: boolean;
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
}

const Select = ({
  label,
  name,
  value,
  options,
  required = false,
  error,
  disabled = false,
  onChange,
}: SelectProps) => {
  return (
    <div className="w-full">
      <label
        htmlFor={name}
        className="mb-2 block text-sm font-semibold text-slate-700"
      >
        {label}

        {required && (
          <span className="ml-1 text-red-500">*</span>
        )}
      </label>

      <select
        id={name}
        name={name}
        required={required}
        value={value}
        disabled={disabled}
        onChange={onChange}
        className={`
          w-full
          rounded-xl
          border
          bg-white
          px-4
          py-3
          text-sm
          text-slate-700
          shadow-sm
          outline-none
          transition-all
          duration-200

          ${
            error
              ? "border-red-500 focus:border-red-500 focus:ring-4 focus:ring-red-100"
              : "border-slate-300 focus:border-blue-600 focus:ring-4 focus:ring-blue-100"
          }

          ${
            disabled
              ? "cursor-not-allowed bg-slate-100 opacity-70"
              : "hover:border-blue-400"
          }
        `}
      >
        <option value="">
          Select {label}
        </option>

        {options.map((option) => (
          <option
            key={option.value}
            value={option.value}
          >
            {option.label}
          </option>
        ))}
      </select>

      {error && (
        <p className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
};

export default Select;
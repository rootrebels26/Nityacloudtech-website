import React from "react";
import { LoaderCircle, ArrowRight } from "lucide-react";

interface ButtonProps {
  type?: "button" | "submit" | "reset";
  text: string;
  disabled?: boolean;
}

const Button = ({
  type = "button",
  text,
  disabled = false,
}: ButtonProps) => {
  return (
    <button
      type={type}
      disabled={disabled}
      className="group flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-6 text-base font-semibold text-white shadow-lg transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:from-blue-700 hover:to-indigo-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0 disabled:hover:shadow-lg"
    >
      {disabled ? (
        <>
          <LoaderCircle className="h-5 w-5 animate-spin" />
          Registering...
        </>
      ) : (
        <>
          {text}
          <ArrowRight className="h-5 w-5 transition-transform duration-300 group-hover:translate-x-1" />
        </>
      )}
    </button>
  );
};

export default Button;
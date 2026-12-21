import type { ComponentProps } from "react";
import { Link } from "react-router";
import { buttonStyles, type ButtonVariant } from "../../utils/buttonStyles.ts";

interface ButtonProps extends ComponentProps<"button"> {
  variant?: ButtonVariant;
}

export function Button({
  variant = "secondary",
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`${buttonStyles[variant]} ${className}`}
      {...props}
    />
  );
}

interface ButtonLinkProps extends ComponentProps<typeof Link> {
  variant?: ButtonVariant;
}

export function ButtonLink({
  variant = "secondary",
  className = "",
  ...props
}: ButtonLinkProps) {
  return (
    <Link className={`${buttonStyles[variant]} ${className}`} {...props} />
  );
}

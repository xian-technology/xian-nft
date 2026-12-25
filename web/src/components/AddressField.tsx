import type { ReactNode } from "react";
import { parseAddress } from "../lib/address";
import { Field } from "./Field";

/** A text field for a Xian address that says so when the text is none. */
export function AddressField({ label, hint, optional, value, onChange, placeholder = "Xian address", autoFocus }: {
  label: ReactNode;
  hint?: ReactNode;
  optional?: boolean;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const invalid = parseAddress(value) === null;
  return (
    <Field label={label} hint={hint} optional={optional}>
      <input
        className="control"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        aria-invalid={invalid}
        autoFocus={autoFocus}
      />
      {invalid && (
        <span className="block text-sm text-danger">
          This is not a Xian address. It has 64 characters, or it is a contract name that starts with con_.
        </span>
      )}
    </Field>
  );
}

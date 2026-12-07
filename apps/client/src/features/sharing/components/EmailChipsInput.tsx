import { Pill, PillsInput } from "@mantine/core";
import { useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { MAX_INVITATION_EMAILS } from "@shared/schemas/sharing";
import { mergeEmails, parseEmailInput, type MergedEmails } from "../utils/emails";

export interface EmailChips {
  emails: string[];
  draft: string;
  setDraft: (text: string) => void;
  error: string | null;
  setError: (message: string | null) => void;
  /** What the chips would be if `text` were committed now. Changes nothing. */
  preview: (text: string) => MergedEmails & { invalid: string[] };
  /** Turns `text` into chips. Invalid tokens stay in the input so they can be fixed. */
  commit: (text: string) => void;
  remove: (email: string) => void;
  clear: () => void;
}

/** Chip state for the invite form: typed or pasted addresses, shown as removable chips. */
export function useEmailChips(): EmailChips {
  const { t } = useTranslation("sharing");
  const [emails, setEmails] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

  const preview = (text: string) => {
    const parsed = parseEmailInput(text);
    return { ...mergeEmails(emails, parsed.valid), invalid: parsed.invalid };
  };

  const commit = (text: string) => {
    const next = preview(text);
    setEmails(next.emails);
    setDraft(next.invalid.join(" "));
    if (next.invalid.length > 0) {
      setError(t("invalidEmails", { emails: next.invalid.join(", ") }));
    } else if (next.overflow > 0) {
      setError(t("tooManyEmails", { max: MAX_INVITATION_EMAILS }));
    } else {
      setError(null);
    }
  };

  const remove = (email: string) => {
    setEmails((current) => current.filter((item) => item !== email));
    setError(null);
  };

  const clear = () => {
    setEmails([]);
    setDraft("");
    setError(null);
  };

  return { emails, draft, setDraft, error, setError, preview, commit, remove, clear };
}

interface EmailChipsInputProps {
  chips: EmailChips;
  label: string;
  placeholder: string;
  disabled?: boolean;
}

/** Address input that turns entries into chips on Enter, comma, blur or paste. */
export function EmailChipsInput({ chips, label, placeholder, disabled }: EmailChipsInputProps) {
  const { t } = useTranslation("sharing");
  const { emails, draft, setDraft, error, commit, remove } = chips;

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      if (draft.trim() !== "") {
        commit(draft);
      }
    } else if (event.key === "Backspace" && draft === "" && emails.length > 0) {
      remove(emails[emails.length - 1]);
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData("text");
    if (pasted.trim() !== "") {
      event.preventDefault();
      commit(`${draft} ${pasted}`);
    }
  };

  return (
    <PillsInput
      label={label}
      error={error}
      description={t("inviteEmailsHint", { max: MAX_INVITATION_EMAILS })}
      disabled={disabled}
    >
      <Pill.Group>
        {emails.map((email) => (
          <Pill
            key={email}
            withRemoveButton
            onRemove={() => remove(email)}
            removeButtonProps={{ "aria-label": t("removeEmail", { email }) }}
          >
            {email}
          </Pill>
        ))}
        <PillsInput.Field
          aria-label={label}
          placeholder={emails.length === 0 ? placeholder : undefined}
          value={draft}
          onChange={(event) => setDraft(event.currentTarget.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          onBlur={() => {
            if (draft.trim() !== "") {
              commit(draft);
            }
          }}
          disabled={disabled}
        />
      </Pill.Group>
    </PillsInput>
  );
}

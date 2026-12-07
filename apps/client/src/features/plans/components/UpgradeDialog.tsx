import { Button, Group, Modal, Stack, Text, TextInput } from "@mantine/core";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useJoinProWaitlist } from "../hooks/useJoinProWaitlist";
import { usePlan } from "../hooks/usePlan";
import type { PlanLimitFailure, PlanName } from "../model/types";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface UpgradeDialogProps {
  failure: PlanLimitFailure;
  onClose: () => void;
}

/**
 * Explains a plan-limit refusal and offers the Pro waitlist. Opened by UpgradeDialogHost; the
 * plan query runs only while this is open.
 */
export function UpgradeDialog({ failure, onClose }: UpgradeDialogProps) {
  const { t, i18n } = useTranslation("plans");
  const { plan: currentPlan, limits, isPro } = usePlan();
  const planName: PlanName = failure.plan ?? currentPlan ?? "free";
  const planLabel = t(`plan.${planName}`);
  const kind = kindOf(failure.code);

  const body = (() => {
    switch (kind) {
      case "projects":
        if (failure.limit !== null && failure.used !== null) {
          return t("body.projects", { plan: planLabel, limit: failure.limit, used: failure.used });
        }
        return t("body.generic");
      case "ai": {
        const limit = failure.limit ?? limits?.aiRequestsPerDay ?? null;
        const time = failure.resetAt ? resetTime(failure.resetAt, i18n.language) : null;
        const reset = time ? t("reset.local", { time }) : t("reset.utc");
        return limit === null
          ? t("body.aiNoLimit", { plan: planLabel, reset })
          : t("body.ai", { plan: planLabel, limit, reset });
      }
      case "collaborators":
        return failure.limit !== null
          ? t("body.collaborators", { plan: planLabel, limit: failure.limit })
          : t("body.generic");
      default:
        return t("body.generic");
    }
  })();

  return (
    <Modal opened onClose={onClose} title={t(`title.${kind}`)} centered radius="md" size="md">
      <Stack gap="md">
        <Text>{body}</Text>
        <Text size="sm" c="dimmed">
          {t("plan.current", { plan: planLabel })} {t("proIncludes")}
        </Text>
        {!isPro && <WaitlistForm source={sourceFor(failure.code)} />}
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            {t("close")}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

type Kind = "projects" | "ai" | "collaborators" | "generic";

function kindOf(code: string): Kind {
  if (code === "PLAN_LIMIT_PROJECTS") return "projects";
  if (code === "AI_QUOTA_EXCEEDED") return "ai";
  if (code === "PLAN_LIMIT_COLLABORATORS") return "collaborators";
  return "generic";
}

/** Waitlist source names the screen that asked, in the server's lowercase-and-dashes form. */
function sourceFor(code: string): string {
  return `upgrade-${code.toLowerCase().replaceAll("_", "-")}`;
}

/** The local clock time of a reset, e.g. "21:00". Null when the stored time is not a date. */
function resetTime(iso: string, language: string): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(language, { hour: "2-digit", minute: "2-digit" }).format(date);
}

interface WaitlistFormProps {
  source: string;
}

/** Email field for the Pro waitlist. The server answers the same for new and known emails. */
function WaitlistForm({ source }: WaitlistFormProps) {
  const { t } = useTranslation("plans");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const join = useJoinProWaitlist();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = email.trim();
    if (!EMAIL_PATTERN.test(value)) {
      setError(t("waitlist.invalidEmail"));
      return;
    }
    setError(null);
    join.mutate({ email: value, source }, { onError: () => setError(t("waitlist.failed")) });
  }

  return (
    <Stack gap="xs">
      <Text fw={600}>{t("waitlist.heading")}</Text>
      <Text size="sm" c="dimmed">
        {t("waitlist.text")}
      </Text>
      {join.isSuccess ? (
        <Text component="output" size="sm" c="teal">
          {t("waitlist.joined")}
        </Text>
      ) : (
        <form onSubmit={submit} noValidate>
          <Group align="flex-start" gap="xs" wrap="nowrap">
            <TextInput
              flex={1}
              type="email"
              autoComplete="email"
              label={t("waitlist.emailLabel")}
              value={email}
              onChange={(event) => setEmail(event.currentTarget.value)}
              error={error}
            />
            <Button type="submit" mt={24} loading={join.isPending}>
              {t("waitlist.submit")}
            </Button>
          </Group>
        </form>
      )}
    </Stack>
  );
}

import { afterEach, describe, expect, it } from "vite-plus/test";
import { useMutation } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { apiPost } from "@lib/api/api-client";
import { installFakeApi, renderWithPlanProviders } from "../test/test-utils";
import { openPlanLimitDialog, useUpgradeDialogStore } from "../store/upgrade-store";
import { UpgradeDialogHost } from "./UpgradeDialogHost";

/** A button whose mutation calls the API the way a feature does. */
function CreateProjectButton() {
  const mutation = useMutation({
    mutationFn: () => apiPost("/projects/new", { name: "Campaña" }),
  });
  return (
    <button type="button" onClick={() => mutation.mutate()}>
      Create project
    </button>
  );
}

afterEach(() => {
  useUpgradeDialogStore.getState().close();
});

describe("UpgradeDialogHost", () => {
  it("opens for a plan-limit refusal from any mutation, without the feature doing anything", async () => {
    installFakeApi([
      {
        method: "POST",
        path: /^\/projects\/new$/,
        handle: () => ({
          status: 403,
          body: {
            error: true,
            code: "PLAN_LIMIT_PROJECTS",
            message: "limit",
            details: { plan: "free", limit: 3, used: 3 },
          },
        }),
      },
      {
        method: "GET",
        path: /^\/me\/plan$/,
        handle: () => ({
          body: {
            plan: "free",
            limits: { projects: 3, collaboratorsPerProject: 3, aiRequestsPerDay: 60 },
            usage: { projects: 3, aiRequestsToday: 0 },
          },
        }),
      },
    ]);
    renderWithPlanProviders(
      <>
        <UpgradeDialogHost />
        <CreateProjectButton />
      </>,
    );
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Create project" }));

    expect(
      await screen.findByRole("dialog", { name: "Project limit reached" }),
    ).toBeInTheDocument();
  });

  it("stays closed for other failures", async () => {
    const { calls } = installFakeApi([
      {
        method: "POST",
        path: /^\/projects\/new$/,
        handle: () => ({
          status: 500,
          body: { error: true, code: "INTERNAL", message: "boom" },
        }),
      },
    ]);
    renderWithPlanProviders(
      <>
        <UpgradeDialogHost />
        <CreateProjectButton />
      </>,
    );
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Create project" }));
    await waitFor(() => expect(calls).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("openPlanLimitDialog", () => {
  it("returns false and stays closed for an error that is not a plan limit", () => {
    expect(openPlanLimitDialog(new Error("network down"))).toBe(false);
    expect(useUpgradeDialogStore.getState().failure).toBeNull();
  });

  it("stores the failure and returns true for a plan limit", () => {
    expect(openPlanLimitDialog({ code: "AI_QUOTA_EXCEEDED", resetAt: null })).toBe(true);
    expect(useUpgradeDialogStore.getState().failure).toMatchObject({
      code: "AI_QUOTA_EXCEEDED",
    });
  });
});

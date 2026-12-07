import { describe, expect, it, vi } from "vite-plus/test";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { installFakeApi, renderWithPlanProviders } from "../test/test-utils";
import type { MyPlan, PlanLimitFailure } from "../model/types";
import { UpgradeDialog } from "./UpgradeDialog";

const FREE_PLAN: MyPlan = {
  plan: "free",
  limits: { projects: 3, collaboratorsPerProject: 3, aiRequestsPerDay: 60 },
  usage: { projects: 3, aiRequestsToday: 60 },
};

const PRO_PLAN: MyPlan = {
  plan: "pro",
  limits: { projects: null, collaboratorsPerProject: 25, aiRequestsPerDay: 1000 },
  usage: { projects: 4, aiRequestsToday: 12 },
};

const PROJECT_LIMIT: PlanLimitFailure = {
  code: "PLAN_LIMIT_PROJECTS",
  plan: "free",
  limit: 3,
  used: 3,
  resetAt: null,
};

const AI_LIMIT: PlanLimitFailure = {
  code: "AI_QUOTA_EXCEEDED",
  plan: null,
  limit: null,
  used: null,
  resetAt: "2026-10-29T00:00:00.000Z",
};

function planRoute(plan: MyPlan) {
  return { method: "GET" as const, path: /^\/me\/plan$/, handle: () => ({ body: plan }) };
}

describe("UpgradeDialog", () => {
  it("explains the project limit with the numbers and offers the Pro waitlist", async () => {
    installFakeApi([planRoute(FREE_PLAN)]);
    renderWithPlanProviders(<UpgradeDialog failure={PROJECT_LIMIT} onClose={() => {}} />);

    expect(
      await screen.findByRole("dialog", { name: "Project limit reached" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/The Free plan includes 3 projects, and you have 3\./),
    ).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Email" })).toBeInTheDocument();
  });

  it("joins the waitlist with the email and the screen that asked", async () => {
    const { calls } = installFakeApi([
      planRoute(FREE_PLAN),
      {
        method: "POST",
        path: /^\/plans\/waitlist$/,
        handle: () => ({ body: { ok: true } }),
      },
    ]);
    renderWithPlanProviders(<UpgradeDialog failure={PROJECT_LIMIT} onClose={() => {}} />);
    const user = userEvent.setup();

    await user.type(await screen.findByRole("textbox", { name: "Email" }), "  ana@example.com ");
    await user.click(screen.getByRole("button", { name: "Join the Pro waitlist" }));

    expect(await screen.findByRole("status")).toHaveTextContent("You're on the list.");
    const post = calls.find((call) => call.method === "POST");
    expect(post?.body).toEqual({
      email: "ana@example.com",
      source: "upgrade-plan-limit-projects",
    });
  });

  it("refuses an invalid email without calling the API", async () => {
    const { calls } = installFakeApi([planRoute(FREE_PLAN)]);
    renderWithPlanProviders(<UpgradeDialog failure={PROJECT_LIMIT} onClose={() => {}} />);
    const user = userEvent.setup();

    await user.type(await screen.findByRole("textbox", { name: "Email" }), "not-an-email");
    await user.click(screen.getByRole("button", { name: "Join the Pro waitlist" }));

    expect(await screen.findByText("Enter a valid email address.")).toBeInTheDocument();
    expect(calls.some((call) => call.method === "POST")).toBe(false);
  });

  it("hides the waitlist once the user is on Pro", async () => {
    installFakeApi([planRoute(PRO_PLAN)]);
    renderWithPlanProviders(<UpgradeDialog failure={AI_LIMIT} onClose={() => {}} />);

    await waitFor(() =>
      expect(screen.queryByRole("textbox", { name: "Email" })).not.toBeInTheDocument(),
    );
  });

  it("uses the plan's daily AI limit when the refusal does not carry one, and the reset time", async () => {
    installFakeApi([planRoute(FREE_PLAN)]);
    renderWithPlanProviders(<UpgradeDialog failure={AI_LIMIT} onClose={() => {}} />);

    expect(
      await screen.findByRole("dialog", { name: "Today's AI requests are used up" }),
    ).toBeInTheDocument();
    // The count comes from the plan query, so the copy is complete once it loads.
    expect(
      await screen.findByText(/You used all 60 AI requests for today on the Free plan\./),
    ).toBeInTheDocument();
    expect(screen.getByText(/Your limit resets at .+ \(your time\)\./)).toBeInTheDocument();
  });

  it("says when the AI limit resets if the time is unknown", async () => {
    installFakeApi([planRoute(FREE_PLAN)]);
    renderWithPlanProviders(
      <UpgradeDialog failure={{ ...AI_LIMIT, resetAt: null }} onClose={() => {}} />,
    );

    expect(await screen.findByText(/resets at midnight UTC\./)).toBeInTheDocument();
  });

  it("calls onClose from the Close button", async () => {
    installFakeApi([planRoute(FREE_PLAN)]);
    const onClose = vi.fn<() => void>();
    renderWithPlanProviders(<UpgradeDialog failure={PROJECT_LIMIT} onClose={onClose} />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

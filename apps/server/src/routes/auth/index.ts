import type { Hono } from "hono";
import type { AppEnv } from "../../env";
import { changeUsername } from "./change-username";
import { requestEmailChange, confirmEmailChange } from "./change-email";
import { authCheck } from "./check";
import { checkEasySignIn, useEasySignIn } from "./easy-sign-in-check";
import { listEasySignIns, removeEasySignInEmail } from "./easy-sign-in";
import { deleteAccount } from "./delete-account";
import { authLogout } from "./logout";
import { changePassword } from "./password";
import { prelogin } from "./prelogin";
import { confirmRecoveryCode } from "./recovery-confirm";
import { requestRecoveryCode } from "./recovery";
import { authSession } from "./session";
import { listSessions, revokeSession } from "./sessions";
import { signIn } from "./sign-in";
import { signUp } from "./sign-up";
import { signUpConfirm } from "./sign-up-confirm";
import { signUpResendCode } from "./sign-up-resend-code";
import { signUpVerificationStatus } from "./sign-up-verification-status";

/** Registers every /api/auth/* route. Handlers live in this folder, one module per route. */
export function registerAuthRoutes(app: Hono<AppEnv>): void {
  app.post("/api/auth/prelogin", prelogin);

  app.post("/api/auth/sign-up", signUp);
  app.post("/api/auth/sign-up/confirm", signUpConfirm);
  app.post("/api/auth/sign-up/resend-code", signUpResendCode);
  app.get("/api/auth/sign-up/verification-status", signUpVerificationStatus);

  app.post("/api/auth/sign-in", signIn);
  app.get("/api/auth/check", authCheck);
  app.get("/api/auth/session", authSession);
  app.post("/api/auth/logout", authLogout);

  app.get("/api/auth/sessions", listSessions);
  app.post("/api/auth/sessions/revoke", revokeSession);

  app.get("/api/auth/check/easysignin", checkEasySignIn);
  app.post("/api/auth/check/easysignin/use", useEasySignIn);
  app.get("/api/auth/easysignin", listEasySignIns);
  app.post("/api/auth/easysignin/delete", removeEasySignInEmail);

  app.post("/api/auth/change-password", changePassword);
  app.post("/api/auth/change-username", changeUsername);
  app.post("/api/auth/change-email", requestEmailChange);
  app.patch("/api/auth/change-email", confirmEmailChange);
  app.post("/api/auth/delete-account", deleteAccount);

  app.post("/api/auth/recovery/email", requestRecoveryCode);
  app.post("/api/auth/recovery/email/confirm", confirmRecoveryCode);
  // Aliases kept for the frontends: forgot-password and reset-password.
  app.post("/api/auth/forgot-password", requestRecoveryCode);
  app.post("/api/auth/reset-password", confirmRecoveryCode);
}

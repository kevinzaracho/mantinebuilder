const SERVICE_NAME = "Mantine Builder";
const SERVICE_LABEL = `${SERVICE_NAME} platform`;
const SUPPORT_TEAM = `${SERVICE_NAME} maintainers`;
const SUPPORT_CHANNEL = "the project repository or your usual support channel";
const SESSION_COOKIE_NAME = "session";
const SESSION_COOKIE_LABEL = "`" + SESSION_COOKIE_NAME + "`";

const generatedAt = new Date();
const lastUpdated = generatedAt.toISOString().split("T")[0];
const privacy = `# Privacy Policy
_Last updated: ${lastUpdated}_

## 1. Overview
This Privacy Policy explains how ${SERVICE_NAME} ("we", "us", or "our") collects, uses, and protects personal information when you access the ${SERVICE_LABEL} (the "Service").

## 2. Information We Collect
- **Account Information:** When you register, we collect your email address and password in order to create and maintain your account.
- **Verification and Recovery Codes:** We generate short-lived codes to verify new accounts and to help you recover access. These codes are stored with expiration timestamps.
- **Session Data:** We create a session token tied to your user ID to keep you signed in. A ${SESSION_COOKIE_LABEL} HTTP-only cookie is issued to your browser for this purpose.
- **Automated Logs:** Our infrastructure may automatically log requests, timestamps, IP addresses, and error details to monitor the stability and security of the Service.

## 3. How We Use Information
We use the collected information to:
- Authenticate you and maintain your sessions.
- Deliver verification and recovery emails.
- Secure the Service, prevent fraud, and debug issues.
- Comply with legal obligations where applicable.

## 4. Third-Party Service Providers
We rely on external providers to operate the Service, including:
- **Email Delivery:** SMTP services are used to send transactional emails such as verification or recovery codes.
- **Data Storage:** A managed Cloudflare D1 database persists account, session, and code information.
These providers act on our behalf and are contractually or technically required to safeguard the data they process.

## 5. Data Retention
Account, session, and recovery data are retained for as long as necessary to provide the Service or until you request removal, subject to legal retention requirements. Verification and recovery codes automatically expire and are purged as part of regular maintenance.

## 6. Security
We apply administrative, technical, and organizational safeguards to protect your information, including restricted database access and the use of one-time verification codes. Despite these efforts, no method of transmission or storage is completely secure, and we cannot guarantee absolute security.

## 7. Your Choices and Rights
You may request access to, correction of, or deletion of your account information by contacting the ${SUPPORT_TEAM}. Deleting your account data may limit or prevent your ability to use the Service.

## 8. Cookies
We use an HTTP-only ${SESSION_COOKIE_LABEL} cookie to keep you signed in. The cookie expires when your session reaches its configured lifetime or when you sign out. Blocking this cookie will prevent you from authenticating with the Service.

## 9. Updates to This Policy
We may revise this Privacy Policy from time to time. If changes materially affect your rights, we will communicate updates through the Service. Continued use after an update becomes effective signifies your acceptance of the revised policy.

## 10. Contact
For privacy-related questions or requests, contact the ${SUPPORT_TEAM} through ${SUPPORT_CHANNEL}.`;

/** Served by GET /api/legal/privacy as text/markdown. */
export const privacyMarkdown: string = privacy;

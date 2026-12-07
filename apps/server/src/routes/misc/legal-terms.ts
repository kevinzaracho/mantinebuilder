const SERVICE_NAME = "Mantine Builder";
const SERVICE_LABEL = `${SERVICE_NAME} platform`;
const SUPPORT_TEAM = "Mantine Builder maintainers";
const SUPPORT_CHANNEL = "the project repository or your usual support channel";

const generatedAt = new Date();
const lastUpdated = generatedAt.toISOString().split("T")[0];
const terms = `# Terms and Conditions
_Last updated: ${lastUpdated}_

## 1. Agreement to Terms
By creating an account, requesting verification codes, or otherwise using the ${SERVICE_LABEL} (the "Service"), you agree to be bound by these Terms and any policies referenced herein. If you do not agree, do not access or use the Service.

## 2. Description of the Service
${SERVICE_NAME} provides a web application that enables authenticated users to manage sessions, verify their identity via email codes, and recover access through one-time recovery codes. The Service is powered by Cloudflare Workers and a Cloudflare D1 database.

## 3. Account Registration and Security
- You must provide accurate and complete information when creating an account.
- You are responsible for safeguarding the credentials and verification codes associated with your account.
- Notify us promptly if you suspect any unauthorized use of your account or session token.

## 4. Acceptable Use
You agree not to misuse the Service, including but not limited to attempting to access data you are not authorized to view, probing the infrastructure, or interfering with other users. Reverse engineering, automated scraping, or reselling access to the Service without permission is prohibited.

## 5. Third-Party Services
The Service relies on third-party providers for email delivery and database hosting. Those providers may have their own terms, and your use of the Service constitutes acceptance of their applicable conditions to the extent required for ${SERVICE_NAME} to operate.

## 6. Intellectual Property
All software, documentation, and content made available through the Service remain the property of ${SERVICE_NAME} and its contributors. These Terms grant you a limited, non-transferable license to access and use the Service for its intended purpose.

## 7. Termination
We may suspend or terminate access to the Service at any time, with or without notice, if we believe you have violated these Terms or if necessary to protect the Service or other users. You may stop using the Service at any time by deleting your account data.

## 8. Disclaimers
THE SERVICE IS PROVIDED "AS IS" WITHOUT WARRANTIES OF ANY KIND, WHETHER EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND NON-INFRINGEMENT. We do not guarantee uninterrupted or error-free operation.

## 9. Limitation of Liability
To the fullest extent permitted by law, ${SERVICE_NAME} and its contributors will not be liable for any indirect, incidental, special, consequential, or punitive damages, or any loss of profits or revenues, whether incurred directly or indirectly, arising from your use of the Service.

## 10. Changes to These Terms
We may update these Terms from time to time. Material changes will be communicated through the Service. Continued use of the Service after changes become effective constitutes acceptance of the revised Terms.

## 11. Contact
Questions regarding these Terms can be directed to the ${SUPPORT_TEAM} through ${SUPPORT_CHANNEL}.`;

/** Served by GET /api/legal/terms as text/markdown. */
export const termsMarkdown: string = terms;

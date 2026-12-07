---
sidebar_position: 2
sidebar_label: "Limits and errors"
---

# AI requests, limits and errors

## Daily requests

Each account has a daily limit of AI requests:

| Plan | Requests per UTC day |
|------|----------------------|
| Free | 60 |
| Pro | 1,000 |

- Every request to Claude counts. One prompt can make several requests, because Claude can run several steps before it finishes. A run with many steps uses more of the limit.
- A request that failed before it reached Claude does not count.
- The count resets at midnight UTC.
- The AI panel shows your usage as "used / limit today".

The operator of a self-hosted copy can change these numbers. See [Configuration](/self-hosting/configuration).

## Burst limit

Each account can send up to 30 AI requests per minute. If you go over, wait a minute and try again.

## Error messages

| Message | What it means | What to do |
|---------|---------------|------------|
| You have used today's AI requests. | The daily limit is reached. | Wait for the reset, or see [Plans and limits](/plans/limits). |
| Too many AI requests at once. | The burst limit is reached. | Wait a minute and try again. |
| AI is not set up on this server yet. | The server has no Anthropic API key. | Ask the operator to configure it. |
| Claude could not work with that request. | The request was rejected. | Send a shorter or simpler request. |
| AI is unavailable right now. | The Claude service did not answer. | Try again in a moment. |
| Your session ended. | You are signed out. | Sign in again. |
| You need edit access to this project to use AI. | You are a viewer. | Ask an owner of the project for editor access. |
| You seem to be offline. | The connection dropped. | Changes made so far are kept. |
| Claude declined this request. | The model refused the request. | Describe the request differently. |
| The answer was too long and was cut off. | The answer hit its length limit, so the step was not applied. | Ask for a smaller change. |
| Claude stopped after many steps. | The run reached its step limit. | Changes made so far are kept. Ask for the rest in a new message. |

When the daily limit is reached, Mantine Builder shows the upgrade dialog with the time the limit resets.

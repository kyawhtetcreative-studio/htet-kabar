# Security Policy

## Project status

HTET KABAR is currently in pre-release development. There is no stable, supported production release yet. Security fixes are developed against the repository's default branch; deployments and older commits may not contain those fixes.

## Reporting a vulnerability

Please do not disclose suspected vulnerabilities in public issues, pull requests, screenshots, or social media.

Use GitHub's **Private vulnerability reporting** for this repository when it is enabled (repository **Security** → **Report a vulnerability**). If private reporting is unavailable, contact the repository maintainer privately through the contact method published on the repository owner's GitHub profile and ask for a secure channel before sending technical details.

Please include, where safe:

- A concise description and the affected URL, endpoint, or component.
- Reproduction steps and the impact you believe is possible.
- Relevant request/response excerpts with all cookies, tokens, passwords, personal data, and payment information removed.
- Any suggested mitigation.

Do not access, alter, download, or disclose customer records or payment data while testing. Test only against systems and accounts you own or have explicit permission to assess. Do not perform denial-of-service, destructive, or social-engineering tests.

## Response and disclosure

The maintainer will acknowledge reports as soon as reasonably practical and coordinate validation, remediation, and disclosure with the reporter. No fixed response or remediation SLA is currently offered. Please allow time for a fix before public disclosure and coordinate the disclosure date with the maintainer.

## Production safety

Payment approval and rejection must remain a human-admin decision. Never treat a submitted transaction reference or receipt as proof of settled funds. Production database changes require a verified backup and a tested recovery path. Never send secrets or customer data in public issue trackers.

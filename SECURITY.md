# Security Policy

## Reporting a vulnerability

Do not disclose credentials, personal data, exploit payloads, or sensitive vulnerability details in public issues. Use GitHub's private security advisory feature for this repository, or contact the repository maintainers through an approved private channel.

## Supported versions

Only the latest version is assumed to receive security fixes in this boilerplate. Update this policy when release support is defined.

## Security expectations

- Keep API keys and provider credentials in the local CLI authentication stores or an approved secret manager.
- Never commit `.env`, private keys, tokens, certificates, or production data.
- Keep provider CLI permissions scoped; do not use broad permission bypasses for convenience.
- Review model/provider selection and permissions before enabling unattended execution.

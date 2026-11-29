# Security Policy

## Supported Versions

Security updates are applied to the active `main` branch of the **Slonest** monorepo:

| Component        | Path                 | Supported    |
| ---------------- | -------------------- | ------------ |
| Frontend PWA     | `apps/frontend`      | Yes (`main`) |
| Backend Service  | `apps/backend`       | Yes (`main`) |
| AI Story Service | `apps/ai`            | Yes (`main`) |
| Shared Contracts | `packages/contracts` | Yes (`main`) |

## Reporting a Vulnerability

Please **do not** report security vulnerabilities through public GitHub issues, discussions, or pull requests.

Instead, report vulnerabilities privately through one of the following channels:

1. **GitHub Security Advisories (Preferred):**  
   Open a private draft advisory at [github.com/azbytex/slonest_frontend/security/advisories/new](https://github.com/azbytex/slonest_frontend/security/advisories/new).
2. **Direct Maintainer Contact:**  
   Email **nsgilang62@gmail.com** or **azkamv4@gmail.com** with `[Slonest Security]` in the subject line.

### What to Include

To help us reproduce and resolve the issue quickly, please include:

- Affected workspace, route, or Socket.IO event
- Clear step-by-step reproduction instructions or proof of concept
- Potential impact (for example: unauthorized family room access, memory leak across families, push subscription abuse, or secret exposure)
- Any suggested mitigation or patch, if available

### Response Timeline

- **Acknowledgment:** Within 48 hours of receiving your report
- **Assessment & Fix:** We will investigate, confirm severity, and work on a fix before any public disclosure
- **Credit:** With your permission, we will credit your responsible disclosure once the fix is released

## Security Practices for Contributors

- Never commit `.env` files, database URLs, `VAPID_PRIVATE_KEY`, API tokens, or session credentials. Use `.env.example` for documented placeholders only.
- Keep family pairing keys, `X-Slonest-Family` scoping, and internal notification link validation intact when modifying room, memory book, or Web Push endpoints.
- Serve production deployments over HTTPS so Web Push, camera access, and Socket.IO connections remain encrypted in transit.

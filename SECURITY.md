# Security policy

## Reporting a vulnerability

Report vulnerabilities privately through [GitHub's private vulnerability reporting](https://github.com/goran1010/cv-guider/security/advisories/new), not in a public issue or pull request.

Include what an attacker could do, the steps to reproduce it, and the commit or version affected. Use made-up data and your own test keys in the report.

Reports are answered in the private advisory. A fix is released before the details are made public, and the advisory credits you unless you'd rather not be named.

## Supported versions

Security fixes go into the latest version on `main`, and the hosted site once it launches.

## What matters most

CVGuider is built to keep user data in the browser and to send AI requests straight from the browser to the provider the user chose, with the user's own API key. Reports in these areas are especially welcome:

- An API key reaching anything other than the chosen provider, or ending up in logs, URLs or the built bundle
- Script injection through content the app treats as untrusted: fetched articles, uploaded files and AI output
- Profile data, above all contact details, reaching an AI provider or the server when it shouldn't
- The server fetching addresses it shouldn't, such as internal networks or redirects to them, once link fetching exists
- Ways around the limits of the shared demo, once it exists

# Security policy

## Reporting a vulnerability

Please report security problems privately, not in a public issue, pull request or discussion.

Use GitHub's private reporting: open the repository's **Security** tab and choose **Report a vulnerability**. Include
what you found, the version or commit, how to reproduce it, and what an attacker could do with it.

We aim to acknowledge a report within five business days and to keep you told of progress. We fix confirmed
problems in a new release, publish a GitHub security advisory (with a CVE where one applies), and credit you
unless you ask us not to. Please give us a reasonable time to release a fix before you disclose publicly.

## Supported versions

Clearance UI is before 1.0. Only the **latest release** receives security fixes; a fix ships in the next release
and older releases are not patched.

## Scope

The `@jfillman/clearance-ui` package and the standalone shell in `app/`, including the bundle that `clearance web`
embeds. A problem in the Clearance server belongs to [jfillman/clearance](https://github.com/jfillman/clearance)'s
policy; if you are not sure which, report it in either and we will move it.

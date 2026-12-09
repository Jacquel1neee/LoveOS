# Platform feature availability

Future availability decisions must account for platform (web, iOS, Android), region, age eligibility, consent, compliance, and development/production environment. Unknown or unverified sensitive conditions must deny access. Remote configuration must not be used to circumvent platform review.

UI flags control presentation only: trusted backend services must separately enforce authentication, couple membership, age, consent, regional restrictions, and other security-sensitive rules. A hidden button is not a security control.

The client has a pure availability evaluator with fail-closed checks for explicitly required age, consent, compliance, and region values. No existing feature is enabled by it. The current app has no native platforms, remote flag service, adult feature, billing, or backend-enforced platform policy. These are future capabilities and must not be presented as implemented.

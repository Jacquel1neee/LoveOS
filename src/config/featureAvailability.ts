import type { Platform } from '../platform/capabilities'

export interface AvailabilityContext {
  platform: Platform
  environment: 'development' | 'production'
  region: string | null
  ageEligible: boolean | null
  consentGranted: boolean | null
  complianceApproved: boolean | null
}

export interface FeatureRequirements {
  enabled: boolean
  platforms: readonly Platform[]
  environments: readonly AvailabilityContext['environment'][]
  regions?: readonly string[]
  requiresAgeEligibility?: boolean
  requiresConsent?: boolean
  requiresCompliance?: boolean
}

// Presentation only; server-side authorization is required for protected operations.
export function isFeatureAvailable(
  requirements: FeatureRequirements,
  context: AvailabilityContext,
): boolean {
  return (
    requirements.enabled &&
    requirements.platforms.includes(context.platform) &&
    requirements.environments.includes(context.environment) &&
    (requirements.regions === undefined ||
      (context.region !== null &&
        requirements.regions.includes(context.region))) &&
    (!requirements.requiresAgeEligibility || context.ageEligible === true) &&
    (!requirements.requiresConsent || context.consentGranted === true) &&
    (!requirements.requiresCompliance || context.complianceApproved === true)
  )
}

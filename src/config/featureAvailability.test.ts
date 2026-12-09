import { describe, expect, it } from 'vitest'
import {
  isFeatureAvailable,
  type AvailabilityContext,
  type FeatureRequirements,
} from './featureAvailability'

const rule: FeatureRequirements = {
  enabled: true,
  platforms: ['web'],
  environments: ['development'],
  regions: ['MY'],
  requiresAgeEligibility: true,
  requiresConsent: true,
  requiresCompliance: true,
}
const allowed: AvailabilityContext = {
  platform: 'web',
  environment: 'development',
  region: 'MY',
  ageEligible: true,
  consentGranted: true,
  complianceApproved: true,
}

describe('feature availability', () => {
  it('only enables an explicitly allowed context', () => {
    expect(isFeatureAvailable(rule, allowed)).toBe(true)
    expect(isFeatureAvailable({ ...rule, enabled: false }, allowed)).toBe(false)
    expect(isFeatureAvailable(rule, { ...allowed, platform: 'ios' })).toBe(
      false,
    )
    expect(
      isFeatureAvailable(rule, { ...allowed, environment: 'production' }),
    ).toBe(false)
    expect(isFeatureAvailable(rule, { ...allowed, region: 'SG' })).toBe(false)
  })

  it('fails closed when sensitive conditions are missing or denied', () => {
    for (const context of [
      { ...allowed, region: null },
      { ...allowed, ageEligible: null },
      { ...allowed, ageEligible: false },
      { ...allowed, consentGranted: null },
      { ...allowed, consentGranted: false },
      { ...allowed, complianceApproved: null },
      { ...allowed, complianceApproved: false },
    ]) {
      expect(isFeatureAvailable(rule, context)).toBe(false)
    }
  })
})

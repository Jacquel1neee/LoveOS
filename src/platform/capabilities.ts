export type Platform = 'web' | 'ios' | 'android'

export type PlatformCapability =
  | 'notifications'
  | 'secureStorage'
  | 'biometrics'
  | 'camera'
  | 'photoLibrary'
  | 'haptics'
  | 'permissions'
  | 'deepLinks'
  | 'oauthCallbacks'
  | 'fileUploads'
  | 'lifecycle'
  | 'nativeNavigation'
  | 'installation'
  | 'widgets'
  | 'inAppPurchases'

export interface PlatformCapabilities {
  readonly platform: Platform
  supports(capability: PlatformCapability): boolean
}

// Native adapters must be explicitly installed; user-agent strings are not a trust boundary.
export const webCapabilities: PlatformCapabilities = {
  platform: 'web',
  supports: () => false,
}

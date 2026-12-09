# Cross-platform architecture

The current application is a web PWA. Capacitor is the preferred future iOS/Android bridge, but neither a native project nor a Capacitor dependency exists yet. All clients must use one backend and independent accounts, allowing partners on different platforms to interact.

Keep domain operations independent of browser APIs. Platform boundaries should explicitly model platform detection, notification delivery, secure storage, biometrics, camera, photo library, haptics, device permissions, deep links, OAuth callbacks, file uploads, lifecycle, native navigation, installation, widgets, and future in-app purchases. Unsupported operations must report unavailability rather than pretend success. Native secure session storage and redirect validation need dedicated implementation and tests.

`src/platform/capabilities.ts` defines the capability names and a conservative web adapter that reports these native-oriented capabilities unavailable. It does not implement any operation, perform user-agent detection, or assert security eligibility. Future adapters should implement only verified operations and report explicit failures.

Future native work: Face ID, push, haptics, home and lock-screen widgets, Live Activities, Siri Shortcuts, camera/photo picker, app shortcuts, Universal Links, sharing, and Apple Watch. No native functionality is currently implemented.

Future entitlements may represent free, premium, and shared couple subscriptions, with server-validated Apple/Google billing and platform-specific compliance. No billing or paid service is implemented or authorized. Virtual Love Coins are not real money.

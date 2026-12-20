# App Store version rejection — 2026-12-19

- Expo Launch logs showed Apple rejecting `1.0.0` because that version was already approved (90186/90062).
- User selected `1.0.1`; updated `expo.version`. Left build-number fields unchanged because Expo Launch manages them.
- Found a bundle ID mismatch, then aligned iOS to `com.stompflow.synth` at the user's direction; Android remains `org.stompflow.synth`.
- User supplied the app signing identifier confirming the `com.stompflow.synth` iOS identity.
- iOS builds with the old `org` ID will not update as the same app. The version and identifier changes must be republished before retrying Expo Launch.
- Verification: Expo resolved config confirms both platform IDs and version `1.0.1`; typecheck and `git diff --check` passed. No new build or submission was started.

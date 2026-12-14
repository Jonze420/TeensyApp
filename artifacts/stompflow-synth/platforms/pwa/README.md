# PWA and Web Development

- The web target exports the shared Expo app with React Native Web.
- The static bundle is written to
  `builds/stompflow-synth/pwa/`.
- The root static publish hook runs
  `pnpm --filter @workspace/stompflow-synth run export:web` before packaging
  and serves this directory.
- The export receives a `build-info.json` file with the same version and
  revision as the iOS and Android exports.
- This is currently a static web export, not a verified installable/offline
  PWA. Do not advertise offline installation until a web manifest, service
  worker, and update behavior are implemented and tested.
- Check responsive behavior on phone, tablet, and desktop browser sizes.

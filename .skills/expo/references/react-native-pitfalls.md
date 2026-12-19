# React Native Pitfalls

Read this reference before writing or changing screens, components, IDs, headers, safe-area padding, error boundaries, or RevenueCat code in an Expo app. Keyboard, chat, and streaming patterns are in `keyboard-and-chat.md`.

Avoid these common mistakes:

- Native packages: install them with `expo install`, not hand-picked versions. If a native dependency crashes the app, use `app-standard.md` for dependency assessment and applicable repair routing.

- UUID Generation:
   - Do not use the 'uuid' package — it requires crypto.getRandomValues() which crashes on iOS/Android
   - Use instead: `Date.now().toString() + Math.random().toString(36).substr(2, 9)`
   - Or use expo-crypto: `import * as Crypto from 'expo-crypto'; Crypto.randomUUID()` — install it with `expo install` so its version matches the app's Expo SDK

- Import Verification:
   - Check existing template files for correct import paths before using them
   - useBottomTabBarHeight is from '@react-navigation/bottom-tabs', not 'expo-router'
   - When unsure, read the actual files to verify exports exist

- Scrolling Containers — assess whether scrolling is needed:
   - Not everything needs to be scrollable. Fixed layouts (timers, dashboards, single-screen UIs) should use View, not ScrollView
   - FlatList: Add scrollEnabled={data.length > 0} to prevent empty bounce
   - Avoid contentInsetAdjustmentBehavior="automatic" with transparent/large-title headers — it causes over-scrolling
   - ScrollView is for content that exceeds screen height. If content fits, use View

- useEffect Anti-Patterns:
   - Do not sync props to state with useEffect (causes infinite loops)
   - BAD: `useEffect(() => setState(prop), [prop])` then `useEffect(() => onChange(state), [state])`
   - GOOD: Derive values directly from props: `const hours = Math.floor(value / 3600)`
   - Only call onChange on explicit user actions (onPress, onChangeText), not in useEffect

- Mobile Typography:
   - Maximum font size for display/hero text (clocks, timers, large numbers): 48-64pt (not 96pt)
   - Body text: 14-16pt, Headers: 20-28pt
   - Always test that text fits on a 375pt wide screen (iPhone SE)

- Empty State Design: Use simple text-based empty states (icon + descriptive text), not placeholder images.

- Expo Router Header Configuration:
   - Do not set headerShown dynamically inside screen components — it causes remounts on every re-render
   - Configure all header options in _layout.tsx where screens are registered
   - Individual screens should only set dynamic content (headerLeft/headerRight buttons), not headerShown

- Safe Area / Top Padding:
   - Do not use hardcoded top padding (24px, 40px, etc.) — it will be wrong on different devices. Use `useSafeAreaInsets()` from react-native-safe-area-context and apply `insets.top` to `paddingTop`. This handles iPhone notch, Dynamic Island, and Android status bars automatically.
   - Absolutely positioned headers: when a header is positioned absolutely over scrollable content:
     - Header uses: `top: insets.top` (positions header below notch/Dynamic Island)
     - Content below needs: `paddingTop: insets.top + headerContentHeight` (e.g. `insets.top + 70` where 70 = header's internal height). Do NOT use a fixed value like `paddingTop: 100` — it fails on devices with different insets (47px on older iPhones, 59px+ on Dynamic Island).

- RevenueCat compatibility:
    - RevenueCat works in Expo Go and does not require a native build. In Expo Go, the SDK automatically runs in Preview API Mode, replacing native calls with JavaScript mocks so your app loads without errors.
    - RevenueCat works on the web out of the box without any additional configuration.

- Custom ErrorBoundary component:
    - Use `reloadAppAsync` from `expo` with the ErrorBoundary component to restart the app when it crashes: `import { reloadAppAsync } from 'expo'`. Do not use `reloadAsync` from `expo-updates` for this purpose.
    - The ErrorBoundary is a minimal class component (required by React's error boundary API) with a functional ErrorFallback component for the UI. The consuming component should remain functional.
    - Do not add local state to the ErrorFallback component — it only renders if the app crashes. Use as-is unless the user requests otherwise. (Dev-mode-only state guarded by `__DEV__` is acceptable for debugging.)
    - The ErrorFallback uses `useColors()` and `useSafeAreaInsets` for theming and positioning. The ErrorBoundary wrapper uses React's class component error boundary API (`getDerivedStateFromError`, `componentDidCatch`).

- Over use of text:
    - Mobile apps should be designed for touch input, not text input.
    - Most buttons should not have text. They should have icons.
    - If you have to use text, use it sparingly and only for very important information.
    - Applications do not need a title like "Chatbot" or "AI Assistant". They should look like market leading apps.

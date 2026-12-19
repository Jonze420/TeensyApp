/**
 * Semantic design tokens for the mobile app.
 *
 * These tokens mirror the naming conventions used in web artifacts (index.css)
 * so that multi-artifact projects share a cohesive visual identity.
 *
 * Replace the placeholder values below with values that match the project's
 * brand. If a sibling web artifact exists, read its index.css and convert the
 * HSL values to hex so both artifacts use the same palette.
 *
 * To add dark mode, add a `dark` key with the same token names.
 * The useColors() hook will automatically pick it up.
 */

const colors = {
  light: {
    // Legacy aliases (kept for backward compatibility)
    text: '#eef4f0',
    tint: '#9df3d1',

    // Core surfaces
    background: '#0d1013',
    foreground: '#eef4f0',

    // Cards / elevated surfaces
    card: '#151a1f',
    cardForeground: '#eef4f0',

    // Primary action color (buttons, links, active states)
    primary: '#9df3d1',
    primaryForeground: '#102017',

    // Secondary / less-emphasis interactive surfaces
    secondary: '#78cba9',
    secondaryForeground: '#0c2118',

    // Muted / subdued elements (dividers, timestamps, placeholders)
    muted: '#1c2329',
    mutedForeground: '#95a49e',

    // Accent highlights (badges, selected items, focus rings)
    accent: '#24372f',
    accentForeground: '#eef4f0',

    // Destructive actions (delete, error states)
    destructive: '#ff8378',
    destructiveForeground: '#26100e',

    // Borders and input outlines
    border: '#2a343b',
    input: '#2a343b',
  },
  dark: {
    text: '#eef4f0',
    tint: '#9df3d1',
    background: '#0d1013',
    foreground: '#eef4f0',
    card: '#151a1f',
    cardForeground: '#eef4f0',
    primary: '#9df3d1',
    primaryForeground: '#102017',
    secondary: '#78cba9',
    secondaryForeground: '#0c2118',
    muted: '#1c2329',
    mutedForeground: '#95a49e',
    accent: '#24372f',
    accentForeground: '#eef4f0',
    destructive: '#ff8378',
    destructiveForeground: '#26100e',
    border: '#2a343b',
    input: '#2a343b',
  },

  // Border radius (in px). Sync from the sibling web artifact's --radius
  // CSS variable. This value applies to cards, buttons, inputs, and modals.
  radius: 10,
};

export default colors;

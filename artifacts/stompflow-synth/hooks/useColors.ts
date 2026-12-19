import colors from '@/constants/colors';
import { useStudioAppearance } from '@/contexts/StudioAppearanceContext';

/**
 * Returns the design tokens for the user's saved studio theme.
 *
 * The returned object contains all color tokens for the active palette
 * plus scheme-independent values like `radius`.
 *
 * Theme is an app preference rather than an OS appearance setting so the
 * control behaves consistently across every workspace and platform.
 */
export function useColors() {
  const { theme } = useStudioAppearance();
  const palette = colors.themes[theme];
  return { ...palette, radius: colors.radius };
}

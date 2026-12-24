// Your option's words (theme.json) and your own name and tagline (mine.json).
import themeFile from "../../../theme/theme.json" with { type: "json" };
import mineFile from "../../../theme/mine.json" with { type: "json" };

const mine = mineFile || {};
export const theme = {
  ...themeFile,
  name: (mine.product_name && mine.product_name.trim()) || themeFile.name,
  tagline: (mine.tagline && mine.tagline.trim()) || themeFile.tagline,
};

export function useTheme() {
  return theme;
}

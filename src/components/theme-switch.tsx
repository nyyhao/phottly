import { themes, type Theme } from '@/lib/theme';
import { Sun, Moon } from './icons';
import { BarbedHeart } from './mosh/brand';
import { useTheme } from './theme';

const choices = {
  light: { name: 'Light', icon: Sun, title: 'Light' },
  dark: { name: 'Dark', icon: Moon, title: 'Dark' },
  mosh: { name: 'Mosh', icon: BarbedHeart, title: 'Mosh · Original pink and black' },
} satisfies Record<Theme, unknown>;

export function ThemeSwitch({ onSelect }: { onSelect?: () => void }) {
  const { theme, choose } = useTheme();
  return (
    <div role="group" aria-label="Theme" className="theme-switch">
      {themes.map((value) => {
        const { name, icon: Icon, title } = choices[value];
        return (
          <button
            type="button"
            key={value}
            title={title}
            aria-label={`Use ${value === 'mosh' ? name : value} theme`}
            aria-pressed={theme === value}
            data-choice={value}
            onClick={() => {
              choose(value);
              onSelect?.();
            }}
          >
            <Icon size={16} />
            <span>{name}</span>
          </button>
        );
      })}
    </div>
  );
}

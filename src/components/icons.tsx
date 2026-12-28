import * as Line from 'lucide-react';
import * as Mosh from '@phosphor-icons/react';
import { useTheme } from './theme';

type IconProps = { size: number; strokeWidth?: number; filled?: boolean };

function pair(Regular: Line.LucideIcon, Bold: Mosh.Icon) {
  return function Icon({ size, strokeWidth, filled }: IconProps) {
    const { theme } = useTheme();
    if (theme === 'mosh') return <Bold size={size} weight={filled ? 'fill' : 'bold'} aria-hidden="true" />;
    return <Regular size={size} strokeWidth={strokeWidth} aria-hidden="true" />;
  };
}

export type StudioIcon = ReturnType<typeof pair>;

export const Aperture = pair(Line.Aperture, Mosh.ApertureIcon);
export const ArrowLeft = pair(Line.ArrowLeft, Mosh.ArrowLeftIcon);
export const ArrowUpRight = pair(Line.ArrowUpRight, Mosh.ArrowUpRightIcon);
export const Blend = pair(Line.Blend, Mosh.IntersectIcon);
export const Cable = pair(Line.Cable, Mosh.PlugIcon);
export const Coins = pair(Line.Coins, Mosh.CoinsIcon);
export const CreditCard = pair(Line.CreditCard, Mosh.CreditCardIcon);
export const Chart = pair(Line.ChartNoAxesCombined, Mosh.ChartBarIcon);
export const Mail = pair(Line.Mail, Mosh.EnvelopeSimpleIcon);
export const LogOut = pair(Line.LogOut, Mosh.SignOutIcon);
export const Users = pair(Line.Users, Mosh.UsersIcon);
export const Activity = pair(Line.Activity, Mosh.PulseIcon);
export const Clock = pair(Line.Clock3, Mosh.ClockCounterClockwiseIcon);
export const Refresh = pair(Line.RefreshCw, Mosh.ArrowsClockwiseIcon);
export const Check = pair(Line.Check, Mosh.CheckIcon);
export const ChevronDown = pair(Line.ChevronDown, Mosh.CaretDownIcon);
export const ChevronRight = pair(Line.ChevronRight, Mosh.CaretRightIcon);
export const CircleCheck = pair(Line.CircleCheck, Mosh.CheckCircleIcon);
export const CircleHelp = pair(Line.CircleHelp, Mosh.QuestionIcon);
export const Clapperboard = pair(Line.Clapperboard, Mosh.FilmSlateIcon);
export const Copy = pair(Line.Copy, Mosh.CopyIcon);
export const Crop = pair(Line.Crop, Mosh.CropIcon);
export const Download = pair(Line.Download, Mosh.DownloadSimpleIcon);
export const Expand = pair(Line.Expand, Mosh.CornersOutIcon);
export const Eye = pair(Line.Eye, Mosh.EyeIcon);
export const EyeOff = pair(Line.EyeOff, Mosh.EyeSlashIcon);
export const Heart = pair(Line.Heart, Mosh.HeartIcon);
export const ImagePlus = pair(Line.ImagePlus, Mosh.ImageSquareIcon);
export const Images = pair(Line.Images, Mosh.ImagesIcon);
export const Info = pair(Line.Info, Mosh.InfoIcon);
export const KeyRound = pair(Line.KeyRound, Mosh.KeyIcon);
export const LayoutGrid = pair(Line.LayoutGrid, Mosh.SquaresFourIcon);
export const LockKeyhole = pair(Line.LockKeyhole, Mosh.LockIcon);
export const Maximize = pair(Line.Maximize, Mosh.ArrowsOutSimpleIcon);
export const Maximize2 = pair(Line.Maximize2, Mosh.CornersOutIcon);
export const Minus = pair(Line.Minus, Mosh.MinusIcon);
export const Moon = pair(Line.Moon, Mosh.MoonIcon);
export const MoreHorizontal = pair(Line.MoreHorizontal, Mosh.DotsThreeIcon);
export const PanelsTopLeft = pair(Line.PanelsTopLeft, Mosh.SidebarSimpleIcon);
export const PenLine = pair(Line.PenLine, Mosh.PencilLineIcon);
export const Plus = pair(Line.Plus, Mosh.PlusIcon);
export const RotateCcw = pair(Line.RotateCcw, Mosh.ArrowCounterClockwiseIcon);
export const ScanFace = pair(Line.ScanFace, Mosh.UserFocusIcon);
export const Search = pair(Line.Search, Mosh.MagnifyingGlassIcon);
export const Server = pair(Line.Server, Mosh.HardDrivesIcon);
export const ShieldCheck = pair(Line.ShieldCheck, Mosh.ShieldCheckIcon);
export const Sparkles = pair(Line.Sparkles, Mosh.LightningIcon);
export const Sun = pair(Line.Sun, Mosh.SunIcon);
export const Trash2 = pair(Line.Trash2, Mosh.TrashIcon);
export const TriangleAlert = pair(Line.TriangleAlert, Mosh.WarningIcon);
export const WandSparkles = pair(Line.WandSparkles, Mosh.MagicWandIcon);
export const X = pair(Line.X, Mosh.XIcon);

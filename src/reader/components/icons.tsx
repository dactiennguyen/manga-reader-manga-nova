import { memo, type ComponentType } from 'react';
import type { StyleProp, TextStyle, ViewStyle } from 'react-native';

import {
  AddPageIcon,
  AiIcon,
  AppWindowIcon,
  ArrowDownIcon,
  ArrowSquareOutIcon,
  ArrowUpIcon,
  ArrowUpLeftIcon,
  ArrowsLeftRightIcon,
  ArticleIcon,
  AwakeIcon,
  BackIcon,
  BatteryChargingIcon,
  BatteryFullIcon,
  BatteryMediumIcon,
  BatteryWarningIcon,
  BlockPersonIcon,
  BookOpenTextIcon,
  BookmarkSimpleIcon,
  BookmarksIcon,
  BroomIcon,
  BrowserIcon,
  BrushIcon,
  BubbleIcon,
  CalendarGlyphIcon,
  CameraSlashIcon,
  CardsIcon,
  CaretCircleDownIcon,
  CaretDownIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CaretUpDownIcon,
  CaretUpIcon,
  ChartPieIcon,
  CheckIcon,
  CheckSquareIcon,
  ChecklistIcon,
  ChecksIcon,
  CircleHalfIcon,
  CircleIcon,
  CloseIcon,
  CloudArrowDownIcon,
  CloudSlashIcon,
  CodeIcon,
  ColumnsIcon,
  CompassIcon,
  ConfettiIcon,
  ConnectionIcon,
  CookieIcon,
  CopyIcon,
  CornersInIcon,
  DataIcon,
  DeleteIcon,
  DetectiveIcon,
  DeviceIcon,
  DeviceRotateIcon,
  DeviceTabletIcon,
  DevicesIcon,
  DocumentIcon,
  DoneIcon,
  DownloadSimpleIcon,
  EditIcon,
  EventIcon,
  ExpandIcon,
  EyesIcon,
  FileArrowUpIcon,
  FileIcon,
  FileXIcon,
  FitIcon,
  FlashlightIcon,
  FolderIcon,
  FolderPlusIcon,
  FolderSimpleIcon,
  ForwardIcon,
  FunnelIcon,
  FunnelSimpleIcon,
  GaugeIcon,
  GearIcon,
  GlobeIcon,
  GridIcon,
  HandIcon,
  HandSwipeRightIcon,
  HandTapIcon,
  HiddenIcon,
  HistoryIcon,
  HomeIcon,
  HourglassIcon,
  IdeaIcon,
  ImageBrokenIcon,
  ImageIcon,
  ImagesIcon,
  InfoIcon,
  KindIcon,
  LayersIcon,
  LibraryIcon,
  LinkIcon,
  ListIcon,
  ListenIcon,
  LockGlyphIcon,
  LockKeyIcon,
  LockOpenIcon,
  LongImageIcon,
  MagazineIcon,
  MagnifyingGlassMinusIcon,
  MagnifyingGlassPlusIcon,
  MailIcon,
  MinusIcon,
  MinusSquareIcon,
  MonitorIcon,
  MoonIcon,
  MoreHorizontalIcon,
  MoreIcon,
  MoveToIcon,
  MusicNoteIcon,
  NextLineIcon,
  NoWifiIcon,
  NoteIcon,
  OrderIcon,
  PaletteIcon,
  PaperPlaneRightIcon,
  PauseCircleIcon,
  PauseIcon,
  PlayCircleIcon,
  PlayIcon,
  PlusIcon,
  PowerIcon,
  PreviousLineIcon,
  PrivacyIcon,
  PulseIcon,
  PuzzlePieceIcon,
  QrCodeIcon,
  ReadIcon,
  RectIcon,
  RefBoardIcon,
  RefreshIcon,
  ReminderIcon,
  RepeatIcon,
  ReplayIcon,
  RestoreIcon,
  RocketIcon,
  RotateIcon,
  SaveIcon,
  ScalesIcon,
  ScanIcon,
  SealWarningIcon,
  SearchIcon,
  SelectAllIcon,
  SelectionSlashIcon,
  SfxIcon,
  ShareIcon,
  ShieldIcon,
  ShieldSlashIcon,
  ShieldWarningIcon,
  ShounenIcon,
  SlidersIcon,
  SlideshowIcon,
  SortAscendingIcon,
  SortDescendingIcon,
  SortIcon,
  SpeakerHighIcon,
  SpeakerXIcon,
  SquareIcon,
  SquareSplitVerticalIcon,
  StarIcon,
  StatsIcon,
  StickerQuestionIcon,
  StopIcon,
  SunDimIcon,
  TagIcon,
  TagSimpleIcon,
  TemplatesIcon,
  TextAaIcon,
  TextAlignJustifyIcon,
  TextIndentIcon,
  TextTIcon,
  TimeIcon,
  TimerIcon,
  TranslateIcon,
  TrendUpIcon,
  TrophyIcon,
  UndoIcon,
  UploadSimpleIcon,
  UserIcon,
  WarningCircleIcon,
  WarningIcon,
  WorldIcon,
  XCircleIcon,
} from '../../ui/icons';

// The reader app keeps its Lucide-style icon names, drawn with Manganova's Phosphor set (src/ui/icons.ts),
// so both apps share one icon family. `fill` turns on the filled weight for icons that have a selected state.

export type IconProps = {
  size?: number | string;
  color?: string;
  fill?: string;
  strokeWidth?: number;
  stroke?: string;
  style?: StyleProp<ViewStyle | TextStyle>;
  accessibilityLabel?: string;
};

export type IconComponent = ComponentType<IconProps>;
export type LucideIcon = IconComponent;

type Glyph = ComponentType<{
  size?: number;
  color?: string;
  weight?: 'regular' | 'fill' | 'bold' | 'duotone';
  style?: StyleProp<ViewStyle>;
  accessible?: boolean;
  accessibilityLabel?: string;
}>;

function isFilled(fill: string | undefined): boolean {
  return !!fill && fill !== 'none' && fill !== 'transparent';
}

const FLIP_Y = { transform: [{ scaleY: -1 }] } as const;

function create(Glyph: Glyph, hasFilled = false, flipY = false): IconComponent {
  function PhosphorIcon({ size = 24, color = '#000', fill, strokeWidth, style, accessibilityLabel }: IconProps) {
    const weight = hasFilled && isFilled(fill) ? 'fill' : strokeWidth && strokeWidth >= 2.5 ? 'bold' : 'regular';
    return (
      <Glyph
        size={Number(size)}
        color={color}
        weight={weight}
        accessible={!!accessibilityLabel}
        accessibilityLabel={accessibilityLabel}
        style={[flipY && FLIP_Y, style as StyleProp<ViewStyle>]}
      />
    );
  }
  return memo(PhosphorIcon);
}

export const AArrowDown = create(TextAaIcon);
export const AArrowUp = create(TextAaIcon);
export const Activity = create(PulseIcon);
export const ALargeSmall = create(TextAaIcon);
export const AlignJustify = create(TextAlignJustifyIcon);
export const AppWindow = create(AppWindowIcon);
export const ArrowDown = create(ArrowDownIcon);
export const ArrowDownUp = create(SortIcon);
export const ArrowDownWideNarrow = create(SortDescendingIcon);
export const ArrowLeft = create(BackIcon);
export const ArrowLeftRight = create(ArrowsLeftRightIcon);
export const ArrowRight = create(ForwardIcon);
export const ArrowUp = create(ArrowUpIcon);
export const ArrowUpDown = create(SortIcon);
export const ArrowUpLeft = create(ArrowUpLeftIcon);
export const ArrowUpNarrowWide = create(SortAscendingIcon, false, true);
export const AutoStories = create(BookOpenTextIcon);
export const BadgeAlert = create(SealWarningIcon);
export const Ban = create(BlockPersonIcon);
export const BarChart3 = create(StatsIcon);
export const Battery = create(BatteryMediumIcon);
export const BatteryCharging = create(BatteryChargingIcon);
export const BatteryFull = create(BatteryFullIcon);
export const BatteryLow = create(BatteryWarningIcon);
export const Bell = create(ReminderIcon, true);
export const BookCheck = create(LibraryIcon);
export const Bookmark = create(BookmarkSimpleIcon, true);
export const BookmarkCheck = create(BookmarkSimpleIcon);
export const BookMarked = create(BookmarksIcon);
export const BookmarkMinus = create(BookmarkSimpleIcon);
export const BookmarkPlus = create(BookmarkSimpleIcon, true);
export const BookOpen = create(ReadIcon);
export const BookOpenText = create(BookOpenTextIcon);
export const Brush = create(BrushIcon);
export const Calendar = create(CalendarGlyphIcon);
export const CalendarDays = create(EventIcon);
export const CameraOff = create(CameraSlashIcon);
export const ChartColumn = create(StatsIcon);
export const ChartPie = create(ChartPieIcon);
export const Check = create(CheckIcon);
export const CheckCheck = create(ChecksIcon);
export const ChevronDown = create(CaretDownIcon);
export const ChevronLeft = create(CaretLeftIcon);
export const ChevronRight = create(CaretRightIcon);
export const ChevronUp = create(CaretUpIcon);
export const Circle = create(CircleIcon, true);
export const CircleAlert = create(WarningCircleIcon, true);
export const CircleCheck = create(DoneIcon, true);
export const CircleChevronDown = create(CaretCircleDownIcon);
export const CircleHelp = create(StickerQuestionIcon, true);
export const CirclePause = create(PauseCircleIcon, true);
export const CirclePlay = create(PlayCircleIcon, true);
export const CircleStop = create(StopIcon);
export const CircleX = create(XCircleIcon, true);
export const Clock = create(TimeIcon);
export const Clock3 = create(TimeIcon);
export const CloudDownload = create(CloudArrowDownIcon);
export const CloudOff = create(CloudSlashIcon);
export const CodeXml = create(CodeIcon);
export const Columns2 = create(ColumnsIcon);
export const Compass = create(CompassIcon);
export const Contrast = create(CircleHalfIcon);
export const Cookie = create(CookieIcon);
export const Copy = create(CopyIcon);
export const Database = create(DataIcon);
export const DatabaseBackup = create(HistoryIcon);
export const Deselect = create(SelectionSlashIcon);
export const Download = create(DownloadSimpleIcon);
export const Ellipsis = create(MoreHorizontalIcon);
export const EllipsisVertical = create(MoreIcon);
export const Eraser = create(BroomIcon);
export const Expand = create(ExpandIcon);
export const ExternalLink = create(ArrowSquareOutIcon);
export const Eye = create(EyesIcon);
export const EyeOff = create(HiddenIcon);
export const File = create(FileIcon);
export const FileText = create(DocumentIcon);
export const FileUp = create(FileArrowUpIcon);
export const FileX = create(FileXIcon);
export const Film = create(ReplayIcon);
export const Filter = create(FunnelIcon);
export const Flame = create(ShounenIcon);
export const Flashlight = create(FlashlightIcon);
export const FlashlightOff = create(FlashlightIcon);
export const Folder = create(FolderIcon);
export const FolderInput = create(FolderSimpleIcon);
export const FolderOpen = create(MoveToIcon);
export const FolderPlus = create(FolderPlusIcon);
export const GalleryHorizontal = create(SlideshowIcon);
export const GalleryThumbnails = create(TemplatesIcon);
export const GalleryVertical = create(LongImageIcon);
export const Gauge = create(GaugeIcon);
export const Globe = create(GlobeIcon);
export const Grid2x2 = create(GridIcon);
export const Hand = create(HandIcon);
export const Headphones = create(ListenIcon);
export const Heart = create(KindIcon, true);
export const History = create(HistoryIcon);
export const Hourglass = create(HourglassIcon);
export const House = create(HomeIcon);
export const Image = create(ImageIcon);
export const ImageOff = create(ImageBrokenIcon);
export const Images = create(ImagesIcon);
export const Info = create(InfoIcon, true);
export const Languages = create(TranslateIcon);
export const Layers = create(LayersIcon);
export const LayoutGrid = create(TemplatesIcon);
export const Library = create(LibraryIcon);
export const LibraryBig = create(LibraryIcon);
export const Lightbulb = create(IdeaIcon, true);
export const Link = create(LinkIcon);
export const List = create(ListIcon);
export const ListChecks = create(ChecklistIcon);
export const ListFilter = create(FunnelSimpleIcon);
export const ListOrdered = create(OrderIcon);
export const LoaderCircle = create(RefreshIcon);
export const Lock = create(LockGlyphIcon);
export const LockKeyhole = create(LockKeyIcon);
export const LockOpen = create(LockOpenIcon);
export const Mail = create(MailIcon, true);
export const Maximize = create(FitIcon);
export const Maximize2 = create(FitIcon);
export const Menu = create(ListIcon);
export const MessageCircle = create(BubbleIcon, true);
export const Minimize2 = create(CornersInIcon);
export const Minus = create(MinusIcon);
export const Monitor = create(MonitorIcon);
export const MonitorSmartphone = create(DevicesIcon);
export const Moon = create(MoonIcon);
export const MousePointerClick = create(HandTapIcon);
export const Music = create(MusicNoteIcon);
export const Newspaper = create(MagazineIcon);
export const Palette = create(PaletteIcon);
export const PanelBottom = create(RectIcon);
export const PanelTop = create(BrowserIcon);
export const PartyPopper = create(ConfettiIcon);
export const Pause = create(PauseIcon);
export const Pencil = create(EditIcon);
export const Pin = create(RefBoardIcon, true);
export const Play = create(PlayIcon);
export const Plus = create(PlusIcon);
export const Power = create(PowerIcon);
export const PowerOff = create(PowerIcon);
export const Puzzle = create(PuzzlePieceIcon);
export const QrCode = create(QrCodeIcon);
export const RectangleVertical = create(DeviceIcon);
export const RefreshCw = create(RotateIcon);
export const Repeat = create(RepeatIcon);
export const Rocket = create(RocketIcon);
export const RotateCcw = create(RestoreIcon);
export const RotateCw = create(RotateIcon);
export const Rows3 = create(LongImageIcon);
export const Save = create(SaveIcon);
export const Scale = create(ScalesIcon);
export const ScanEye = create(ScanIcon);
export const ScanQrCode = create(ScanIcon);
export const ScreenLockLandscape = create(DeviceRotateIcon);
export const ScreenLockPortrait = create(DeviceIcon);
export const ScreenRotation = create(DeviceRotateIcon);
export const ScreenShare = create(DeviceRotateIcon);
export const ScreenShareOff = create(DeviceRotateIcon);
export const ScrollText = create(ArticleIcon);
export const Search = create(SearchIcon);
export const SearchX = create(MagnifyingGlassMinusIcon);
export const SelectAll = create(SelectAllIcon);
export const Send = create(PaperPlaneRightIcon);
export const SeparatorHorizontal = create(MinusIcon);
export const Settings = create(GearIcon);
export const Settings2 = create(SlidersIcon);
export const Share = create(ShareIcon);
export const Share2 = create(ShareIcon);
export const Shield = create(ShieldIcon);
export const ShieldAlert = create(ShieldWarningIcon);
export const ShieldBan = create(ShieldSlashIcon);
export const ShieldCheck = create(PrivacyIcon);
export const ShieldOff = create(ShieldSlashIcon);
export const SkipBack = create(PreviousLineIcon);
export const SkipForward = create(NextLineIcon);
export const SlidersHorizontal = create(SlidersIcon);
export const Smartphone = create(DeviceIcon);
export const Sparkles = create(AiIcon);
export const SplitScreen = create(SquareSplitVerticalIcon);
export const Square = create(SquareIcon, true);
export const SquareArrowOutUpRight = create(ArrowSquareOutIcon);
export const SquareCheck = create(CheckSquareIcon);
export const SquareDashed = create(SquareIcon);
export const SquareMinus = create(MinusSquareIcon);
export const SquarePlus = create(AddPageIcon);
export const SquareSplitVertical = create(SquareSplitVerticalIcon);
export const Star = create(StarIcon, true);
export const StickyNote = create(NoteIcon);
export const Sun = create(AwakeIcon);
export const SunDim = create(SunDimIcon);
export const SunMedium = create(AwakeIcon);
export const Swipe = create(HandSwipeRightIcon);
export const Tab = create(CardsIcon);
export const Tablet = create(DeviceTabletIcon);
export const Tag = create(TagIcon);
export const TagPlus = create(TagIcon);
export const Tags = create(TagSimpleIcon);
export const TextWrap = create(TextIndentIcon);
export const Timer = create(TimerIcon);
export const Trash = create(DeleteIcon, true);
export const Trash2 = create(DeleteIcon, true);
export const TravelExplore = create(WorldIcon);
export const TrendingUp = create(TrendUpIcon);
export const TriangleAlert = create(WarningIcon, true);
export const Trophy = create(TrophyIcon);
export const Type = create(TextTIcon);
export const Undo2 = create(UndoIcon);
export const UnfoldVertical = create(CaretUpDownIcon);
export const Unlock = create(LockOpenIcon);
export const Upload = create(UploadSimpleIcon);
export const User = create(UserIcon, true);
export const VenetianMask = create(DetectiveIcon);
export const Volume2 = create(SpeakerHighIcon);
export const VolumeX = create(SpeakerXIcon);
export const Wifi = create(ConnectionIcon);
export const WifiOff = create(NoWifiIcon);
export const X = create(CloseIcon);
export const Zap = create(SfxIcon);
export const ZoomIn = create(MagnifyingGlassPlusIcon);
export const ZoomOut = create(MagnifyingGlassMinusIcon);

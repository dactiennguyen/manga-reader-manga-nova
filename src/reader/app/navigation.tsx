import { createBottomTabNavigator, type BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useWindowDimensions } from 'react-native';

import { Dock } from '../../ui/Tools';
import { DOCK_GAP, DOCK_HEIGHT, DOCK_RAIL_WIDTH } from '../../ui/tokens';
import { HistoryIcon, HomeIcon, LibraryIcon, SearchIcon, SettingsIcon } from '../../ui/icons';

import { AddonDetailScreen } from '../features/addons/AddonDetailScreen';
import { AddonManagerScreen } from '../features/addons/AddonManagerScreen';
import { AddonsScreen } from '../features/addons/AddonsScreen';
import { AddSiteScreen } from '../features/addons/AddSiteScreen';
import { SourceSettingsScreen } from '../features/addons/SourceSettingsScreen';
import { BrowserScreen } from '../features/browser/BrowserScreen';
import { QRScannerScreen } from '../features/browser/QRScannerScreen';
import { SavedPageScreen } from '../features/browser/SavedPageScreen';
import { TabsScreen } from '../features/browser/TabsScreen';
import { ViewSourceScreen } from '../features/browser/ViewSourceScreen';
import { CatalogScreen } from '../features/catalog/CatalogScreen';
import { MangaSearchScreen } from '../features/catalog/MangaSearchScreen';
import { MangaDetailScreen } from '../features/detail/MangaDetailScreen';
import { DownloadsScreen } from '../features/downloads/DownloadsScreen';
import { HistoryScreen } from '../features/history/HistoryScreen';
import { BookmarksScreen } from '../features/library/BookmarksScreen';
import { NovelReaderScreen } from '../features/novel/NovelReaderScreen';
import { NovelSettingsScreen } from '../features/novel/NovelSettingsScreen';
import { ReaderScreen } from '../features/reader/ReaderScreen';
import { ViewerSettingsScreen } from '../features/reader/ViewerSettingsScreen';
import { AboutScreen } from '../features/settings/AboutScreen';
import { AdblockSettingsScreen } from '../features/settings/AdblockSettingsScreen';
import { BackupRestoreScreen } from '../features/settings/BackupRestoreScreen';
import { ClearDataScreen } from '../features/settings/ClearDataScreen';
import { CustomizeHomepageScreen } from '../features/settings/CustomizeHomepageScreen';
import { SettingsScreen } from '../features/settings/SettingsScreen';
import { ReadingStatsScreen } from '../features/stats/ReadingStatsScreen';
import { VerifyScreen } from '../features/verify/VerifyScreen';
import { useTheme } from '../theme';
import { useDock } from '../store/useDock';
import { useAppNavigation, type RootStackParamList, type TabParamList } from './routes';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

const TAB_META = {
  Browser: { label: 'Trang chủ', icon: HomeIcon },
  Bookmarks: { label: 'Thư viện', icon: LibraryIcon },
  History: { label: 'Lịch sử', icon: HistoryIcon },
  Settings: { label: 'Cài đặt', icon: SettingsIcon },
} as const;

/** Manganova's Dock: four tabs and, in the middle, the search across every source. */
function ReaderDock({ state, navigation }: BottomTabBarProps) {
  const root = useAppNavigation();
  const hidden = useDock(s => s.hidden);
  if (hidden) {
    return null;
  }
  return (
    <Dock
      action={{ label: 'Tìm truyện', icon: SearchIcon }}
      onCreate={() => root.navigate('MangaSearch')}
      items={state.routes.map((route, index) => {
        const meta = TAB_META[route.name as keyof TabParamList];
        const selected = state.index === index;
        return {
          key: route.key,
          label: meta.label,
          icon: meta.icon,
          selected,
          onPress: () => {
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!selected && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          },
        };
      })}
    />
  );
}

const renderDock = (props: BottomTabBarProps) => <ReaderDock {...props} />;

function Tabs() {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const hidden = useDock(s => s.hidden);
  const rail = width >= 600;
  return (
    <Tab.Navigator
      tabBar={renderDock}
      screenOptions={{
        headerShown: false,
        // Screens end above the floating Dock (or beside the rail on a tablet), so nothing hides under it.
        sceneStyle: {
          backgroundColor: c.bg,
          paddingLeft: rail && !hidden ? DOCK_RAIL_WIDTH : 0,
          paddingBottom: rail || hidden ? 0 : DOCK_HEIGHT + DOCK_GAP * 2,
        },
      }}
    >
      <Tab.Screen name="Browser" component={BrowserScreen} />
      <Tab.Screen name="Bookmarks" component={BookmarksScreen} />
      <Tab.Screen name="History" component={HistoryScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

export function RootNavigator() {
  const { c } = useTheme();
  return (
    <Stack.Navigator
      initialRouteName="Main"
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: c.bg },
      }}
    >
      <Stack.Screen name="Main" component={Tabs} />
      <Stack.Screen name="Tabs" component={TabsScreen} options={{ animation: 'fade_from_bottom' }} />
      <Stack.Screen name="Downloads" component={DownloadsScreen} />
      <Stack.Screen name="Addons" component={AddonsScreen} />
      <Stack.Screen name="AddonManager" component={AddonManagerScreen} />
      <Stack.Screen name="AddonDetail" component={AddonDetailScreen} />
      <Stack.Screen name="AddSite" component={AddSiteScreen} />
      <Stack.Screen name="SourceSettings" component={SourceSettingsScreen} />
      <Stack.Screen name="Catalog" component={CatalogScreen} options={{ animation: 'fade' }} />
      <Stack.Screen name="MangaSearch" component={MangaSearchScreen} />
      <Stack.Screen name="MangaDetail" component={MangaDetailScreen} options={{ animation: 'fade' }} />
      <Stack.Screen name="Reader" component={ReaderScreen} options={{ animation: 'fade' }} />
      <Stack.Screen name="NovelReader" component={NovelReaderScreen} options={{ animation: 'fade' }} />
      <Stack.Screen name="ReadingStats" component={ReadingStatsScreen} />
      <Stack.Screen name="ViewerSettings" component={ViewerSettingsScreen} />
      <Stack.Screen name="NovelSettings" component={NovelSettingsScreen} />
      <Stack.Screen name="AdblockSettings" component={AdblockSettingsScreen} />
      <Stack.Screen name="CustomizeHomepage" component={CustomizeHomepageScreen} />
      <Stack.Screen name="BackupRestore" component={BackupRestoreScreen} />
      <Stack.Screen name="ClearData" component={ClearDataScreen} />
      <Stack.Screen name="About" component={AboutScreen} />
      <Stack.Screen name="ViewSource" component={ViewSourceScreen} />
      <Stack.Screen name="SavedPage" component={SavedPageScreen} />
      <Stack.Screen name="QRScanner" component={QRScannerScreen} options={{ animation: 'slide_from_bottom' }} />
      <Stack.Screen name="Verify" component={VerifyScreen} options={{ animation: 'slide_from_bottom' }} />
    </Stack.Navigator>
  );
}

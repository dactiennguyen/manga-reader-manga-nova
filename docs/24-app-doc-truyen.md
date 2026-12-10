# App đọc truyện (mode reader)

Bản Android chạy được 2 app trong cùng một APK:

| Mode | Là gì | Code |
| --- | --- | --- |
| `maker` (mặc định) | Manganova như bản đang phát hành | `src/app`, `src/features`, … |
| `reader` | App đọc manga, novel bằng addon, chép tính năng từ nhánh `main` của repo `manga-reader-manga-android`, mặc style Studio của Manganova và có Dock | `src/reader` |

Cập nhật: 2026-12-01, nhánh `android`.

## Chuyển mode

Không có nút chuyển trong app nào. Mode là một biến global trong `src/mode/appMode.ts`:

```ts
export const APP_MODE: AppMode = 'maker'; // đổi thành 'reader' để chạy app đọc truyện
```

Khi phát triển có thể gọi `setAppMode('reader' | 'maker')` từ code (store Zustand, không lưu xuống máy). `App.tsx` đọc mode rồi `require` đúng một trong hai `AppRoot`, nên module và phần khởi động của app kia không chạy. Dữ liệu hai bên tách riêng: Manganova dùng SQLite, app đọc truyện dùng MMKV `manga-reader`.

`App.tsx` cũng nạp `global.css`, vì cả hai app đều vẽ bằng class Uniwind của bộ UI Studio.

## Tách code

```
App.tsx                 chọn app theo mode
src/mode/appMode.ts     state mode
src/reader/             app đọc truyện: app/ components/ features/ lib/ sources/ store/ theme/ addons/
addons/<uid>/           mã nguồn 10 addon (madara, themesia, mangadex, fanfox, …)
scripts/build-addons.js biên dịch addon → src/reader/addons/builtin.generated.ts
__tests__/reader/       test chép từ repo cũ, cộng adultContent.test.ts
```

Luật lint trong `.eslintrc.js`:

- Code Manganova không được import `src/reader`.
- `src/reader` chỉ được dùng của Manganova: `src/ui` (style Studio, Dock, registry icon), `src/native` (màn hình, đọc to, OTA), `src/mode`, và `ScanCamera` của Nearby cho màn quét QR.

## Style và điều hướng

Màn hình, tính năng và chữ (tiếng Việt) giữ như repo cũ; phần nhìn và bố cục là của Manganova:

- **Dock theo ngữ cảnh** (`src/reader/components/ContextDock.tsx`): một Dock nổi duy nhất, gắn trong `AppRoot`. Mỗi màn khai báo bộ nút của mình bằng `useContextDock(...)`, Dock đổi nút có hiệu ứng khi chuyển màn. Nút giữa luôn là việc chính của màn đó:
  - Trang chủ, Thư viện, Lịch sử, Cài đặt: bốn tab, nút giữa **Tìm truyện** (tìm trên mọi nguồn). Trên máy rộng từ 600dp là thanh dọc bên trái (`Dock` của `src/ui/Tools.tsx`). Màn trong Dock có tiêu đề lớn và không có nút quay lại.
  - Trình duyệt: Lùi, Tới, nút giữa, Tab (số tab), Menu. Nút giữa là **Chạy addon** khi trang được addon hỗ trợ, **Thêm site** khi phát hiện site mới, **Trang bắt đầu** khi đang xem web, **Tìm** khi đang ở trang bắt đầu. Thanh địa chỉ khi đó chỉ còn ô địa chỉ. Dock ẩn khi đang gõ địa chỉ hoặc tìm trong trang.
  - Catalog: Lùi, Thư viện, nút giữa **Tìm trên <site>**, Lọc, Menu. Nút tìm nổi cũ bỏ đi.
  - Chi tiết truyện: Lưu, Tải, nút giữa **Đọc tiếp / Bắt đầu đọc / Đọc lại** kèm số chương, Tiến độ, Thêm. Thanh công cụ dưới đáy và nút đọc nổi cũ chỉ còn trên máy rộng.
  - Trình đọc và các màn cài đặt con: không có Dock.
  - Cuộn xuống thì Dock gập lại còn nút giữa, cuộn lên hoặc lên gần đầu thì mở lại (`useDockScroll`). Bật giảm chuyển động thì đổi ngay, không có hiệu ứng.
  - Máy rộng giữ công cụ trên thanh trên như cũ, Dock chỉ hiện ở bốn màn chính.
  - Danh sách ở bốn màn chính cuộn xuống dưới Dock thay vì bị cắt phía trên (`useDockList`: chừa khoảng trống cuối danh sách và gập Dock khi cuộn).
- **Khung trình đọc manga** (`features/reader/ReaderChrome.tsx`): hai bảng nổi màu mực tối, bo tròn, cách mép 12dp, luôn tối dù app đang sáng hay tối. Không còn thanh dọc mép phải.
  - Bảng trên: Quay lại, tên chương và "Trang N / M", Bookmark (nền cam khi đã lưu), ⋯ mở menu chương.
  - Bảng dưới: hàng thanh trang có nút Chương trước và Chương sau; hàng 6 công cụ có nhãn: **Chương**, **Trang** (lưới trang), **Cách đọc**, **Tự cuộn**, **Độ sáng**, **Tải về** (nhãn đổi theo trạng thái tải).
  - Cách đọc, Tự cuộn, Độ sáng mở ngay trong bảng dưới, không che giữa trang. Cách đọc gồm 4 chế độ (Dọc, Ngang, Đơn, Đôi) và các công tắc: Khoảng cách trang (cuộn dọc) hoặc Phải sang trái (lật ngang), Chạm để cuộn, Khoá xoay. Menu chọn chế độ nổi cũ (`ViewModeMenu`) đã bỏ.
- **Trang chủ** (`src/reader/features/home/HomeScreen.tsx`): trang bắt đầu theo kiểu trình duyệt truyện như Cookie Manga, nhưng giữ giao diện Studio và Dock. Trên cùng là tiêu đề Manganova, nút Nguồn, nút đếm tab (mở trình duyệt rồi danh sách tab) và ô "Tìm trên web hoặc nhập địa chỉ" (mở trình duyệt với ô địa chỉ sẵn sàng gõ, `Browser { focus: true }`; tab đang mở trang thì mở tab mới). Bên dưới là các mục của trang bắt đầu (`HomePage`), mặc định theo thứ tự: Đọc tiếp (chỉ hiện khi có truyện đọc dở), Site truyện đã lưu (bấm là mở danh sách truyện của site), **Mới trên <site>** (truyện mới cập nhật của `homeSourceId`, mặc định MangaDex, đổi site trong menu ⋯), Truyện tranh đã lưu, Tiểu thuyết đã lưu, Trang đã đánh dấu. Truy cập nhanh (lối tắt web) mặc định tắt. Thống kê đọc nằm trong Cài đặt.
- **Trình duyệt** là một màn trong stack, không phải tab: mở từ Trang chủ hoặc từ mọi chỗ "mở trên web" (`openInBrowser`, `backToBrowser` quay lại trình duyệt nếu đang mở bên dưới, không thì mở mới). Tab mới của trình duyệt dùng chung trang bắt đầu với Trang chủ, một danh sách mục chỉnh trong "Tuỳ chỉnh trang chủ". Back ở trang bắt đầu là rời trình duyệt. Cài đặt "Trang mở khi khởi động": **Site truyện** (mặc định, MangaDex) mở thẳng danh sách truyện của site đó đè lên Trang chủ, nên Lùi là về Trang chủ; site đã chọn bị xoá thì mở site đã ghim đầu tiên (`resolveStartSource`), không còn site nào thì ở Trang chủ. "Tab gần nhất" và "Trang tuỳ chọn" mở thẳng vào trình duyệt.
- **Thư viện, Lịch sử, Tải xuống**: hàng chip thay cho menu thả xuống (như bộ lọc trong Thư viện của Manganova). Thư viện có thêm hàng chip nhóm (giữ để đổi tên) và dòng "N truyện · Sắp xếp".
- **Nguồn** (`features/addons/AddonsScreen.tsx`, route `Addons`, tham số `tab`): hai tab. *Site truyện*: chip lọc ngôn ngữ và loại truyện, nhóm "Đã ghim" rồi "Site khác", nút ghim ở mỗi dòng (ghim là `enabled`, hiện ở Trang chủ và Thư viện), giữ để mở cài đặt nguồn, thẻ cuối để thêm site theo theme. *Addon* (`AddonsTab.tsx`): "Có bản cập nhật", "Đã cài", "Có trong kho", rồi kho addon. Màn Add-ons cũ (`AddonManager`) đã gộp vào đây.
- **Chi tiết addon**: thẻ đầu có phiên bản, nguồn gốc (có sẵn, cập nhật từ kho, cài từ kho) và một nút theo trạng thái: Cập nhật lên vN, Về bản có sẵn, hoặc Gỡ addon (chỉ addon cài từ kho). Dưới là giới thiệu và 5 site đầu kèm "Xem tất cả".
- **Cài đặt** chia nhóm: Chung, Đọc truyện tranh, Đọc tiểu thuyết, Thư viện, Nguồn truyện, Trình duyệt, Dữ liệu & quyền riêng tư, Giới thiệu.
- **Hộp xác nhận, thông báo ngắn**: `confirm()` vẽ bằng Dialog Studio (`components/Confirm.tsx`, gắn trong AppRoot), `toast()` dùng snackbar của Manganova (`src/ui/Toast.tsx`), nằm trên Dock khi Dock hiện.
- **Màu, chữ, bo góc**: `src/reader/theme/index.ts` giữ tên token cũ (`c.bg`, `c.accent`, `font.body`, …) nhưng giá trị là token Studio trong `global.css`, cả sáng lẫn tối. Chữ là Inter, mỗi độ đậm một file. Thẻ truyện: chữ căn trái, tối thiểu 12dp.
- **Icon**: `src/reader/components/icons.tsx` giữ tên kiểu Lucide nhưng vẽ bằng Phosphor qua `src/ui/icons.ts`. Không còn font MaterialIcons.
- **Component chung** (`src/reader/components/ui.tsx`): Header, Button, Chip, Segmented, ListItem, Section, công tắc, ô nhập, EmptyState theo số đo Studio (vùng chạm 48dp, chip đặc khi chọn, thẻ `surface` không viền).
- **Chuyển động** (`src/reader/components/motion.tsx`, chạy bằng Reanimated): bộ hiệu ứng ngắn dùng chung, không nảy quá một nhịp. Bật giảm chuyển động trong máy thì mọi hiệu ứng xong ngay.
- **Ngôn ngữ** (`src/reader/i18n`): giao diện viết bằng tiếng Anh trong code, chữ tiếng Anh là khoá: `t('Clear history')`, `tn(n, '{count} chapter', '{count} chapters')`, `msg()` cho chữ khai báo ngoài component. Bản tiếng Việt nằm ở `src/reader/i18n/vi/*.json`. Mặc định tiếng Anh; Cài đặt → Ngôn ngữ chọn English, Tiếng Việt hoặc theo máy (`language` trong `useSettings`). Đổi ngôn ngữ thì `AppRoot` vẽ lại mọi màn và giữ nguyên chồng màn đang mở. Ngày giờ dùng `lib/time.ts`, định dạng số và sắp xếp dùng `localeTag()`. `__tests__/reader/i18nCatalog.test.ts` báo chữ tiếng Việt còn sót trong code, khoá thiếu bản dịch, bản dịch không còn dùng và placeholder lệch. Chữ buộc phải giữ tiếng Việt (từ khoá khớp trên site Việt, tên ngôn ngữ) ghi chú `i18n-ignore`. Mô tả addon có sẵn viết tiếng Anh trong `addons/*/info.json` và hiện qua `t()`. Test giao diện của app đọc truyện chạy bằng tiếng Việt.
  - `PressableScale`: nút, chip, nút nổi và thẻ truyện lún nhẹ khi giữ rồi bật lại (thay cho kiểu mờ đi).
  - `FadeImage`: ảnh bìa hiện dần khi tải xong, kể cả trong ô FlashList được dùng lại. Ảnh trang truyện trong trình đọc cố ý không làm mờ dần, để lật trang không bị chậm.
  - `Pop`: icon nảy lên một nhịp khi chuyển sang bật (Lưu bookmark, công cụ trong trình đọc), không nảy lúc mới mở màn.
  - `Skeleton`, `SkeletonGrid`, `SkeletonRows`: khối chờ nhịp thở thay cho vòng quay, ở lưới truyện của site, kệ "Mới trên <site>" và danh sách chương.
  - Công tắc trượt núm và đổi màu, thanh tiến độ chạy tới giá trị mới, EmptyState hiện lên từ dưới với icon phóng ra. Bốn tab trong Dock chuyển bằng hiệu ứng `shift`.
  - Test màn hình dùng mock chung `__tests__/reader/helpers/reanimated.js`.
- Tên route cũ giữ nguyên; `NavigationContainer` bật `navigationInChildEnabled` nên `navigate('History')` từ bất kỳ màn nào vẫn sang đúng tab.
- Theme sáng/tối theo cài đặt của app đọc truyện, truyền thẳng cho `Uniwind.setTheme` (kể cả `'system'`).
- Giữ nguyên có chủ ý: lớp phủ tối của trình đọc manga và các nền giấy đọc novel do người dùng chọn.

## Khác với repo cũ

| Phần | Repo cũ | Ở đây | Lý do |
| --- | --- | --- | --- |
| Nội dung 18+ | Bật được trong Cài đặt sau khi xác nhận tuổi | Không có. `useAllowNsfw()` luôn `false`, bỏ công tắc | Manganova không có nội dung người lớn |
| Danh mục site | Có site 18+, ẩn khi chưa bật | Build bỏ hẳn site 18+ (`ADULT_HOSTS` chỉ giữ tên miền để nhận ra bản sao đã lưu). Thêm cờ cho CBHentai, Manga18fx | Như trên |
| Thể loại | Lấy nguyên từ site | Bỏ Adult, Hentai, Smut, Mature, Ecchi, … (`src/reader/sources/adult.ts`) | MangaKatana bỏ lọc truyện người lớn khi chọn thể loại Adult |
| Giữ màn hình sáng | `@sayem314/react-native-keep-awake` | `setKeepAwake` của Manganova | Dùng chung module native |
| Xoay, chặn chụp màn hình | `NativeScreen` riêng | `src/native/screen.ts` | Như trên |
| Đọc to novel | `@mhpdev/react-native-speech` | `src/native/speech.ts` | Hai module trùng tên `NativeSpeech`, build lỗi khi link cả hai. Tạm dừng giờ là dừng rồi đọc lại đoạn đang dở |
| Quét QR | `react-native-camera-kit` | `ScanCamera` (vision-camera) của Manganova | Một thư viện camera. Chưa có nút đèn flash |
| Pin trong trình đọc | Đọc từ `NativeScreen` | Ẩn | `NativeScreen` của Manganova chưa có hàm đọc pin |
| Kiểm tra chương mới ở nền | WorkManager (`UpdateCheckWorker.kt`) | Ẩn | Chưa chuyển phần Kotlin |
| MangaDex | Ảnh gửi user agent trình duyệt | Ảnh gửi user agent của addon | MangaDex chặn ảnh với user agent giả trình duyệt |
| Trang webtoon dài | Android giải mã thu nhỏ, chữ vỡ | Phát hiện ảnh bị thu nhỏ, tải lại đủ độ phân giải nếu dưới 60 MB | Chữ đọc được |
| Khởi động | | Tắt splash của Manganova, kiểm tra OTA ở bản release | Splash chỉ tắt khi JS gọi |
| Trang chủ | Trình duyệt kèm widget | Trang bắt đầu kèm widget và ô địa chỉ web, trình duyệt là màn riêng | Giữ cách dùng quen thuộc, Dock dẫn tới các phần chính |
| Hướng dẫn | Hiện lại mỗi lần mở cho tới khi xem | "Để sau" là thôi hỏi; xem lại trong Cài đặt | Không làm phiền mỗi lần mở trình duyệt |

Thư viện native thêm vào `package.json`: `react-native-mmkv`, `@preeternal/react-native-cookie-manager`, `@react-native-clipboard/clipboard`. Font trong `android/app/src/main/assets/fonts`: 6 font đọc novel (OFL, xem `FONT-LICENSES.txt`).

## Sửa addon

1. Sửa `addons/<uid>/main.ts`, tăng `version` trong `info.json`.
2. `node scripts/build-addons.js`. Thư mục `dist/` sinh ra là gói cho kho addon, đã nằm trong `.gitignore`.
3. Site mới có nội dung người lớn: thêm `"nsfw": true`. Build sẽ bỏ site đó.

Kho addon từ xa (Nguồn › Addon › Kho addon) mặc định để trống, nên app không tải code addon từ mạng trừ khi người dùng tự nhập URL. Khi có kho:

- App đọc `manifest.json` và nhớ bản đọc gần nhất (`addons:repo`), kéo xuống để đọc lại.
- Addon chưa có trong app chỉ được cài khi người dùng bấm Cài. "Tự cập nhật addon" (mỗi ngày một lần khi mở app) chỉ nâng addon đã có.
- Manifest do build sinh ra có thêm `desc`, `content` và `sites` (số site không phải 18+) để hiện trong danh sách "Có trong kho".
- Gói phải khớp sha256 trong manifest, đúng `uid` và `version`, và chạy thử được thì mới cài. sha256 nằm cùng chỗ với gói nên không thay được chữ ký: ai sửa được kho là đẩy được code.

## Kiểm tra site còn đọc được

`npm run test:live` (`__tests__/reader/live/catalog.live.ts`) mở từng site trong danh mục như người đọc: danh sách mới cập nhật → một truyện → một chương → một ảnh, rồi thử tìm kiếm và thể loại. Kết quả ghi ra `output/catalog-live.csv` (không commit). `ONLY=madara,mangadex` để chạy vài addon hoặc tên miền, `DEBUG=<host> npm run test:live -- debug` để in URL và dữ liệu đọc được của một site.

Lần chạy ngày 7/12/2026 từ Việt Nam, sau khi dọn: 66/130 site đọc trọn luồng. Phần còn lại phần lớn bị Cloudflare chặn khi gọi từ máy tính (trong app thường qua được sau khi xác minh trong trình duyệt) hoặc bị nhà mạng chặn (kết nối bị ngắt). Đã bỏ 17 site: 10 tên miền không còn (anisascans.in, fbsquadx.com, 01.kaguya.pro, sarcasmscans.com, mangazin.org, kaliscan.com/.io/.me, mgjinx.com, starligthscan.com), 4 site đã đóng hoặc chuyển hướng sang trang khác (retsu.org, manhuakey.com, sapphirescan.com, shibamanga.com) và 3 site đã bỏ theme của addon (infrafandub.com, wuxiaworld.site, manga.adonisfansub.com). Speed Manga chuyển sang speed-manga.com.

## Lưu ý khi phát hành

- Trang Google Play hiện mô tả app là công cụ làm manga. Bản có mode `reader` phải cập nhật mô tả, khai báo nội dung và xếp hạng độ tuổi cho khớp, và phát hành qua review của cửa hàng, không qua OTA.
- Không được bật mode `reader` từ xa sau khi qua review: cửa hàng coi đó là che chức năng khi review. Mode chỉ đổi trong code.
- Đọc nội dung của site bên thứ ba có rủi ro bản quyền khi review.
- Tải code addon từ kho ngoài là chạy code không qua Google Play. Nên tắt mục này ở bản phát hành.

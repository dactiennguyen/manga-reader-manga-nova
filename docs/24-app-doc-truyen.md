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

- **Dock**: dùng chung `Dock` của Manganova (`src/ui/Tools.tsx`, tham số `action` cho nút giữa). Bốn tab: **Trang chủ**, **Thư viện**, nút giữa **Tìm truyện** (tìm trên mọi nguồn), **Lịch sử**, **Cài đặt**. Màn trong Dock có tiêu đề lớn (`font.display`) và không có nút quay lại.
- **Trang chủ** (`src/reader/features/home/HomeScreen.tsx`): ô tìm truyện, bốn lối tắt (Trình duyệt, Nguồn, Tải xuống, Thống kê), rồi các mục về truyện theo thứ tự trong "Tuỳ chỉnh trang chủ": Đọc tiếp, Site truyện đã lưu, Truyện tranh đã lưu, Tiểu thuyết đã lưu (ẩn khi trống). Mỗi mục có "Xem tất cả" và một nút ⋯ (giới thiệu, số mục, thu gọn).
- **Trình duyệt** là một màn trong stack, không phải tab: mở từ Trang chủ hoặc từ mọi chỗ "mở trên web" (`openInBrowser`, `backToBrowser` quay lại trình duyệt nếu đang mở bên dưới, không thì mở mới). Trang bắt đầu của trình duyệt chỉ có Truy cập nhanh, Site truyện đã lưu và Trang đã đánh dấu. Back ở trang bắt đầu là rời trình duyệt. Cài đặt "Trang mở khi khởi động" khác "Trang chủ" thì app mở thẳng vào trình duyệt.
- **Thư viện, Lịch sử, Tải xuống**: hàng chip thay cho menu thả xuống (như bộ lọc trong Thư viện của Manganova). Thư viện có thêm hàng chip nhóm (giữ để đổi tên) và dòng "N truyện · Sắp xếp".
- **Cài đặt** chia nhóm: Chung, Đọc truyện tranh, Đọc tiểu thuyết, Thư viện, Nguồn truyện, Trình duyệt, Dữ liệu & quyền riêng tư, Giới thiệu.
- **Hộp xác nhận, thông báo ngắn**: `confirm()` vẽ bằng Dialog Studio (`components/Confirm.tsx`, gắn trong AppRoot), `toast()` dùng snackbar của Manganova (`src/ui/Toast.tsx`), nằm trên Dock khi Dock hiện.
- **Màu, chữ, bo góc**: `src/reader/theme/index.ts` giữ tên token cũ (`c.bg`, `c.accent`, `font.body`, …) nhưng giá trị là token Studio trong `global.css`, cả sáng lẫn tối. Chữ là Inter, mỗi độ đậm một file. Thẻ truyện: chữ căn trái, tối thiểu 12dp.
- **Icon**: `src/reader/components/icons.tsx` giữ tên kiểu Lucide nhưng vẽ bằng Phosphor qua `src/ui/icons.ts`. Không còn font MaterialIcons.
- **Component chung** (`src/reader/components/ui.tsx`): Header, Button, Chip, Segmented, ListItem, Section, công tắc, ô nhập, EmptyState theo số đo Studio (vùng chạm 48dp, chip đặc khi chọn, thẻ `surface` không viền).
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
| Trang chủ | Trình duyệt kèm widget | Trang chủ riêng cho truyện, trình duyệt là màn riêng | Dock dẫn tới các phần chính của app đọc truyện |
| Hướng dẫn | Hiện lại mỗi lần mở cho tới khi xem | "Để sau" là thôi hỏi; xem lại trong Cài đặt | Không làm phiền mỗi lần mở trình duyệt |

Thư viện native thêm vào `package.json`: `react-native-mmkv`, `@preeternal/react-native-cookie-manager`, `@react-native-clipboard/clipboard`. Font trong `android/app/src/main/assets/fonts`: 6 font đọc novel (OFL, xem `FONT-LICENSES.txt`).

## Sửa addon

1. Sửa `addons/<uid>/main.ts`, tăng `version` trong `info.json`.
2. `node scripts/build-addons.js`. Thư mục `dist/` sinh ra là gói cho kho addon, đã nằm trong `.gitignore`.
3. Site mới có nội dung người lớn: thêm `"nsfw": true`. Build sẽ bỏ site đó.

Kho addon từ xa (Cài đặt › Add-ons) mặc định để trống, nên app không tải code addon từ mạng trừ khi người dùng tự nhập URL.

## Lưu ý khi phát hành

- Trang Google Play hiện mô tả app là công cụ làm manga. Bản có mode `reader` phải cập nhật mô tả, khai báo nội dung và xếp hạng độ tuổi cho khớp, và phát hành qua review của cửa hàng, không qua OTA.
- Không được bật mode `reader` từ xa sau khi qua review: cửa hàng coi đó là che chức năng khi review. Mode chỉ đổi trong code.
- Đọc nội dung của site bên thứ ba có rủi ro bản quyền khi review.
- Tải code addon từ kho ngoài là chạy code không qua Google Play. Nên tắt mục này ở bản phát hành.

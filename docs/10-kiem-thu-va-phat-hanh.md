# Kiểm thử và phát hành

## Các lớp kiểm thử

| Lớp | Công cụ | Phạm vi | Chạy khi |
| --- | --- | --- | --- |
| Lõi | Jest trên Node, không giả lập RN | `src/core`: 17 file test cũ, reducer, ops, undo | Mỗi commit |
| Dữ liệu | Jest, port `Db` dùng `node:sqlite` | Migration thật, repo, GC, nhập `.mangaka` | Mỗi commit |
| Thành phần | React Native Testing Library | `src/ui`, trạng thái và thuộc tính trợ năng | Mỗi commit |
| Luồng | Maestro trên máy ảo | Luồng chính, nhập, xuất | Trước mỗi bản build |
| Ảnh trang | So sánh PNG | `render/` | Khi sửa `render/` |
| Máy thật | Tay | Vẽ, bút, rung, chụm hai ngón | Cuối mỗi giai đoạn |

App cũ không có test thành phần nào, 17 file đều là test logic.

## Test bắt buộc

- `__tests__/theme.contrast.test.ts`: đọc file token, kiểm tra mọi cặp ở [05-design-system.md](05-design-system.md#màu) đạt ngưỡng.
- GC không xóa bất kỳ thứ gì còn được tham chiếu, kể cả: tranh trong khung có `deleted_at` chưa hết hạn, ảnh dùng ở bìa, ảnh trong `LayerImage`, ảnh trong `CharacterSheet`, ảnh của `WorldEntry`.
- Hoàn tác: mỗi thao tác tạo patch, áp ngược, thu về đúng trạng thái trước.
- Đổi mẫu khung, Undo, tranh còn nguyên.
- Nhập file `.mangaka` bản 1 thật, gồm trường hợp id lớp trùng nhau giữa các khung.
- Migration chạy từ mọi phiên bản cũ.

## So sánh ảnh trang

Trang truyện phải giống app cũ, vì người dùng mang truyện cũ sang.

1. Ở giai đoạn 0, dùng app cũ xuất PNG các trang của truyện mẫu sinh bởi `sampleStory.test.ts`, làm ảnh chuẩn.
2. Bản mới dựng cùng trang đó ở cùng độ phân giải.
3. So sánh từng pixel, cho phép sai số nhỏ do khử răng cưa. Ngưỡng chốt sau lần chạy đầu.

Chỉ so sánh nội dung trang. Giao diện app đổi hoàn toàn nên không so sánh.

## Thiết bị thử

- Máy ảo Pixel, API 34 và API 36.
- Một máy Android tầm trung thật, dùng cho mọi số đo.
- Một máy có bút cảm ứng.
- Một máy tính bảng 10 inch hoặc máy ảo tương đương.

## CI

GitHub Actions. Có bốn workflow:

| Workflow | Chạy khi nào | Làm gì |
| --- | --- | --- |
| `check.yml` | Mỗi lần đẩy code hoặc mở PR | `tsc`, `eslint`, `jest` |
| `build-android.yml` | Bấm tay ở tab Actions, chọn **Build Android (manual)** | Kiểm tra như trên, build APK hoặc AAB, và đẩy AAB lên Google Play nếu chọn |
| `build-ios.yml` | Bấm tay, chọn **Build iOS (manual)** | Build cho simulator, hoặc ký và đẩy lên TestFlight. Xem [14-ios.md](14-ios.md) |
| `ota-release.yml` | Bấm tay, chọn **OTA release (manual)** | Build bundle JS cho Android và iOS rồi đăng bản cập nhật OTA. Xem [Cập nhật OTA](#cập-nhật-ota) |

Tham số của `build-android.yml`:

| Tham số | Ý nghĩa |
| --- | --- |
| `format` | `apk` để cài thẳng lên máy, `aab` để nộp Google Play |
| `architecture` | Chỉ dùng cho APK. AAB luôn gồm cả 4 loại CPU |
| `version_name` | Ví dụ `1.0.1` |
| `version_code` | Phải tăng mỗi lần nộp Play. Để trống thì dùng số lần chạy workflow |
| `play_track` | `none` là không đẩy. `internal`, `alpha`, `beta`, `production` là đẩy AAB lên kênh tương ứng của Google Play. Xem [Đẩy lên Google Play](#đẩy-lên-google-play) |
| `play_status` | `completed` phát hành luôn trên kênh đó. `draft` chỉ tạo bản nháp trong Play Console |

Build xong, file nằm ở mục **Artifacts** của lần chạy và chỉ được giữ 1 ngày, nên hãy tải về ngay.

AAB bắt buộc có upload key, nếu thiếu thì workflow dừng ngay ở bước đầu. APK không có khóa vẫn build được: workflow tự thêm `-PallowDebugSigning=true`, nên bản đó ký bằng debug key và chỉ dùng để thử.

### GitHub Secrets

Vào **Settings → Secrets and variables → Actions** của repo và thêm:

| Secret | Giá trị |
| --- | --- |
| `MANGANOVA_KEYSTORE_BASE64` | Keystore mã hóa base64: `base64 -i ~/keys/manganova-upload.keystore \| pbcopy` |
| `MANGANOVA_KEYSTORE_PASSWORD` | Mật khẩu keystore |
| `MANGANOVA_KEY_ALIAS` | `manganova-upload` |
| `MANGANOVA_KEY_PASSWORD` | Mật khẩu khóa |
| `PLAY_SERVICE_ACCOUNT_JSON` | Toàn bộ nội dung file khóa JSON của service account. Chỉ cần khi đẩy lên Google Play |
| `OTA_TOKEN` | GitHub token có quyền tạo release trên repo OTA. Chỉ cần cho `ota-release.yml` |

### Đẩy lên Google Play

Chọn `format` là `aab` và `play_track` khác `none`: build xong, workflow tải AAB lên kênh đã chọn qua Google Play Developer API, kèm `mapping.txt` để Play đọc được stack trace của bản R8. Chỉ AAB đẩy được, APK thì workflow dừng ngay ở bước đầu.

Cài đặt một lần:

1. **Tải bản đầu tiên lên bằng tay.** API không tạo được app mới, nên app phải có sẵn trong Play Console và có ít nhất một AAB tải lên bằng tay. Bật Play App Signing ở lần này.
2. **Tạo service account.** Vào [Google Cloud Console](https://console.cloud.google.com/), chọn hoặc tạo một project, bật **Google Play Android Developer API**. Vào **IAM & Admin → Service Accounts**, tạo một service account, rồi ở tab **Keys** chọn **Add key → JSON** và tải file về.
3. **Cấp quyền trong Play Console.** Vào **Users and permissions → Invite new users**, nhập email của service account (đuôi `iam.gserviceaccount.com`). Ở tab **App permissions**, thêm app Manganova với quyền **Release apps to testing tracks**, và thêm **Release to production** nếu muốn đẩy lên production.
4. **Thêm secret.** Mở file JSON, chép toàn bộ nội dung vào secret `PLAY_SERVICE_ACCOUNT_JSON`. Xong thì xóa file trên máy.

Lưu ý:

- App chưa từng được Google duyệt thì Play chỉ nhận bản nháp: chọn `play_status` là `draft`, rồi vào Play Console bấm phát hành.
- `version_code` phải lớn hơn mọi bản đã tải lên, kể cả bản tải bằng tay. Số lần chạy workflow có thể nhỏ hơn, khi đó hãy điền `version_code`.
- Chọn `production` với `completed` là phát hành ngay cho mọi người dùng. Nên đẩy lên `internal` trước, thử xong mới chuyển lên production ngay trong Play Console.
- Workflow kiểm tra secret trước khi build, nên thiếu khóa hoặc khóa sai dạng sẽ dừng trong vài giây thay vì sau 20 phút.

## Cập nhật OTA

App dùng `react-native-app-core` để cập nhật phần JS và ảnh mà không qua store, giống project ola.

**Cách chạy trên máy người dùng.** Bản release mở bundle OTA đã tải nếu nó được build cho đúng bản app đang cài, nếu không thì mở bundle gốc ([MainApplication.kt](../android/app/src/main/java/com/manganova/manga/reader/org/MainApplication.kt), [SceneDelegate.swift](../ios/Manganova/SceneDelegate.swift)). Sau khi `boot()` xong, [otaUpdate.ts](../src/native/otaUpdate.ts) đọc `manifest.json` của release mới nhất trên repo OTA. Có bundle mới hơn cho bản app này thì tải ngầm, chỉ khi đang dùng Wi-Fi (mỗi bundle khoảng 20 MB vì gồm cả ảnh), và bundle đó chạy từ lần mở app sau. Bản debug không kiểm tra.

Nếu bundle OTA crash trong 2 giây đầu, Android tự quay về bundle trước. Bộ bắt crash này chỉ bật khi đang chạy bundle OTA.

**Đăng bản cập nhật.** Chạy workflow **OTA release (manual)**, hoặc trên máy Mac:

```sh
GH_TOKEN=... bash scripts/ota-release.sh 1.0.0 "sửa lỗi ..."
```

- `app_version` là bản đang có trên store, ví dụ `1.0.0`. Phải khớp `versionName` của Android và `MARKETING_VERSION` của iOS.
- Script build bundle Hermes cho cả hai nền tảng, gộp vào `manifest.json` cũ, rồi tạo release `vN` trên repo OTA. Mỗi bản store đang dùng giữ mục riêng trong manifest.

**Chỉ dùng OTA cho thay đổi JS.** Thêm thư viện native, quyền mới hay sửa code trong `android/`, `ios/` thì phải build và nộp bản store mới. Bundle mới mà gọi code native không có trong bản cài sẽ crash. Với iOS, OTA chỉ dùng để sửa lỗi và chỉnh nhỏ, không đổi mục đích chính của app (App Store Review Guideline 2.5.2 và 3.3.1(B) của thỏa thuận nhà phát triển).

**Repo OTA** đặt ở `OTA_REPO` trong [otaUpdate.ts](../src/native/otaUpdate.ts), [ota-release.sh](../scripts/ota-release.sh) và [ota-release.yml](../.github/workflows/ota-release.yml). Repo phải là public, vì app tải bundle mà không có token.

**Thư viện đi kèm.** App core khai báo `react-native-fs` và `isomorphic-git` làm peer cho chế độ cập nhật qua git, nên npm tự cài hai gói này. App không dùng chế độ đó: [react-native.config.js](../react-native.config.js) không link `react-native-fs`, còn [metro.config.js](../metro.config.js) thay cả hai bằng module rỗng. Podspec của app core đòi `SSZipArchive ~> 2.4.3`, trong khi app dùng 2.6, nên [patches/](../patches/) nới điều kiện thành `~> 2.4`. `postinstall` tự áp các patch trong thư mục đó.

Android so bundle OTA với `versionCode`, iOS so với `MARKETING_VERSION`. Mỗi bản store mới phải tăng `versionName`, nếu không, máy Android vừa cập nhật từ store có thể tải lại bundle cũ của cùng `versionName`.

## Quảng cáo

App dùng AppLovin MAX, chỉ một dạng Interstitial. Mọi lệnh gọi AppLovin đi qua class static [AppLovinService](../src/native/AppLovinService.ts): `initialize()` sau khi khởi động, `loadInterstitial()`, `isInterstitialReady()` và `showInterstitial(placement)`. AppLovin chỉ giữ một listener cho mỗi sự kiện, nên chỉ service này được gắn listener.

- **Key** điền ở [adKeys.ts](../src/native/adKeys.ts): SDK key và một Ad Unit Interstitial cho mỗi nền tảng. Khi còn trống, SDK không được khởi tạo và app không hiện quảng cáo.
- **Lúc hiện:** chỉ ở chỗ nghỉ tự nhiên, hiện là lúc xuất xong (`AppLovinService.showInterstitial('export_done')`). Hai lần cách nhau ít nhất 3 phút, và lần đầu cũng phải sau 3 phút kể từ khi mở app. Không bao giờ gọi trong lúc đang vẽ.
- **Đồng ý của người dùng:** bật luồng Terms & Privacy Policy của AppLovin. Luồng này hỏi GDPR ở nơi luật yêu cầu và, trên iOS, hỏi quyền theo dõi (ATT) bằng `NSUserTrackingUsageDescription` trước khi tải quảng cáo đầu tiên. Bản 1.1.0 chưa có key AppLovin nên đã bỏ `NSUserTrackingUsageDescription` khỏi `Info.plist` và các `InfoPlist.strings`: App Store Connect không cho nộp build có câu này khi App Privacy khai không theo dõi. Khi bật quảng cáo, thêm lại câu này (bản dịch ở commit `06535ff`), khai tracking trong App Privacy và bật Advertising trong age rating. `Info.plist` có danh sách SKAdNetwork của AppLovin, lấy từ `skadnetwork-ids.applovin.com`.
- **Android** thêm quyền `AD_ID` qua manifest của AppLovin.

Quảng cáo là code native, nên bật hay đổi phải nộp bản store mới. Trước khi nộp bản có key:

1. App Store Connect: sửa mô tả (bỏ câu "No ads"), cập nhật App Privacy (dữ liệu dùng để theo dõi và quảng cáo).
2. Google Play: bật "Chứa quảng cáo", khai báo dùng mã nhận dạng quảng cáo, cập nhật Data safety.
3. Website: sửa trang chính sách quyền riêng tư.

## Manga Nova Pro (subscription)

Chỉ làm cho iOS ở nhánh `ios`. Google Play làm ở nhánh khác. Trên Android, `SubscriptionService.isAvailable` là `false`: Profile không có dòng Pro và mức 2400 px vẫn miễn phí.

Pro bỏ quảng cáo và mở mức xuất 2400 px. Mọi công cụ vẽ vẫn miễn phí. Ba gói tự gia hạn trong subscription group "Manga Nova Pro", không có dùng thử:

| Level | Gói | Giá (USD) | Product id |
| --- | --- | --- | --- |
| 1 | 12 tháng | 14.99 | `com.manga.nova.manga.reader.org.pro.yearly` |
| 2 | 6 tháng | 8.99 | `com.manga.nova.manga.reader.org.pro.6months` |
| 3 | 1 tháng | 1.99 | `com.manga.nova.manga.reader.org.pro.monthly` |

Id đặt theo bundle id, khai báo ở [plans.ts](../src/core/pro/plans.ts). App Store giữ id vĩnh viễn, kể cả khi đã xoá.

**Code.** `react-native-iap` chạy trên StoreKit 2. Mọi lệnh gọi đi qua class static [SubscriptionService](../src/native/SubscriptionService.ts): `initialize`, `fetchPlans`, `purchase`, `restore`, `refresh`, `manage`. Service gắn listener đúng một lần, gọi `finishTransaction` cho mỗi giao dịch, rồi báo trạng thái về [usePro](../src/state/usePro.ts). `usePro` lưu trạng thái cuối cùng vào bảng `meta`, hết hạn theo ngày kết thúc kỳ, để Pro vẫn giữ khi mở app lúc không có mạng. StoreKit 2 tự xác minh giao dịch trên máy, nên không cần server.

**Màn mua** [ProScreen](../src/features/pro/ProScreen.tsx) mở từ dòng Manga Nova Pro trong Profile và khi chọn 2400 px ở màn Export. Màn gồm:

- tranh riso `proHero` và sticker `proHd` (sticker `proNoAds` đã bỏ ở 1.1.0 vì bản này chưa có quảng cáo), vẽ bằng Codex (`image_gen`) theo tranh mẫu của app;
- ba gói, kèm giá theo tháng, phần trăm tiết kiệm và nhãn "Best value";
- nút Subscribe, kèm dòng "Cancel anytime";
- bảng Free / Pro, nút Restore purchases;
- điều khoản gia hạn, liên kết Điều khoản và Chính sách (Guideline 3.1.2).

Người dùng Pro không khởi tạo SDK quảng cáo (`AppLovinService.setAdFree`).

**Thử mua không cần App Store Connect.** Scheme Manganova trỏ tới [Manganova.storekit](../ios/Manganova/Manganova.storekit), có đủ ba gói. Mở `ios/Manganova.xcworkspace` trong Xcode và bấm Run: mua, gia hạn, huỷ và hoàn tiền đều thử được trong **Debug → StoreKit → Manage Transactions**. File này chỉ dùng khi chạy từ Xcode. Bản TestFlight và App Store dùng sản phẩm thật.

Trước khi nộp bản có subscription:

1. Ký Paid Apps Agreement, điền ngân hàng và thuế trong App Store Connect.
2. Tạo group và ba gói đúng id ở bảng trên, kèm tên hiển thị, mô tả và ảnh chụp màn mua.
3. Gắn ba gói vào phiên bản app khi gửi duyệt. Lần đầu, Apple duyệt subscription cùng với app.
4. Thêm liên kết Điều khoản sử dụng (EULA) vào mô tả App Store.

## Ký app

Keystore `android/app/manganova-upload.keystore` nằm trong repo public theo quyết định của chủ dự án. Mật khẩu thì không bao giờ commit: nó chỉ nằm ở GitHub Secrets và trên máy phát triển. Ai có cả file lẫn mật khẩu là ký được bản nộp, nên lộ mật khẩu thì phải đổi khóa ngay.

```sh
keytool -genkeypair -v -storetype PKCS12 \
  -keystore ~/keys/manganova-upload.keystore \
  -alias manganova-upload -keyalg RSA -keysize 2048 -validity 10000
```

Mất upload key thì phải xin Google đặt lại, còn lộ thì phải đổi.

`.gitignore` phải có `*.keystore`, `*.jks`, `keystore.properties`, chỉ trừ hai file keystore của `android/app/`.

`android/app/build.gradle` đọc từ biến môi trường `MANGANOVA_KEYSTORE`, `MANGANOVA_KEYSTORE_PASSWORD`, `MANGANOVA_KEY_ALIAS`, `MANGANOVA_KEY_PASSWORD`, hoặc từ `android/keystore.properties` khi build tại máy. Khi chưa có khóa, `assembleRelease` và `bundleRelease` dừng ngay với thông báo lỗi, để không ai lỡ nộp một bản ký bằng debug key. Muốn build bản release ký bằng debug key để thử thì thêm `-PallowDebugSigning=true`, ví dụ `./gradlew assembleRelease -PallowDebugSigning=true`. Play từ chối bản đó.

Trên CI, keystore lấy từ [GitHub Secrets](#github-secrets). Bật Play App Signing khi tải bản đầu tiên lên Play Console.

## Điều kiện phát hành

- [ ] Đi trọn luồng trên máy thật bằng bản release đã bật R8.
- [ ] Nhập được mọi file `.mangaka` từ giai đoạn 0.
- [ ] PDF, ZIP PNG, CBZ, ảnh dài, `.manganova` đều đúng, gồm cả truyện A5.
- [ ] Truyện 300 trang mở, cuộn, xuất được, không tràn bộ nhớ.
- [ ] Mọi màn dùng được bằng TalkBack, trừ phần vẽ trên Canvas.
- [ ] Mọi control đạt 48dp, test tương phản qua.
- [ ] Không còn mã màu, `ToastAndroid`, `Alert` trong `src/features`.
- [ ] GC đã chạy thật trên dữ liệu thử mà không mất gì.
- [ ] Đã xong các việc ở [bảng cần quyết](01-tong-quan.md#việc-bạn-cần-quyết-hoặc-tự-làm).

## Google Play

Tài sản nộp store nằm ở [google-play/](google-play/README.md). Làm theo từng ô ở [huong-dan-dien.html](google-play/huong-dan-dien.html). Website và chính sách quyền riêng tư ở [13-website.md](13-website.md).

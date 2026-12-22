# static 说明

本目录收集《论坛坞》对外使用的静态素材，来源为主工程的 `docs/assets/` 与
`store/ios/creative/margin-matrix/`。更新时请从主工程重新生成并整目录替换，
不要手工修改成图。

## 图标与启动图（`icon/`）

从主工程 `docs/assets/` 原样复制：

- `app-icon-1024.png`：1024×1024 正式图标主图。
- `app-icon-512.png`、`app-icon-512-small.png`、`app-icon-216.png`：商店上传用图标。
  其中 `app-icon-216.png` 是华为应用市场口径；`app-icon-512-small.png` 是受体积上限
  限制时的索引色压缩版。
- `app-icon-28.png`、`app-icon-100.png`、`app-icon-108.png`：界面与文档里的小尺寸图标。
- `app-icon-flat-360.png`、`app-icon-layered-360.png`：扁平 / 分层图标预览图。
- `app-icon-test-1024.png`、`app-icon-test-360.png`：开发包、测试包使用的测试图标。
- `start-window-1088x1920.jpg`：增强启动页的竖版启动图原图。

各文件的尺寸、生成链路与配置位置见主工程 `docs/ICON.md`。

## App Store 创意素材（`header/`、`search/`、`universal/`）

对应 App Store Connect「标题和搜索结果」的创意素材。三个目录使用同一套画面，只按
App Store 的用途分成三个前缀：

- `header`：产品页面标题（Product Page Header）；
- `search`：搜索结果（Search Results）；
- `universal`：两处共用的通用素材。

每个目录各有 8 张 PNG，文件名为 `<prefix>-<宽>x<高>-<边距>.png`，
覆盖 4 种分辨率 × 2 档边距：

| 分辨率 | 比例 |
|--|--|
| 5244 × 2950 | 16:9 |
| 3840 × 2560 | 3:2 |
| 1920 × 1280 | 3:2 |
| 3840 × 1646 | 21:9 |

- `1x`：当前版图片的边距。
- `2x`：以 1x 四边中最小的留白 `m` 为基准，将内容等比缩小并居中，使四边留白
  至少为 `2m`（最紧的方向正好 `2m`，另一方向略大）。它不是把 1x 的每条边都简单
  翻倍。
- 同分辨率下，三个前缀共用同一画面。
- 三组图片均为 PNG、RGB，不带 Alpha 通道。

截图来源：**iPhone 11 物理手机**（828×1792），话题分类 **Forum Dock 论坛坞**，
话题 ID **1412**。素材未使用背景图；按主工程当前的选择，内容铺满画布，未按 Apple
的 Art Safe Area 再缩一层；上传前请在 App Store Connect 的预览中确认裁切效果。

> 注意：这是素材尺寸矩阵，不代表每个 App Store 槽位都接受全部四个分辨率。
> 例如产品页面标题位接受 3840×1646（21:9）和通用 5244×2950（16:9）；搜索结果位
> 接受 5244×2950、3840×2560 和 1920×1280。上传时以 App Store Connect 界面为准。

### 重新生成

在主工程根目录运行：

```bash
make store-creative
```

然后把 `store/ios/creative/margin-matrix/{header,search,universal}` 三个目录复制到
本仓库的 `static/`，把 `docs/assets/` 复制到 `static/icon/`。总览与清单
（`margin-matrix/overview.jpg`、`margin-matrix/manifest.json`）保留在主工程，未随
这三个目录复制。

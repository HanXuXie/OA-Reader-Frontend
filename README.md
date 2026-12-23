# OA-Reader Frontend

OA-Reader（智能校园 OA 助手）的前端 UI 仓库，包含 **React Native App** 与 **Web 前端**，两者共用同一套代码（Expo 54 + Expo Router）。

后端仓库在 Gitea：`UnSelf/OA-Reader`（私有）。前后端各自打 tag 发布，互不依赖。

## 目录

```
app/            # Expo Router 页面
components/     # 可复用组件
hooks/          # 数据与状态 hooks
services/       # API 调用
storage/        # 本地存储封装
notifications/  # 通知相关
android/        # Expo prebuild 生成的 Android 原生工程（已入库）
docker/         # Web 镜像构建（nginx 配置 + Dockerfile）
.github/workflows/release.yml   # tag 发布：APK + Web 镜像
```

## 本地开发

```bash
npm install
cp .env.example .env    # 设置 EXPO_PUBLIC_API_BASE_URL
npm start               # 开发服务器
npm run web             # Web
npm run android         # Android（需要本机 Android SDK）
npm run lint
```

## 环境变量

| 变量 | 说明 |
|---|---|
| `EXPO_PUBLIC_API_BASE_URL` | 后端地址，含 `/api`，如 `https://oa-reader-backend.unself.cn/api`。构建时注入，改地址必须重新构建 |

- Web 与 App 都在构建时读取该变量；GitHub 仓库 Variable `EXPO_PUBLIC_API_BASE_URL` 可覆盖，未设置时默认生产地址

## 发布

推 `v*` tag 触发 `.github/workflows/release.yml`，同时产出：

1. **Android APK**：Gradle `assembleRelease`，按 ABI 拆分为 `arm64-v8a` / `armeabi-v7a` 两个包，上传到 GitHub Release 与 Actions artifact
2. **Web 镜像**：构建 `dist` 后用 nginx 打包，推送到 `git.unself.cn/unself/oa-reader-web:<tag>` 与 `:latest`，由 Arcane 自动更新 Swarm 栈

### GitHub Secrets（发布前配置）

| Secret | 说明 |
|---|---|
| `KEYSTORE_BASE64` | Android 签名 keystore 文件内容的 base64 |
| `KEYSTORE_PASSWORD` | keystore 密码 |
| `KEY_ALIAS` | 签名密钥别名 |
| `KEY_PASSWORD` | 密钥密码 |
| `REGISTRY_USER` | Gitea 镜像仓库用户名（默认 `UnSelf`） |
| `REGISTRY_TOKEN` | Gitea 镜像仓库令牌（package 写权限） |

### 版本号

- `versionName` 取 tag（去掉前缀 `v`）
- `versionCode` 取 GitHub Actions run 号，自动递增

## 体积优化

`android/app/build.gradle` 已配置：

- 只打 arm64-v8a / armeabi-v7a 两个 ABI（`splits.abi`）
- release 开启 `minifyEnabled` 与 `shrinkResources`
- `gradle.properties` 中 `expo.useLegacyPackaging=true`（压缩原生库）

## 许可证

MIT，见 [LICENSE](LICENSE)。

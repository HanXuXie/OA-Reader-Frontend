# AGENTS.md

本仓库是 OA-Reader 的前端 UI 仓库（React Native App + Web，Expo 54），后端在 Gitea 仓库 `UnSelf/OA-Reader`。

## TOP RULES
must reply in chinese
have to use superpower
must use TDD(REG)
优先复用项目中已有的组件
如果存在多个方案优先输出未来技术债最少的方案
always show me some of plan, and recommand me a plan whitch has lower tech-debt plan
spec 文档统一放在 docs/ 目录，不要使用 superpowers/ 子目录
git commit 不要加 Co-Authored-By 签名

## 常用命令
```bash
npm install
npm start            # 开发服务器
npm run web          # Web 开发
npm run android      # Android 开发（需本机 Android SDK）
npm run lint
npm run build:web    # 导出 Web 静态站点
```

## 发布
- 推 `v*` tag 触发 GitHub Actions：构建 Android APK（上传 GitHub Release）+ 构建 Web 镜像推送到 Gitea 镜像仓库
- 后端单独在本仓库之外发布，两边 tag 独立
- 原生工程 `android/` 已入库，直接改 Gradle 配置；不要删掉 `android/` 再靠 CI 现场 prebuild

## 关键约定
- API 地址走 `EXPO_PUBLIC_API_BASE_URL`，构建时注入；不要在代码里写死
- 签名 keystore 与仓库 token 只存 GitHub Secrets，不进仓库
- Android 只保留 arm64-v8a 与 armeabi-v7a；release 开启混淆与资源裁剪以控制包体积

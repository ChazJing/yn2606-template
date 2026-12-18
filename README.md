# 三幕节庆网站 · 公开学习模板

本仓库是独立的干净模板，不含真实班级照片、原背景音乐、投稿数据库、服务器配置、私钥、真实密码或原项目 Git 历史。默认显示示例班级和 2027 年主题，供学习借鉴。可下载或 Fork 到自己的仓库修改，不会因此获得本仓库的写入权限。

## 先选部署方式

- **只有 GitHub（静态版）**：Fork 本仓库，在自己的仓库 Settings → Pages 选择 GitHub Actions。在 Actions 中启用并运行 **Deploy static celebration website to GitHub Pages**。无需服务器。静态版从 `web/data/newyear.json`、`web/data/tree.json` 读取示例祝福；可将有权公开的图片放入 `web/media/`，数据中的 `url` 写作 `./media/filename.jpg`。在 GitHub 网页编辑内容并重新运行部署工作流。访问者不能实时上传或修改共享数据，页面不显示上传/管理入口。
- **完整互动版**：Node.js 24+、Git、Docker 和 Docker Compose。克隆自己的仓库，复制 `.env.example` 到 `.env`，设置不同的上传口令、12 字符以上的独立管理员密码，执行 `docker compose up -d --build`。服务默认仅绑定 127.0.0.1:8080；通过自己的 HTTPS 反向代理向访客提供访问。使用独立持久化卷保存新年和圣诞树的 SQLite 数据库、照片；不需要额外的数据库服务。

## 开发与构建

```sh
npm run build
npm test
# 本地动态测试；密码仅用于本机测试
UPLOAD_PASSWORD='test-only' ADMIN_PASSWORD='replace-with-strong-admin' npm start
# 纯静态输出
STATIC_SITE=1 npm run build
```

输出为 `public/`。脚本会取得上游固定提交 `88eda728a331e36deafcd5948e81aeb0ee06e4bd`，也可通过 `UPSTREAM_DIR` 指定相同提交的本地源码。Node.js 24+、Git，无必需 npm 第三方依赖。

## 修改内容

- `web/index.html`：页面文案、标题、署名、致谢等；`web/site.css`：样式和响应式布局；`web/site.js`：页面、烟花、照片墙、投稿、管理和静态数据读取。
- `src/`：粒子圣诞树主题及 WebGL 构建补丁，`scripts/`：生成静态资源的构建过程。
- `server/index.mjs`：动态 API、登录、SQLite、审核、上传与排序。默认 `REQUIRE_APPROVAL=0` 是即时发布；设为 1 可先审后发。重复祝福按条独立保存，50 字限制。上传时网页自动缩放编码图片，后端保留请求保护上限。请只发布已获同意的照片。
- `content/media/music.m4a`：可选授权音乐；默认不附带歌曲并隐藏音乐控制。自行添加合法音乐时明确修改致谢，验证文件可在构建环境访问。此目录默认被 Git 忽略，公开前需确认分发权利。
- `web/data/` 是静态模式示例内容；动态版从 API 获取正式数据，无需把真实投稿放进 Git。
- 日后更新 Docker，保留卷；不要执行 `docker compose down -v`。只在实际的 HTTPS 反向代理覆盖 `X-Real-IP` 时设置 `TRUST_PROXY=1`。已发布照片可被知道网站地址的访客查看。不要把管理员口令、PAT、SSH 私钥、真实班级资料提交 GitHub。

若 Docker Hub 在部署服务器无法访问，可在 GitHub Actions 下载 **Build yn2606 server image** 生成的镜像压缩包和 SHA256 校验文件。传到服务器后校验、`docker load -i yn2606-website-amd64.tar.gz`，再在 Compose 文件目录执行 `docker compose -p yn2606 up -d --no-build --pull never`。始终保持相同项目名和数据卷名称。

## 致谢及许可

- 原 WebGL 圣诞树与交互：十月（[Octy-10/xmas](https://github.com/Octy-10/xmas)），原 MIT 许可及版权声明保留于 LICENSE。
- 彩纸光标：React Bits Pro · Celebration Cursor 提供设计灵感，代码为独立实现，未分发 Pro 组件。
- 手势识别：MediaPipe Tasks Vision / Hand Landmarker，Apache License 2.0。Archivo、Long Cang、Noto Sans SC、Pinyon Script 字体遵循 SIL Open Font License 1.1；原许可文件见 licenses/。
- 图片、音频、投稿及第三方内容有各自权利；所有公开素材必须经授权。请保留源代码及第三方许可声明。

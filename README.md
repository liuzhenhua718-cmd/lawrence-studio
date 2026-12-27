# Lawrence — Studio

个人作品集与创意技术实验室（零构建步骤、纯静态 HTML / CSS / ES Modules，支持中/英双语与浅/深双模切换）。

## 目录结构

- `index.html` / `styles.css` / `app.js`：主站页面与交互逻辑
- `data/works.js`：作品、实验、技能资产、双语提示词与个人社交链接配置
- `works/cabin/`：`MICROCOSM · 私人飞机舷窗版` 独立静态副本
- `works/microcosm-gallery/`：`MICROCOSM · 纯白画廊版` 独立静态副本
- `works/gallery/`：`ORIENTAL SCROLL · 东方纸上画卷` 独立静态副本
- `works/lamp-of-stars/`：`A LAMP FULL OF STARS · 一盏装着宇宙的灯` 单文件交互艺术装置
- `works/record-of-tides/`：`A RECORD OF TIDES · 潮汐唱片` 单文件 WebGL2 3D 潮汐黑胶艺术装置
- `works/ukiyo/`：`UKIYO · 一窗浮世` 黑漆和室圆窗与四个纯代码 2.5D 浮世绘交互世界
- `works/borrowed-light/`：`THE BORROWED LIGHT · 借光的月亮` 单文件 3D 神话立体书与日全食宇宙装置
- `works/midnight-enigma/`：`MIDNIGHT ENIGMA · 午夜迷踪` 四幕 1936 Dark Deco 空间重建侦探交互电影
- `works/midnight-express/`：`MIDNIGHT EXPRESS · 零点特快` 四幕 1936 Dark Deco 时间操控交互电影（第二章）
- `works/sunken-bell/`：`COSMOGRAPHIA V · 沉钟` 单文件机械天文钟罩、月汐港城与哥特中殿交互艺术装置
- `assets/`：封面图与实录视频（`microcosm-showcase-30s.mp4`、`lamp-of-stars-showcase.mp4`、`oriental-scroll-showcase.mp4`、`record-of-tides-showcase.mp4`、`ukiyo-showcase.mp4`、`borrowed-light-showcase.mp4`、`midnight-enigma-showcase.mp4`、`midnight-express-showcase.mp4`、`sunken-bell-showcase.mp4`）

## 本地预览

```bash
python3 -c "import http.server; http.server.test(HandlerClass=http.server.SimpleHTTPRequestHandler, ServerClass=http.server.ThreadingHTTPServer, port=4182, bind='127.0.0.1')"
```

访问 `http://127.0.0.1:4182/`。

## 部署上线（推荐方式）

本项目无需 `npm install` 或打包构建，直接托管整个目录即可：

1. **GitHub Pages（免费、最稳）**
   - 在 GitHub 新建仓库，将本目录推送到 `main` 分支。
   - 打开仓库 `Settings -> Pages -> Build and deployment`，Source 选择 `Deploy from a branch`，分支选 `main` / `/ (root)`，保存即可获得 `https://<你的用户名>.github.io/<仓库名>/`。
2. **Cloudflare Pages / Vercel（国内访问更友好，支持一键绑定自定义域名）**
   - 导入 GitHub 仓库，Framework Preset 选 `None / Other`，Build Command 留空，Output Directory 填 `.`（根目录），直接部署。

## 上线前自检清单

- 在 `data/works.js` 中补全 `contacts` 里的 `GitHub`、`小红书 / VibeCoding大赏`、`Email` 链接。
- 确认 `works/cabin/` 与 `works/gallery/` 为真实文件目录（非软链接），静态托管即可直接访问。

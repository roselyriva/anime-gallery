# Anime Gallery

一个纯静态动漫截图记录网站，入口是 `index.html`。项目不依赖后端服务、远程 API 或构建工具，数据保存在当前浏览器的 `localStorage` 中，可以直接部署到 GitHub Pages。

## 本地预览

直接双击 `index.html` 即可打开，也可以把项目目录作为任意静态站点目录发布。

## 文件结构

```text
.
├── index.html
├── css/
│   └── style.css
└── js/
    └── app.js
```

## GitHub Pages 部署步骤

1. 将项目推送到 GitHub 仓库。
2. 打开仓库页面，进入 `Settings`。
3. 在左侧选择 `Pages`。
4. `Build and deployment` 的 `Source` 选择 `Deploy from a branch`。
5. `Branch` 选择 `main`，目录选择 `/ (root)`。
6. 点击 `Save`。
7. 等待 GitHub Pages 构建完成后，访问页面中显示的站点地址。

## 注意

- 所有资源都使用相对路径，例如 `./css/style.css` 和 `./js/app.js`。
- 本项目没有本地服务或远程 API 依赖。
- 浏览器本地数据不会跨设备同步；清除浏览器站点数据后，记录也会被清除。

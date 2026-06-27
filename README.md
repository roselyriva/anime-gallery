# Anime Gallery

一个动漫截图记录网站，入口是 `index.html`。项目已接入 Supabase Client，当前业务数据仍保存在浏览器 `localStorage` 中，后续可以逐步切换到 Supabase Auth、Database 和 Storage。

## 本地预览

安装依赖：

```powershell
npm install
```

复制环境变量模板：

```powershell
Copy-Item .env.example .env.local
```

填写 `.env.local`：

```text
VITE_SUPABASE_URL=https://你的项目.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=你的 publishable key
```

启动开发服务：

```powershell
npm run dev
```

构建静态文件：

```powershell
npm run build
```

## 文件结构

```text
.
├── index.html
├── package.json
├── vite.config.js
├── css/
│   └── style.css
└── js/
    ├── app.js
    └── supabaseClient.js
```

## GitHub Pages 部署步骤

1. 将项目推送到 GitHub 仓库。
2. 打开仓库页面，进入 `Settings`。
3. 在左侧选择 `Secrets and variables` -> `Actions` -> `Variables`。
4. 新增仓库变量 `VITE_SUPABASE_URL`。
5. 新增仓库变量 `VITE_SUPABASE_PUBLISHABLE_KEY`。
6. 进入 `Settings` -> `Pages`。
7. `Build and deployment` 的 `Source` 选择 `GitHub Actions`。
8. 推送到 `main` 后，等待 `Deploy GitHub Pages` workflow 完成。

## 注意

- Supabase Publishable Key 可以用于前端；不要在前端或 GitHub 仓库中保存 service role key、JWT secret、数据库密码等 Secret Key。
- `.env.local` 只用于本地开发，已被 `.gitignore` 忽略。
- 生产部署时由 GitHub Actions 注入 `VITE_SUPABASE_URL` 和 `VITE_SUPABASE_PUBLISHABLE_KEY`。
- 浏览器本地数据不会跨设备同步；清除浏览器站点数据后，记录也会被清除。

## Supabase 后台配置

当前项目只创建并导出了可复用的 Supabase Client。要把现有功能真正迁移到 Supabase，还需要在后台配置：

1. Authentication：启用 Email 登录，配置 Site URL 和 Redirect URLs。
2. Database：创建截图记录、点赞、评论等表，并开启 Row Level Security。
3. Policies：为每张表编写 RLS policy，限制用户只能修改自己的数据。
4. Storage：创建用于保存截图图片的 bucket，并配置上传和读取策略。
5. CORS/URL：确认生产站点地址已加入允许的认证重定向地址。

# 公司金融课程资料站

基于 React、TypeScript、Vite 与 markdown-it 的静态课程网站。课程原文保留在仓库根目录的 `README.md`、`homework/` 与 `cases/` 中，启动或构建时自动同步到 `public/content/`。

## 本地运行

```bash
npm install
npm run dev
```

可通过 `npm run dev -- --port 7100` 指定端口。

## 构建

```bash
npm run build
```

构建产物位于 `dist/`。仓库根目录的 GitHub Actions 工作流会自动构建并部署到 GitHub Pages。

## 内容维护

修改仓库根目录中的课程 Markdown 或原始附件，无需改动网站代码。作业标题、截止日期和案例展示日期在 `src/data/course.ts` 中维护。

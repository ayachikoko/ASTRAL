# ASTRAL · 迷你 CPU 模拟器 V0.1

在浏览器里编辑、执行简易汇编程序，观察寄存器和内存。应用完全在客户端运行。

## 本地启动

本机使用 Node.js 24 和 npm 11。在项目目录执行以下命令，打开终端显示的本地地址。

```sh
npm ci
npm run dev
```

已安装依赖时只需执行 `npm run dev`。使用 `npm test` 运行 Vitest，使用 `npm run build` 做类型检查并构建静态文件。构建产物在 `dist/`，资源路径相对于入口，支持 GitHub Pages 的项目子目录。可用 `npm run preview` 本地预览构建产物。

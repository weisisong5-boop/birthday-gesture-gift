# 生日祝福互动网站

轻触或点击「点燃蜡烛」，授权麦克风，然后吹灭蜡烛。烟花结束前后可查看生日信笺。麦克风不可用时，可点击「熄灭蜡烛」继续。

这是一个纯静态网站，使用原生 HTML、CSS、JavaScript、Canvas 2D 和 Web Audio API。无需安装依赖或连接摄像头。

## 本地预览

在项目目录运行 `python -m http.server 8080`，然后打开 `http://localhost:8080`。线上请使用 HTTPS，以便浏览器请求麦克风权限。

## 修改祝福

编辑 `config.js` 中的 `blessing`，即可设置收件人、生日日期（YYYY-MM-DD）、标题、正文和署名。`config.example.js` 提供参考配置。发布静态站时需要包含 `config.js`，文件中的祝福内容会随站点公开。

## 上游项目与许可证

基于 [Uynaity/birthday-gesture-site](https://github.com/Uynaity/birthday-gesture-site) 修改。上游 README 标注许可证为 MIT。

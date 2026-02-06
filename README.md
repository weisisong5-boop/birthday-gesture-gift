# 🎂 生日祝福手势交互网站

一个通过摄像头手势和麦克风吹气来互动的生日祝福网页。用手指"点燃"蛋糕上的蜡烛，许个愿，然后吹灭它——触发满屏烟花和定制祝福语。

纯前端实现，无需后端，打开即用。

**在线 Demo**：[https://wxp-birthday.vercel.app/](https://wxp-birthday.vercel.app/)

> ⚠️ **注意**：本网站需要 **摄像头**（手势识别）和 **麦克风**（吹气检测）权限才能正常运行，请在浏览器弹窗中点击"允许"。

## 体验流程

1. 打开网页，授权摄像头和麦克风
2. 做出 **捏合🤏** 手势，将手指移向蜡烛点燃火焰
3. 闭眼许个愿，对着屏幕 **吹气💨**
4. 蜡烛熄灭，烟花绽放，祝福语浮现

## 技术栈

| 技术 | 用途 |
|------|------|
| **MediaPipe Hands** | 实时手势识别（21 个手部关键点） |
| **Web Audio API** | 麦克风吹气检测 |
| **Canvas 2D** | 蛋糕绘制、火焰粒子、烟花特效 |
| **原生 HTML/CSS/JS** | 零框架依赖，开箱即用 |

## 项目结构

```
├── index.html            # 页面入口
├── style.css             # 样式（极光背景、霓虹文字、响应式适配）
├── script.js             # 主逻辑（手势检测、吹气检测、粒子系统、游戏状态机）
├── config.js             # 个人配置（已 gitignore，不会提交）
├── config.example.js     # 配置模板（公开参考）
└── cake.png              # 蛋糕图片
```

## 快速开始

### 1. 克隆项目

```bash
git clone https://github.com/Uynaity/birthday-gesture-site.git

cd birthday-gesture-site
```

### 2. 创建配置文件

```bash
cp config.example.js config.js
```

### 3. 编辑配置

打开 `config.js`，填入你的祝福内容：

```js
const SITE_CONFIG = {
    siteTitle: 'XX生日快乐',           // 浏览器标签页标题
    siteDescription: 'A birthday surprise', // 网站描述
    blessingTitle: '祝你生日快乐',       // 吹灭蜡烛后的主标题
    blessingSubtitle: '新的一岁，愿你一切顺利！', // 副标题
    cakeImageSrc: 'cake.png',           // 蛋糕图片（可换成自己的）
    // ...更多配置见文件内注释
};
```

### 4. 运行

直接用浏览器打开 `index.html` 即可，或使用任意静态服务器：

```bash
# 方式一：Python
python3 -m http.server 8080

# 方式二：Node.js
npx serve .

# 方式三：VS Code Live Server 插件
```

然后访问 `http://localhost:8080`。

> **注意**：摄像头和麦克风需要 HTTPS 或 localhost 环境才能正常工作。

## 配置说明

`config.js` 中的 `SITE_CONFIG` 分为三个部分：

### 个人信息（必填）

| 配置项 | 说明 | 示例 |
|--------|------|------|
| `siteTitle` | 浏览器标签页标题 | `'小明生日快乐'` |
| `siteDescription` | 网站描述（分享预览） | `'A birthday surprise'` |
| `blessingTitle` | 祝福语主标题 | `'生日快乐'` |
| `blessingSubtitle` | 祝福语副标题 | `'愿你每天都开心！'` |
| `cakeImageSrc` | 蛋糕图片路径 | `'cake.png'` 或图片 URL |

### 操作文案（可选）

可自定义各阶段的提示文字，不填则使用默认值：

```js
instructions: {
    loading: '正在初始化摄像头...',
    ready: '准备好了吗？做出【捏合🤏】手势去点燃蜡烛',
    lit: '闭眼许个愿吧，然后对着屏幕【吹气💨】熄灭蜡烛',
    blowHint: '💨 吹气熄灭',
    cameraError: '摄像头启动失败，请检查权限',
}
```

### 特效参数（可选）

可微调手势灵敏度、粒子数量、烟花效果等，适合不同设备性能的调优：

| 配置项 | 默认值 | 说明 |
|--------|--------|------|
| `lerpFactor` | `0.15` | 光标平滑系数（越小越滑） |
| `pinchThreshold` | `0.06` | 捏合判定阈值 |
| `igniteDistance` | `80` | 点火触发距离（px） |
| `blowVolumeThreshold` | `35` | 吹气音量阈值 (0-100) |
| `maxParticlesDesktop` | `200` | 桌面端最大粒子数 |
| `fireworkCountDesktop` | `15` | 桌面端烟花数量 |

完整参数列表见 `config.example.js`。

## 部署

本项目为纯静态网站，可部署到任何静态托管平台：

- **Vercel**：`vercel deploy`
- **GitHub Pages**：推送到 `gh-pages` 分支
- **Netlify**：拖拽上传或关联仓库

部署时记得在服务器上创建 `config.js`，或通过环境变量 / CI 脚本在构建时生成。


## 许可证

MIT

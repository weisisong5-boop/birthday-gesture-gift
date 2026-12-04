/**
 * 生日祝福网站 - 配置文件模板
 * 
 * 使用方法：
 * 1. 复制此文件并重命名为 config.js
 *    cp config.example.js config.js
 * 2. 修改下方配置为你自己的祝福内容
 * 3. 用浏览器打开 index.html 即可预览效果
 * 
 * 注意：config.js 已被 .gitignore 忽略，你的个人信息不会被提交到仓库。
 */

const SITE_CONFIG = {

    // =========================================================================
    // 个人信息 & 祝福内容（必填）
    // =========================================================================

    // 网站标题（浏览器标签页显示）
    siteTitle: '生日快乐',

    // 网站描述（SEO / 分享预览）
    siteDescription: '一份送给朋友的生日祝福',

    // 生日卡片。日期格式为 YYYY-MM-DD，正文用 \n\n 分段。
    blessing: {
        recipient: '亲爱的朋友',
        birthdayDate: '2026-12-05',
        title: '生日快乐',
        message: '愿新的一岁，忙碌时有余裕，闲下来也能安心享受自己的时间。\n\n愿你常遇到值得期待的小事，也有勇气去做那些想了很久的事。',
        signature: '你的朋友',
    },

    // 蛋糕图片路径（支持相对路径或 URL）
    cakeImageSrc: 'cake.png',

    // =========================================================================
    // 操作提示文案（可选，以下为默认值）
    // =========================================================================

    instructions: {
        // 初始化中提示
        loading: '正在初始化摄像头...',
        // 就绪后提示
        ready: '准备好了吗？做出【捏合🤏】手势去点燃蜡烛',
        // 蜡烛点燃后提示
        lit: '闭眼许个愿吧，然后对着屏幕【吹气💨】熄灭蜡烛',
        // 吹气进度条旁提示
        blowHint: '💨 吹气熄灭',
        // 摄像头启动失败提示
        cameraError: '摄像头启动失败，请检查权限',
    },

    // =========================================================================
    // 特效参数（可选，一般不需要修改）
    // =========================================================================

    effects: {
        // --- 手势检测 ---
        lerpFactor: 0.15,           // 光标平滑系数（越小越滑，越大越跟手）
        pinchThreshold: 0.06,       // 捏合判定阈值
        palmOpenThreshold: 0.15,    // 手掌张开判定阈值

        // --- 交互距离 ---
        igniteDistance: 80,         // 点火触发距离（像素）

        // --- 吹气检测 ---
        blowVolumeThreshold: 35,    // 吹气音量阈值 (0-100)
        blowSpeed: 0.08,            // 每帧有效吹气增加的进度
        blowRecoverySpeed: 0.02,    // 停止吹气时进度恢复速度

        // --- 粒子系统 ---
        maxParticlesMobile: 80,     // 手机端最大粒子数
        maxParticlesDesktop: 200,   // 桌面端最大粒子数

        // --- 烟花效果 ---
        fireworkCountMobile: 8,     // 手机端烟花数量
        fireworkCountDesktop: 15,   // 桌面端烟花数量
        fireworkIntervalMobile: 400,  // 手机端烟花间隔（毫秒）
        fireworkIntervalDesktop: 300, // 桌面端烟花间隔（毫秒）
        fireworkParticlesMobile: 30,  // 手机端单次烟花粒子数
        fireworkParticlesDesktop: 60, // 桌面端单次烟花粒子数

        // --- 蛋糕布局 ---
        cakeHeightRatioMobile: 0.33,  // 手机端蛋糕高度占比
        cakeHeightRatioDesktop: 0.45, // 桌面端蛋糕高度占比
        cakeTopRatioMobile: 0.35,     // 手机端蛋糕顶部位置
        cakeTopRatioDesktop: 0.30,    // 桌面端蛋糕顶部位置

        // --- 摄像头分辨率 ---
        cameraWidthMobile: 480,
        cameraHeightMobile: 360,
        cameraWidthDesktop: 640,
        cameraHeightDesktop: 480,

        // --- MediaPipe ---
        modelComplexity: 1,
        minDetectionConfidence: 0.6,
        minTrackingConfidence: 0.6,
        minDetectionConfidenceMobile: 0.5,
        minTrackingConfidenceMobile: 0.5,
    },
};

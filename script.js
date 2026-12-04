/**
 * 生日祝福手势交互网站
 * 功能：通过摄像头手势点燃蜡烛，吹气熄灭后触发庆祝动画
 * 
 * 代码结构：
 * 1. 配置常量
 * 2. DOM 元素引用
 * 3. 全局状态管理
 * 4. 工具函数
 * 5. Particle 粒子类
 * 6. 音频模块（麦克风吹气检测）
 * 7. 画布模块（蛋糕绘制、尺寸计算）
 * 8. 手势检测模块
 * 9. 游戏逻辑模块
 * 10. 渲染模块
 * 11. MediaPipe 初始化
 * 12. 应用启动
 */

'use strict';

// =============================================================================
// 1. 配置常量（从 config.js 中的 SITE_CONFIG 读取，合并默认值）
// =============================================================================

// 检查配置文件是否加载
if (typeof SITE_CONFIG === 'undefined') {
    console.error(
        '配置文件未加载！请复制 config.example.js 为 config.js 并填写你的配置。\n' +
        '  cp config.example.js config.js'
    );
}

// 安全读取配置（兼容配置文件缺失的情况）
const _cfg = (typeof SITE_CONFIG !== 'undefined') ? SITE_CONFIG : {};
const _effects = _cfg.effects || {};
const _instructions = _cfg.instructions || {};

const CONFIG = {
    // 手势检测
    lerpFactor: _effects.lerpFactor ?? 0.15,
    pinchThreshold: _effects.pinchThreshold ?? 0.06,
    palmOpenThreshold: _effects.palmOpenThreshold ?? 0.15,

    // 交互距离
    igniteDistance: _effects.igniteDistance ?? 80,

    // 吹气检测
    blowVolumeThreshold: _effects.blowVolumeThreshold ?? 35,
    blowSpeed: _effects.blowSpeed ?? 0.08,
    blowRecoverySpeed: _effects.blowRecoverySpeed ?? 0.02,

    // 粒子系统
    maxParticlesMobile: _effects.maxParticlesMobile ?? 80,
    maxParticlesDesktop: _effects.maxParticlesDesktop ?? 200,

    // 烟花效果
    fireworkCountMobile: _effects.fireworkCountMobile ?? 8,
    fireworkCountDesktop: _effects.fireworkCountDesktop ?? 15,
    fireworkIntervalMobile: _effects.fireworkIntervalMobile ?? 400,
    fireworkIntervalDesktop: _effects.fireworkIntervalDesktop ?? 300,
    fireworkParticlesMobile: _effects.fireworkParticlesMobile ?? 30,
    fireworkParticlesDesktop: _effects.fireworkParticlesDesktop ?? 60,

    // 蛋糕位置
    cakeHeightRatioMobile: _effects.cakeHeightRatioMobile ?? 0.33,
    cakeHeightRatioDesktop: _effects.cakeHeightRatioDesktop ?? 0.45,
    cakeTopRatioMobile: _effects.cakeTopRatioMobile ?? 0.35,
    cakeTopRatioDesktop: _effects.cakeTopRatioDesktop ?? 0.30,

    // 摄像头分辨率
    cameraWidthMobile: _effects.cameraWidthMobile ?? 480,
    cameraHeightMobile: _effects.cameraHeightMobile ?? 360,
    cameraWidthDesktop: _effects.cameraWidthDesktop ?? 640,
    cameraHeightDesktop: _effects.cameraHeightDesktop ?? 480,

    // MediaPipe
    modelComplexity: _effects.modelComplexity ?? 1,
    minDetectionConfidence: _effects.minDetectionConfidence ?? 0.6,
    minTrackingConfidence: _effects.minTrackingConfidence ?? 0.6,
    minDetectionConfidenceMobile: _effects.minDetectionConfidenceMobile ?? 0.5,
    minTrackingConfidenceMobile: _effects.minTrackingConfidenceMobile ?? 0.5,
};

// 提示文案配置
const TEXT = {
    loading: _instructions.loading ?? '正在初始化摄像头...',
    ready: _instructions.ready ?? '准备好了吗？做出【捏合🤏】手势去点燃蜡烛',
    lit: _instructions.lit ?? '闭眼许个愿吧，然后对着屏幕【吹气💨】熄灭蜡烛',
    blowHint: _instructions.blowHint ?? '💨 吹气熄灭',
    cameraError: _instructions.cameraError ?? '摄像头启动失败，请检查权限',
};

// =============================================================================
// 2. DOM 元素引用
// =============================================================================

const DOM = {
    video: document.querySelector('.input_video'),
    startCamera: document.getElementById('start-camera'),
    effectCanvas: document.getElementById('effect-canvas'),
    cakeCanvas: document.getElementById('cake-canvas'),
    instruction: document.getElementById('instruction'),
    blessingContainer: document.getElementById('blessing-container'),
};

// 获取 Canvas 上下文
const effectCtx = DOM.effectCanvas.getContext('2d');
const cakeCtx = DOM.cakeCanvas.getContext('2d');

// =============================================================================
// 3. 全局状态管理
// =============================================================================

const State = {
    // 游戏状态: INIT -> READY -> LIT -> CELEBRATING -> END
    gameState: 'INIT',

    // 画布尺寸
    canvasWidth: 0,
    canvasHeight: 0,

    // 设备检测
    isMobile: false,

    // 帧计数器（用于降低粒子创建频率）
    frameCount: 0,

    // 手势状态
    hand: {
        rawVisible: false,
        smoothX: 0,
        smoothY: 0,
        lastX: 0,
        lastY: 0,
        lastTime: 0,
        speed: 0,
        pinchDistance: 1,
        isPalmOpen: false,
    },

    // 蜡烛状态
    candle: {
        x: 0,
        y: 0,
        flameSize: 0,
        targetFlameSize: 0,
        smotherProgress: 0,  // 吹灭进度 0-1
    },

    // 蛋糕状态
    cake: {
        image: null,
        loaded: false,
        drawInfo: { x: 0, y: 0, width: 0, height: 0 },
        yOffset: 0,  // 庆祝时下移偏移量
    },

    // 音频状态
    audio: {
        context: null,
        analyser: null,
        microphone: null,
        initialized: false,
        currentVolume: 0,
    },

    // 粒子数组
    particles: [],
    fireworks: [],
};

// =============================================================================
// 4. 工具函数
// =============================================================================

/**
 * 线性插值
 * @param {number} start - 起始值
 * @param {number} end - 目标值
 * @param {number} amount - 插值系数 (0-1)
 * @returns {number} 插值结果
 */
function lerp(start, end, amount) {
    return (1 - amount) * start + amount * end;
}

/**
 * 检测是否为移动设备
 */
function detectMobile() {
    State.isMobile = window.innerWidth <= 768 || 
                     /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

/**
 * 设置真实视口高度 CSS 变量
 * 解决移动端浏览器地址栏导致 100vh 不准确的问题
 */
function setViewportHeight() {
    const vh = window.innerHeight * 0.01;
    document.documentElement.style.setProperty('--vh', `${vh}px`);
}

/**
 * 获取当前设备的最大粒子数限制
 */
function getMaxParticles() {
    return State.isMobile ? CONFIG.maxParticlesMobile : CONFIG.maxParticlesDesktop;
}

// =============================================================================
// 5. Particle 粒子类
// =============================================================================

class Particle {
    /**
     * @param {number} x - 初始 X 坐标
     * @param {number} y - 初始 Y 坐标
     * @param {'cursor'|'fire'|'firework'} type - 粒子类型
     */
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.type = type;
        this.life = 1.0;

        this._initByType();
    }

    /**
     * 根据粒子类型初始化属性
     */
    _initByType() {
        switch (this.type) {
            case 'cursor':
                this.vx = (Math.random() - 0.5) * 1;
                this.vy = (Math.random() - 0.5) * 1;
                this.size = Math.random() * 3 + 1;
                this.decay = 0.08;
                break;

            case 'fire':
                this.vx = (Math.random() - 0.5) * 2;
                this.vy = -Math.random() * 3 - 2; // 向上飘
                this.size = Math.random() * 10 + 5;
                this.decay = 0.04;
                break;

            case 'firework':
                const angle = Math.random() * Math.PI * 2;
                const speed = Math.random() * 6 + 2;
                this.vx = Math.cos(angle) * speed;
                this.vy = Math.sin(angle) * speed;
                this.size = Math.random() * 3 + 2;
                this.decay = 0.01 + Math.random() * 0.01;
                this.gravity = 0.15;
                // 随机 RGB 颜色
                this.colorRGB = [
                    Math.floor(Math.random() * 255),
                    Math.floor(Math.random() * 255),
                    Math.floor(Math.random() * 255),
                ].join(',');
                break;
        }
    }

    /**
     * 更新粒子状态
     */
    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.life -= this.decay;

        if (this.type === 'firework') {
            this.vy += this.gravity;
            this.vx *= 0.96; // 空气阻力
            this.vy *= 0.96;
        } else if (this.type === 'fire') {
            this.size *= 0.95; // 火焰粒子逐渐变小
            this.x += Math.sin(Date.now() / 100) * 0.5; // 摇曳效果
        }
    }

    /**
     * 绘制粒子
     * @param {CanvasRenderingContext2D} ctx - Canvas 上下文
     */
    draw(ctx) {
        ctx.beginPath();

        switch (this.type) {
            case 'cursor':
                ctx.fillStyle = `rgba(0, 243, 255, ${this.life * 0.8})`;
                break;

            case 'fire':
                // 火焰渐变：内黄外红
                const r = 255;
                const g = Math.floor(this.life * 200);
                ctx.fillStyle = `rgba(${r}, ${g}, 0, ${this.life})`;
                break;

            case 'firework':
                ctx.fillStyle = `rgba(${this.colorRGB}, ${this.life})`;
                break;
        }

        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
    }

    /**
     * 检查粒子是否已消亡
     */
    isDead() {
        return this.life <= 0;
    }
}

// =============================================================================
// 6. 音频模块（麦克风吹气检测）
// =============================================================================

const AudioModule = {
    /**
     * 初始化麦克风
     */
    async init() {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ 
                audio: true, 
                video: false 
            });

            State.audio.context = new (window.AudioContext || window.webkitAudioContext)();
            State.audio.analyser = State.audio.context.createAnalyser();
            State.audio.microphone = State.audio.context.createMediaStreamSource(stream);

            State.audio.analyser.fftSize = 256;
            State.audio.analyser.smoothingTimeConstant = 0.3;
            State.audio.microphone.connect(State.audio.analyser);

            State.audio.initialized = true;
            console.log('麦克风初始化成功');
        } catch (err) {
            console.error('麦克风初始化失败:', err);
            State.audio.initialized = false;
        }
    },

    /**
     * 获取当前音量 (0-100)
     */
    getVolume() {
        if (!State.audio.initialized || !State.audio.analyser) {
            return 0;
        }

        const dataArray = new Uint8Array(State.audio.analyser.frequencyBinCount);
        State.audio.analyser.getByteFrequencyData(dataArray);

        // 计算平均音量
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
        }
        const average = sum / dataArray.length;

        // 归一化到 0-100
        return Math.min(100, average * 1.5);
    },
};

// =============================================================================
// 7. 画布模块（蛋糕绘制、尺寸计算）
// =============================================================================

const CanvasModule = {
    /**
     * 加载蛋糕图片
     */
    loadCakeImage() {
        State.cake.image = new Image();
        State.cake.image.onload = () => {
            State.cake.loaded = true;
            this.updateCakeDrawInfo();
            this.updateCandlePosition();
        };
        State.cake.image.src = _cfg.cakeImageSrc || 'cake.png';
    },

    /**
     * 调整画布尺寸
     */
    resize() {
        DOM.effectCanvas.width = window.innerWidth;
        DOM.effectCanvas.height = window.innerHeight;
        DOM.cakeCanvas.width = window.innerWidth;
        DOM.cakeCanvas.height = window.innerHeight;

        State.canvasWidth = DOM.effectCanvas.width;
        State.canvasHeight = DOM.effectCanvas.height;

        this.updateCakeDrawInfo();
        this.updateCandlePosition();
    },

    /**
     * 计算蛋糕图片的绘制信息
     */
    updateCakeDrawInfo() {
        if (!State.cake.loaded || !State.canvasWidth) return;

        const heightRatio = State.isMobile 
            ? CONFIG.cakeHeightRatioMobile 
            : CONFIG.cakeHeightRatioDesktop;
        const topRatio = State.isMobile 
            ? CONFIG.cakeTopRatioMobile 
            : CONFIG.cakeTopRatioDesktop;

        const targetHeight = State.canvasHeight * heightRatio;
        const scale = targetHeight / State.cake.image.height;
        const drawWidth = State.cake.image.width * scale;
        const drawHeight = targetHeight;

        // 居中定位
        const drawX = (State.canvasWidth - drawWidth) / 2;
        const drawY = State.canvasHeight * topRatio;

        State.cake.drawInfo = {
            x: drawX,
            y: drawY,
            width: drawWidth,
            height: drawHeight,
        };
    },

    /**
     * 更新蜡烛位置（图片顶部中心）
     */
    updateCandlePosition() {
        if (!State.cake.loaded) return;

        State.candle.x = State.cake.drawInfo.x + State.cake.drawInfo.width / 2;
        State.candle.y = State.cake.drawInfo.y;
    },

    /**
     * 绘制蛋糕图片
     */
    drawCake() {
        if (!State.cake.loaded) return;

        cakeCtx.drawImage(
            State.cake.image,
            State.cake.drawInfo.x,
            State.cake.drawInfo.y + State.cake.yOffset,
            State.cake.drawInfo.width,
            State.cake.drawInfo.height
        );
    },
};

// =============================================================================
// 8. 手势检测模块
// =============================================================================

const GestureModule = {
    /**
     * 处理 MediaPipe 检测到的手部关键点
     * @param {Array} landmarks - 21 个手部关键点
     */
    detectGesture(landmarks) {
        // 获取关键点
        const indexTip = landmarks[8];   // 食指尖
        const thumbTip = landmarks[4];   // 拇指尖
        const middleTip = landmarks[12]; // 中指尖
        const pinkyTip = landmarks[20];  // 小指尖
        const wrist = landmarks[0];      // 手腕

        // 坐标映射（镜像翻转）
        const targetX = (1 - indexTip.x) * State.canvasWidth;
        const targetY = indexTip.y * State.canvasHeight;

        // 平滑处理
        if (!State.hand.rawVisible) {
            State.hand.smoothX = targetX;
            State.hand.smoothY = targetY;
        } else {
            State.hand.smoothX = lerp(State.hand.smoothX, targetX, CONFIG.lerpFactor);
            State.hand.smoothY = lerp(State.hand.smoothY, targetY, CONFIG.lerpFactor);
        }
        State.hand.rawVisible = true;

        // 计算捏合距离（拇指-食指）
        const dx = indexTip.x - thumbTip.x;
        const dy = indexTip.y - thumbTip.y;
        State.hand.pinchDistance = Math.sqrt(dx * dx + dy * dy);

        // 计算手掌张开程度
        const distIndex = Math.hypot(indexTip.x - wrist.x, indexTip.y - wrist.y);
        const distMiddle = Math.hypot(middleTip.x - wrist.x, middleTip.y - wrist.y);
        const distPinky = Math.hypot(pinkyTip.x - wrist.x, pinkyTip.y - wrist.y);
        const avgDist = (distIndex + distMiddle + distPinky) / 3;
        State.hand.isPalmOpen = avgDist > CONFIG.palmOpenThreshold;

        // 计算手的移动速度
        const now = Date.now();
        if (State.hand.lastTime > 0) {
            const dt = now - State.hand.lastTime;
            if (dt > 0 && dt < 200) {
                const moveDist = Math.hypot(
                    State.hand.smoothX - State.hand.lastX,
                    State.hand.smoothY - State.hand.lastY
                );
                State.hand.speed = moveDist;
            }
        }

        State.hand.lastX = State.hand.smoothX;
        State.hand.lastY = State.hand.smoothY;
        State.hand.lastTime = now;
    },

    /**
     * 重置手势状态（手离开画面时）
     */
    reset() {
        State.hand.rawVisible = false;
    },
};

// =============================================================================
// 9. 游戏逻辑模块
// =============================================================================

const GameModule = {
    /**
     * 更新游戏状态机
     */
    update() {
        if (!State.hand.rawVisible) return;

        const distToCandle = Math.hypot(
            State.hand.smoothX - State.candle.x,
            State.hand.smoothY - State.candle.y
        );

        // READY -> LIT：捏合 + 靠近蜡烛
        if (State.gameState === 'READY') {
            const isPinching = State.hand.pinchDistance < CONFIG.pinchThreshold;
            const isNearCandle = distToCandle < CONFIG.igniteDistance;

            if (isPinching && isNearCandle) {
                State.candle.targetFlameSize = 1;
                State.gameState = 'LIT';
                DOM.video.classList.remove('show-preview');
                this.updateInstruction(TEXT.lit, '#ff9900');
            }
        }
    },

    /**
     * 检测吹气并更新吹灭进度
     */
    updateBlowDetection() {
        if (State.gameState !== 'LIT') return;

        State.audio.currentVolume = AudioModule.getVolume();

        // 检测是否在吹气
        if (State.audio.currentVolume > CONFIG.blowVolumeThreshold) {
            State.candle.smotherProgress += CONFIG.blowSpeed;
        } else {
            // 缓慢恢复
            State.candle.smotherProgress = Math.max(
                0,
                State.candle.smotherProgress - CONFIG.blowRecoverySpeed
            );
        }

        // 吹灭进度满，进入庆祝阶段
        if (State.candle.smotherProgress >= 1.0) {
            State.gameState = 'CELEBRATING';
            State.candle.targetFlameSize = 0;
            DOM.instruction.style.opacity = 0;
            this.startCelebration();
        }
    },

    /**
     * 开始庆祝动画
     */
    startCelebration() {
        document.body.classList.add('celebrate-mode');
        DOM.blessingContainer.classList.add('visible');

        // 连环烟花
        const maxFireworks = State.isMobile 
            ? CONFIG.fireworkCountMobile 
            : CONFIG.fireworkCountDesktop;
        const interval = State.isMobile 
            ? CONFIG.fireworkIntervalMobile 
            : CONFIG.fireworkIntervalDesktop;

        let count = 0;
        const fireworkTimer = setInterval(() => {
            this.createFirework(
                State.canvasWidth * 0.2 + Math.random() * State.canvasWidth * 0.6,
                State.canvasHeight * 0.1 + Math.random() * State.canvasHeight * 0.5
            );
            count++;
            if (count > maxFireworks) {
                clearInterval(fireworkTimer);
            }
        }, interval);

        // 中心大爆炸
        this.createFirework(State.canvasWidth / 2, State.canvasHeight / 3);
    },

    /**
     * 创建烟花粒子
     * @param {number} x - X 坐标
     * @param {number} y - Y 坐标
     */
    createFirework(x, y) {
        const count = State.isMobile 
            ? CONFIG.fireworkParticlesMobile 
            : CONFIG.fireworkParticlesDesktop;

        for (let i = 0; i < count; i++) {
            State.fireworks.push(new Particle(x, y, 'firework'));
        }
    },

    /**
     * 更新提示文字
     * @param {string} text - 提示内容
     * @param {string} [borderColor] - 边框颜色
     */
    updateInstruction(text, borderColor = null) {
        DOM.instruction.innerText = text;
        if (borderColor) {
            DOM.instruction.style.borderColor = borderColor;
        }
    },
};

// =============================================================================
// 10. 渲染模块
// =============================================================================

const RenderModule = {
    /**
     * 主渲染循环
     */
    loop() {
        State.frameCount++;

        // 清空画布
        cakeCtx.clearRect(0, 0, State.canvasWidth, State.canvasHeight);
        effectCtx.clearRect(0, 0, State.canvasWidth, State.canvasHeight);

        // 更新吹气检测
        GameModule.updateBlowDetection();

        // 限制粒子数量（性能优化）
        this.trimParticles();

        // 更新蛋糕位移（庆祝时下移）
        this.updateCakeOffset();

        // 绘制蛋糕
        CanvasModule.drawCake();

        // 绘制火焰
        this.drawFlame();

        // 绘制手势光标
        this.drawCursor();

        // 绘制吹气进度条
        this.drawBlowProgress();

        // 更新并绘制粒子
        this.updateParticles();

        requestAnimationFrame(() => this.loop());
    },

    /**
     * 限制粒子数量
     */
    trimParticles() {
        const maxParticles = getMaxParticles();

        if (State.particles.length > maxParticles) {
            State.particles.splice(0, State.particles.length - maxParticles);
        }
        if (State.fireworks.length > maxParticles) {
            State.fireworks.splice(0, State.fireworks.length - maxParticles);
        }
    },

    /**
     * 更新蛋糕垂直偏移
     */
    updateCakeOffset() {
        const targetOffset = State.gameState === 'CELEBRATING' 
            ? State.canvasHeight * 0.15 
            : 0;
        State.cake.yOffset = lerp(State.cake.yOffset, targetOffset, 0.05);
    },

    /**
     * 绘制火焰效果
     */
    drawFlame() {
        // 计算目标火焰大小
        let targetSize = 0;
        if (State.gameState === 'LIT') {
            targetSize = 1 - State.candle.smotherProgress * 0.8;
        }

        // 平滑火焰大小变化
        State.candle.flameSize = lerp(State.candle.flameSize, targetSize, 0.1);

        if (State.candle.flameSize <= 0.01) return;

        // 火焰位置（考虑蛋糕偏移）
        const flameX = State.cake.drawInfo.x + State.cake.drawInfo.width / 2;
        const flameY = State.cake.drawInfo.y + State.cake.yOffset;

        // 生成火焰粒子（手机端降低频率）
        const shouldCreate = State.isMobile 
            ? (State.frameCount % 2 === 0) 
            : true;

        if (shouldCreate) {
            const count = State.isMobile 
                ? Math.floor(2 * State.candle.flameSize) 
                : Math.floor(5 * State.candle.flameSize);

            for (let i = 0; i < count; i++) {
                const offsetX = (Math.random() - 0.5) * 10 * State.candle.flameSize;
                State.particles.push(new Particle(flameX + offsetX, flameY, 'fire'));
            }
        }
    },

    /**
     * 绘制手势光标
     */
    drawCursor() {
        if (!State.hand.rawVisible || State.gameState === 'CELEBRATING') {
            return;
        }

        // 只在点火阶段显示捏合光标
        if (State.gameState === 'READY' || State.gameState === 'INIT') {
            effectCtx.save();
            effectCtx.font = 'bold 36px sans-serif';
            effectCtx.textAlign = 'center';
            effectCtx.textBaseline = 'middle';
            effectCtx.shadowBlur = 25;
            effectCtx.shadowColor = 'rgba(0, 243, 255, 0.9)';
            effectCtx.fillStyle = '#fff';
            effectCtx.fillText('🤏', State.hand.smoothX, State.hand.smoothY);
            effectCtx.restore();
        }

        // 光标拖尾（手机端降低频率）
        const shouldCreateTrail = State.isMobile 
            ? (State.frameCount % 3 === 0) 
            : true;

        if (shouldCreateTrail) {
            State.particles.push(
                new Particle(State.hand.smoothX, State.hand.smoothY, 'cursor')
            );
        }
    },

    /**
     * 绘制吹气进度条
     */
    drawBlowProgress() {
        if (State.gameState !== 'LIT') return;

        const flameX = State.cake.drawInfo.x + State.cake.drawInfo.width / 2;
        const flameY = State.cake.drawInfo.y + State.cake.yOffset;

        const barWidth = 120;
        const barHeight = 10;
        const barX = flameX - barWidth / 2;
        const barY = flameY - 60;

        // 背景条
        effectCtx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        effectCtx.fillRect(barX, barY, barWidth, barHeight);

        // 进度条
        const progressWidth = barWidth * State.candle.smotherProgress;
        const gradient = effectCtx.createLinearGradient(barX, barY, barX + barWidth, barY);
        gradient.addColorStop(0, '#ffcc00');
        gradient.addColorStop(1, '#ff6600');
        effectCtx.fillStyle = gradient;
        effectCtx.fillRect(barX, barY, progressWidth, barHeight);

        // 边框
        effectCtx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        effectCtx.lineWidth = 1;
        effectCtx.strokeRect(barX, barY, barWidth, barHeight);

        // 音量指示器
        if (State.audio.currentVolume > 10) {
            const volumeHeight = Math.min(50, State.audio.currentVolume * 0.5);
            effectCtx.fillStyle = `rgba(255, 200, 100, ${State.audio.currentVolume / 100})`;
            effectCtx.fillRect(
                barX + barWidth + 10,
                barY + barHeight - volumeHeight,
                8,
                volumeHeight
            );
        }

        // 提示文字
        effectCtx.save();
        effectCtx.font = '14px sans-serif';
        effectCtx.textAlign = 'center';
        effectCtx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        effectCtx.fillText(TEXT.blowHint, flameX, barY - 10);
        effectCtx.restore();
    },

    /**
     * 更新并绘制所有粒子
     */
    updateParticles() {
        const allGroups = [State.particles, State.fireworks];

        for (const group of allGroups) {
            for (let i = group.length - 1; i >= 0; i--) {
                const particle = group[i];
                particle.update();
                particle.draw(effectCtx);

                if (particle.isDead()) {
                    group.splice(i, 1);
                }
            }
        }
    },
};

// =============================================================================
// 11. MediaPipe 初始化
// =============================================================================

const MediaPipeModule = {
    hands: null,
    stream: null,
    lastVideoTime: -1,

    /**
     * 初始化 MediaPipe Hands
     */
    init() {
        this.hands = new Hands({
            locateFile: (file) => {
                return new URL(`./vendor/mediapipe/hands/${file}`, document.baseURI).href;
            },
        });

        this.hands.setOptions({
            maxNumHands: 1,
            modelComplexity: CONFIG.modelComplexity,
            minDetectionConfidence: State.isMobile
                ? CONFIG.minDetectionConfidenceMobile
                : CONFIG.minDetectionConfidence,
            minTrackingConfidence: State.isMobile
                ? CONFIG.minTrackingConfidenceMobile
                : CONFIG.minTrackingConfidence,
        });

        this.hands.onResults(this.onResults.bind(this));
    },

    /**
     * 处理检测结果
     * @param {Object} results - MediaPipe 检测结果
     */
    onResults(results) {
        if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
            GestureModule.detectGesture(results.multiHandLandmarks[0]);
            GameModule.update();
        } else {
            GestureModule.reset();
        }
    },

    /**
     * 启动摄像头
     */
    async startCamera() {
        const width = State.isMobile 
            ? CONFIG.cameraWidthMobile 
            : CONFIG.cameraWidthDesktop;
        const height = State.isMobile 
            ? CONFIG.cameraHeightMobile 
            : CONFIG.cameraHeightDesktop;

        DOM.startCamera.hidden = true;
        GameModule.updateInstruction(TEXT.loading);
        try {
            this.stream = await navigator.mediaDevices.getUserMedia({
                video: {
                    facingMode: { ideal: 'user' },
                    width: { ideal: width },
                    height: { ideal: height },
                },
                audio: false,
            });
            DOM.video.srcObject = this.stream;
            await DOM.video.play();
        } catch (err) {
            this.showError(TEXT.cameraError, err);
            return;
        }

        GameModule.updateInstruction('正在加载手势识别，请稍候…');
        DOM.video.classList.toggle('show-preview', State.isMobile);
        this.lastVideoTime = -1;
        requestAnimationFrame(() => this.processFrame());
    },

    async processFrame() {
        const video = DOM.video;
        if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.currentTime !== this.lastVideoTime) {
            this.lastVideoTime = video.currentTime;
            try {
                await this.hands.send({ image: video });
            } catch (err) {
                this.hands = null;
                this.showError('手势识别启动失败，请重试，或用手机自带浏览器打开。', err);
                return;
            }

            if (State.gameState === 'INIT') {
                State.gameState = 'READY';
                GameModule.updateInstruction(State.isMobile
                    ? '把整只手放进取景窗内，再做捏合手势，让 🤏 光标靠近蜡烛。'
                    : TEXT.ready);
                CanvasModule.updateCandlePosition();
                AudioModule.init();
            }
        }
        requestAnimationFrame(() => this.processFrame());
    },

    showError(message, error) {
        console.error(message, error);
        this.stream?.getTracks().forEach((track) => track.stop());
        this.stream = null;
        DOM.video.srcObject = null;
        DOM.video.classList.remove('show-preview');
        GestureModule.reset();
        State.gameState = 'INIT';
        GameModule.updateInstruction(message);
        DOM.startCamera.hidden = false;
        DOM.startCamera.textContent = '重试互动';
    },
};

// =============================================================================
// 12. 应用启动
// =============================================================================

function populateBlessing() {
    const { recipient, birthdayDate, title, message, signature } = _cfg.blessing || {};
    const date = document.getElementById('blessing-date');

    if (/^\d{4}-\d{2}-\d{2}$/.test(birthdayDate)) {
        const birthday = new Date(birthdayDate);
        if (!Number.isNaN(birthday.getTime()) && birthday.toISOString().slice(0, 10) === birthdayDate) {
            date.dateTime = birthdayDate;
            date.textContent = new Intl.DateTimeFormat('zh-CN', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                timeZone: 'UTC',
            }).format(birthday);
        }
    }

    document.getElementById('blessing-title').textContent = title ?? _cfg.blessingTitle ?? '';
    document.getElementById('blessing-subtitle').textContent = message ?? _cfg.blessingSubtitle ?? '';
    document.getElementById('blessing-recipient').textContent = recipient ?? '';
    document.getElementById('blessing-signature').textContent = signature ?? '';
}

function initApp() {
    // 从配置文件填充 HTML 内容
    document.getElementById('page-title').textContent = _cfg.siteTitle || '';
    document.getElementById('meta-description').setAttribute('content', _cfg.siteDescription || '');
    populateBlessing();

    // 设置视口高度（解决移动端地址栏问题）
    setViewportHeight();

    // 检测设备类型
    detectMobile();

    // 监听窗口大小变化和方向变化
    window.addEventListener('resize', () => {
        setViewportHeight();
        detectMobile();
        CanvasModule.resize();
    });

    // iOS Safari 滚动时地址栏显示/隐藏会触发此事件
    window.addEventListener('orientationchange', () => {
        setTimeout(setViewportHeight, 100);
    });

    // 初始化画布尺寸
    CanvasModule.resize();

    // 加载蛋糕图片
    CanvasModule.loadCakeImage();

    DOM.startCamera.addEventListener('click', () => {
        try {
            if (!MediaPipeModule.hands) MediaPipeModule.init();
            MediaPipeModule.startCamera();
        } catch (err) {
            MediaPipeModule.showError('手势组件未加载，请刷新页面后重试。', err);
        }
    });

    // 启动渲染循环
    RenderModule.loop();

    // 延迟确保 DOM 布局完成后更新坐标
    setTimeout(() => {
        CanvasModule.resize();
        CanvasModule.updateCandlePosition();
    }, 500);
}

// 启动应用
initApp();

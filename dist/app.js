/**
 * Finn · 孟乐的数字岛屿 — 交互逻辑与艺术微动效
 * 纯原生 JavaScript，零外部前端依赖
 */

(function () {
  'use strict';

  // --- 1. Web Audio API 合成轻量微交互音效 ---
  class SoundFX {
    constructor() {
      this.ctx = null;
      this.muted = localStorage.getItem('finn_sound') === 'muted';
      if (this.muted) {
        document.body.classList.add('sound-muted');
      }
    }

    init() {
      if (!this.ctx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (AudioContext) {
          this.ctx = new AudioContext();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    }

    toggle() {
      this.init();
      this.muted = !this.muted;
      localStorage.setItem('finn_sound', this.muted ? 'muted' : 'active');
      document.body.classList.toggle('sound-muted', this.muted);
      if (!this.muted) {
        this.play('click');
      }
    }

    play(type = 'click') {
      if (this.muted) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);

      if (type === 'click') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(900, now);
        osc.frequency.exponentialRampToValueAtTime(300, now + 0.04);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        osc.start(now);
        osc.stop(now + 0.04);
      } else if (type === 'stamp') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.exponentialRampToValueAtTime(50, now + 0.12);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.start(now);
        osc.stop(now + 0.12);
      } else if (type === 'chime') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, now); // C5
        osc.frequency.setValueAtTime(659.25, now + 0.06); // E5
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.start(now);
        osc.stop(now + 0.28);
      }
    }
  }

  // --- 1.1 移动端轻量触觉微震动反馈 (Haptic Feedback) ---
  function triggerHaptic(duration = 8) {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(duration);
      } catch (e) {}
    }
  }

  // --- 1.2 Web Audio API 纯算法合成「青岛海岸潮汐与海浪声景」(Island Ambient Surf) ---
  class OceanSoundscape {
    constructor() {
      this.ctx = null;
      this.playing = false;
      this.masterGain = null;
      this.sourceNode = null;
      this.lfo = null;
      this.wasPlayingBeforeHidden = false;
    }

    init() {
      if (!this.ctx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (AudioContext) {
          this.ctx = new AudioContext();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    }

    start() {
      this.init();
      if (!this.ctx || this.playing) return;

      const now = this.ctx.currentTime;

      // 生成 6 秒无缝循环的布朗/粉红积分噪声 (Brownian Noise)
      const bufferSize = this.ctx.sampleRate * 6;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + (0.024 * white)) / 1.024; // 积分滤波生成浑厚深海低频
        lastOut = data[i];
        data[i] *= 3.4; // 增益补偿
      }

      this.sourceNode = this.ctx.createBufferSource();
      this.sourceNode.buffer = buffer;
      this.sourceNode.loop = true;

      // 双极低通滤波器 (模拟海水潮头浪涌)
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(180, now);
      filter.Q.setValueAtTime(2.2, now);

      // 潮汐呼吸 LFO (周期约 8.5 秒，模拟真实海岸海浪起伏)
      this.lfo = this.ctx.createOscillator();
      this.lfo.frequency.setValueAtTime(0.118, now); // ~8.5s 一潮
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.setValueAtTime(320, now); // 截止频率在 100Hz ~ 500Hz 之间规律推移

      this.lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      // 海风与白浪飞沫次级滤网 (高频浪花沫声)
      const sprayFilter = this.ctx.createBiquadFilter();
      sprayFilter.type = 'bandpass';
      sprayFilter.frequency.setValueAtTime(1200, now);
      sprayFilter.Q.setValueAtTime(0.7, now);

      const sprayGain = this.ctx.createGain();
      sprayGain.gain.setValueAtTime(0.035, now);

      // 主增益节点 (支持平滑淡入淡出，避免爆音)
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.001, now);
      this.masterGain.gain.exponentialRampToValueAtTime(0.11, now + 2.0); // 2秒轻柔渐入

      this.sourceNode.connect(filter);
      filter.connect(this.masterGain);

      this.sourceNode.connect(sprayFilter);
      sprayFilter.connect(sprayGain);
      sprayGain.connect(this.masterGain);

      this.masterGain.connect(this.ctx.destination);

      this.sourceNode.start(now);
      this.lfo.start(now);
      this.playing = true;
      this.updateUI(true);
    }

    stop() {
      if (!this.playing || !this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      this.masterGain.gain.linearRampToValueAtTime(0.001, now + 1.2);
      setTimeout(() => {
        if (this.sourceNode) {
          try { this.sourceNode.stop(); } catch(e) {}
          this.sourceNode.disconnect();
          this.sourceNode = null;
        }
        if (this.lfo) {
          try { this.lfo.stop(); } catch(e) {}
          this.lfo.disconnect();
          this.lfo = null;
        }
        this.playing = false;
        this.updateUI(false);
      }, 1250);
    }

    toggle() {
      triggerHaptic(12);
      if (this.playing) {
        this.stop();
        showToast('已关闭 青岛潮汐声景 🌊');
      } else {
        this.start();
        showToast('已开启 青岛潮汐声景 · 听海中 🌊');
      }
    }

    updateUI(isPlaying) {
      const ambientBtn = document.getElementById('ambient-toggle');
      const cardSurfBtn = document.getElementById('card-surf-btn');
      if (ambientBtn) {
        ambientBtn.classList.toggle('playing', isPlaying);
        ambientBtn.title = isPlaying ? '青岛海岸潮汐声景：播放中（点击关闭）' : '青岛海岸潮汐声景：已关闭（点击开启）';
      }
      if (cardSurfBtn) {
        cardSurfBtn.classList.toggle('playing', isPlaying);
        const text = cardSurfBtn.querySelector('.card-surf-text');
        if (text) text.textContent = isPlaying ? '潮汐播放中' : '潮汐声景';
      }
    }
  }

  const sfx = new SoundFX();
  const surf = new OceanSoundscape();

  const soundToggleBtn = document.getElementById('sound-toggle');
  if (soundToggleBtn) {
    soundToggleBtn.addEventListener('click', () => {
      triggerHaptic(8);
      sfx.toggle();
    });
  }

  const ambientToggleBtn = document.getElementById('ambient-toggle');
  if (ambientToggleBtn) {
    ambientToggleBtn.addEventListener('click', () => surf.toggle());
  }

  const cardSurfBtn = document.getElementById('card-surf-btn');
  if (cardSurfBtn) {
    cardSurfBtn.addEventListener('click', () => surf.toggle());
  }

  // 页面离开时自动淡出，返回时平滑恢复
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (surf.playing) {
        surf.stop();
        surf.wasPlayingBeforeHidden = true;
      }
    } else {
      if (surf.wasPlayingBeforeHidden) {
        surf.start();
        surf.wasPlayingBeforeHidden = false;
      }
    }
  });

  // --- 2. 主题切换 (日出白纸 / 深夜星屿) ---
  const themeToggleBtn = document.getElementById('theme-toggle');
  const htmlRoot = document.documentElement;

  function initTheme() {
    const savedTheme = localStorage.getItem('finn_theme') || 'light';
    htmlRoot.setAttribute('data-theme', savedTheme);
  }

  function toggleTheme() {
    triggerHaptic(10);
    const current = htmlRoot.getAttribute('data-theme') || 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    htmlRoot.setAttribute('data-theme', next);
    localStorage.setItem('finn_theme', next);
    sfx.play('click');
    showToast(next === 'dark' ? '已开启 深夜星屿模式 ✦' : '已开启 日出白纸模式 ☀️');
  }

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', toggleTheme);
  }
  initTheme();

  // --- 3. 全局 Toast 提示组件 ---
  const toastEl = document.getElementById('toast');
  const toastMsgEl = document.getElementById('toast-msg');
  let toastTimer = null;

  function showToast(message) {
    if (!toastEl || !toastMsgEl) return;
    toastMsgEl.textContent = message;
    toastEl.classList.add('visible');
    sfx.play('chime');

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('visible');
    }, 3200);
  }

  // 剪贴板复制工具
  async function copyText(text, successMsg = '已成功复制到剪贴板') {
    let success = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        success = true;
      }
    } catch (err) {
      success = false;
    }

    if (!success) {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        success = document.execCommand('copy');
      } catch (e) {
        success = false;
      }
      textarea.remove();
    }

    if (success) {
      showToast(successMsg);
    } else {
      showToast('复制未完成，请长按文字手动复制');
    }
  }

  // --- 4. 复制事件绑定 ---
  document.querySelectorAll('[data-wechat-copy]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      copyText('18300425760', '微信号 18300425760 已复制！');
    });
  });

  const btnCopyIntro = document.getElementById('btn-copy-intro');
  const introBioText = document.getElementById('intro-bio-text');
  if (btnCopyIntro && introBioText) {
    btnCopyIntro.addEventListener('click', () => {
      copyText(introBioText.textContent.trim(), '个人介绍已复制，欢迎交流！');
    });
  }

  // 减弱动态偏好监听 (Accessibility & Battery Craft)
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let prefersReducedMotion = reducedMotionQuery.matches;
  if (reducedMotionQuery.addEventListener) {
    reducedMotionQuery.addEventListener('change', (e) => {
      prefersReducedMotion = e.matches;
    });
  }

  // --- 5. 顶部阅读进度条 (GPU 零回流 scaleX 合成) ---
  const progressBar = document.getElementById('reading-progress');
  let progressTicking = false;
  function updateProgress() {
    if (!progressBar) return;
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = docHeight > 0 ? Math.min(1, Math.max(0, scrollTop / docHeight)) : 0;
    progressBar.style.transform = `scaleX(${ratio})`;
    progressTicking = false;
  }
  window.addEventListener('scroll', () => {
    if (!progressTicking) {
      progressTicking = true;
      requestAnimationFrame(updateProgress);
    }
  }, { passive: true });
  updateProgress();

  // --- 6. 3D 鼠标跟随视差名片 ---
  const heroCardWrapper = document.querySelector('.hero-card-wrapper');
  const identityCard = document.getElementById('identity-card');

  if (heroCardWrapper && identityCard) {
    heroCardWrapper.addEventListener('mousemove', (e) => {
      if (prefersReducedMotion) return;
      const rect = identityCard.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;

      const rotateX = ((y - centerY) / centerY) * -9;
      const rotateY = ((x - centerX) / centerX) * 9;

      identityCard.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-4px)`;
      identityCard.style.setProperty('--glare-x', `${(x / rect.width) * 100}%`);
      identityCard.style.setProperty('--glare-y', `${(y / rect.height) * 100}%`);
    });

    heroCardWrapper.addEventListener('mouseleave', () => {
      identityCard.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px)';
    });
  }

  // --- 7. 名片盖印微交互 ---
  const stampBtn = document.getElementById('stamp-interactive');
  if (stampBtn) {
    stampBtn.addEventListener('click', () => {
      triggerHaptic(18);
      stampBtn.classList.add('stamped');
      sfx.play('stamp');
      showToast('已盖下真实印记 ✦ 保持真实，让热爱有回响。');
      setTimeout(() => {
        stampBtn.classList.remove('stamped');
      }, 300);
    });
  }

  // --- 8. 实时时钟挂件 (UTC+8 青岛时区) ---
  const liveClock = document.getElementById('live-clock');
  function updateClock() {
    if (!liveClock) return;
    const now = new Date();
    // 转换为中国标准时间 (GMT+8)
    const options = {
      timeZone: 'Asia/Shanghai',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    };
    const timeStr = new Intl.DateTimeFormat('zh-CN', options).format(now);
    liveClock.textContent = `青岛 ${timeStr} GMT+8`;
  }
  updateClock();
  setInterval(updateClock, 1000);

  // --- 9. 交互式工作流步骤展示 (AI-Koubo) ---
  const flowSteps = document.querySelectorAll('#koubo-flow .flow-step');
  const wfBadge = document.getElementById('wf-badge');
  const wfText = document.getElementById('wf-text');

  const workflowData = {
    1: {
      badge: '环节 01：输入与解构',
      text: '从碎片灵感、阅读笔记、直播录像与书籍中捕捉核心洞察，快速提炼主题并完成信息降噪。'
    },
    2: {
      badge: '环节 02：结构化脚本',
      text: '配合特定提示词结构与思维链，将模糊观点转化为符合短视频节奏、有悬念、有共情的文本脚本。'
    },
    3: {
      badge: '环节 03：AI 口播与音画对齐',
      text: '通过声音复刻、智能对口型与音画切片技术，实现高表现力但无需创作者反复重录的工业流。'
    },
    4: {
      badge: '环节 04：全渠道分发与复盘',
      text: '一站式输出封面、关键帧、字幕与多平台发布切片，追踪真实观众反馈并反哺脚本库。'
    }
  };

  flowSteps.forEach((step) => {
    step.addEventListener('click', () => {
      flowSteps.forEach((s) => s.classList.remove('active'));
      step.classList.add('active');
      const stepId = step.getAttribute('data-step');
      if (workflowData[stepId] && wfBadge && wfText) {
        wfBadge.textContent = workflowData[stepId].badge;
        wfText.textContent = workflowData[stepId].text;
      }
      sfx.play('click');
    });
  });

  // --- 9.1 五拱工作现场与三重视角交互 (Five Arches Paper Theatre & Tri-Perspectives) ---
  const WORKSHOPS_DATA = {
    1: {
      id: 1,
      ch: '01 / 05',
      title: '视频与矩阵工坊',
      subtitle: '明星数字人矩阵、企业 GEO 自动化视频交付与纯代码 60fps 渲染引擎',
      badge: 'Video Pipeline & Matrix',
      quote: '“别把时间耗在重复剪辑上，让工程管线替你把好观点送达更多人。”',
      links: [
        { label: 'GitHub 开源工程 ↗', href: 'https://github.com/xiao44119-sketch', primary: true }
      ],
      output: {
        typeBadge: '01 看产物 · ARTIFACT',
        badgeClass: 'badge-output',
        headline: '企业级视频交付管线 & 纯代码 60fps 渲染工作流',
        summary: '从杭漂阶段参与明星数字人视频与内容矩阵落地，到临沂科技公司负责 GEO 自动化视频交付、数字人与智能混剪管线开发，并开源 Pixel-Code-Video-Workflow 等工程组件。',
        stats: [
          { label: '渲染管线', value: '纯代码 60fps 渲染引擎' },
          { label: '企业交付', value: '明星数字人 / GEO 自动化' },
          { label: '内容矩阵', value: 'X 数千粉 · 抖音数十万播' },
          { label: '荣誉变现', value: 'TT AIGC 二等奖 · B 站商单' }
        ],
        details: [
          {
            title: '明星数字人视频与内容矩阵落地（杭漂交付）',
            desc: '任 AI 技术员期间深入真实商业交付现场，跑通明星数字人音画对齐、口播模板化生产与多平台分发矩阵链路。'
          },
          {
            title: 'GEO 自动化视频交付与智能混剪管线',
            desc: '在临沂科技公司主导面向生成式引擎优化（GEO）的视频自动化生成、数字人合成与批量智能混剪管线，把人工重复剪辑变为可复用脚本流。'
          },
          {
            title: 'Pixel-Code-Video-Workflow 纯代码渲染引擎',
            desc: '以代码驱动画面编排与 60fps 稳定渲染，告别传统剪辑软件的手动拖拽瓶颈，实现可版本化管理、可批量复现的视频工程。'
          },
          {
            title: '个人科技内容矩阵与商业化闭环',
            desc: '独立运营 X、抖音科技职场与知乎官方伙伴合作内容矩阵，并完成 B 站 Toy 互动生态商单变现，获 TT 语音 AIGC 创作者大赛二等奖及「优秀创作者」。'
          }
        ]
      },
      rework: {
        typeBadge: '02 看返工 · REWORK & FAILURES',
        badgeClass: 'badge-rework',
        headline: '真实踩坑：从模板化“AI 腔”到可交付工业管线',
        summary: '商业交付最怕“演示好看、批量翻车”。每一次重构都来自真实甲方和真实播放数据的倒逼。',
        details: [
          {
            title: '❌ 痛点一：通用模型写出的脚本充满“爹味”与套话，完播率惨淡',
            desc: '初期直接让大模型生成口播脚本，充斥“综上所述”“显而易见”，观众前 3 秒就划走，甲方也觉得像机器念经。'
          },
          {
            title: '🔧 返工重写：沉淀个人语态库 + 结构化钩子模板',
            desc: '拆解数十期真实高播放口播的停顿节奏、设问方式与信息密度，编写反 AI 腔约束指令，让生成内容像朋友面对面分享。'
          },
          {
            title: '❌ 痛点二：传统软件批量出片卡顿、专业术语音画错位',
            desc: '面对高频 GEO 视频交付需求，手动导出与开源 ASR 吞词导致大量返工，单条对齐耗时居高不下。'
          },
          {
            title: '🔧 返工重写：自研词典音素映射 + 纯代码 60fps 渲染流',
            desc: '用代码控制素材切片、关键帧动画与时间戳平滑，彻底解决专业术语漂移，并让渲染产线稳定可复现。'
          }
        ]
      },
      tradeoff: {
        typeBadge: '03 看取舍 · TRADEOFFS & BOUNDARIES',
        badgeClass: 'badge-tradeoff',
        headline: '坚决克制：效率为真实表达服务',
        summary: '当工具可以无限量产视频，克制与审美判断才决定你做出来的是作品还是噪音。',
        details: [
          {
            title: '⛔ 坚决不做：无人审核的洗稿垃圾农场',
            desc: '自动化管线负责 80% 的工程体力活（解构、对齐、渲染、封装），但核心事实、视角与表达温度必须由人把关。'
          },
          {
            title: '⛔ 坚决不做：用硬字幕污染纯净母版',
            desc: '代码渲染严格遵守 Clean Feed 原则，把字幕留给独立轨道灵活排版，绝不遮挡画面构图与微动态。'
          },
          {
            title: '💡 价值坚持：商业交付与个人品味并重',
            desc: '既能给企业跑通实打实的批量视频交付，也能在个人矩阵里死磕有深度、经得起复看的技术拆解。'
          },
          {
            title: '💡 工具理念：人是导演与架构师，AI 是副驾与工匠',
            desc: '把工具放在杠杆的位置上，让创作者的精力回到洞察与叙事本身。'
          }
        ]
      }
    },
    2: {
      id: 2,
      ch: '02 / 05',
      title: '3D 空间构建台',
      subtitle: 'J.A.R.V.I.S. 3D AGI 元宇宙中枢 × 临沂城市空间图鉴（同域双世界）',
      badge: 'Dual-World 3D',
      quote: '“让抽象的模型语义与家乡的文化肌理，从‘被阅读’变成‘亲手漫游’。”',
      links: [
        { label: '进入双世界 3D 体验 ↗', href: 'https://xiao44119-sketch.github.io/waytoagi-linyi-3d/galaxy.html', primary: true }
      ],
      output: {
        typeBadge: '01 看产物 · ARTIFACT',
        badgeClass: 'badge-output',
        headline: '《J.A.R.V.I.S. 3D AGI 元宇宙中枢 × 临沂城市空间图鉴》',
        summary: '将两个独立 Three.js 3D 工程打通为同域双世界——上可飞入太空语义星图操控多智能体造物，下可穿越虫洞降落真实临沂 OSM 沙盘体验汉简考古与水墨古琴。',
        stats: [
          { label: '语义融合空间', value: '88 概念 · 12 维造物' },
          { label: '太空端交互', value: '战甲 4 层拆解 · 4 Agent 协飞' },
          { label: '多模态操控', value: '隔空手势 + WASD 虫洞穿梭' },
          { label: '地面在地文化', value: '真实 OSM · 汉简考古 · GLSL 古琴' }
        ],
        details: [
          {
            title: '太空端：88 概念 12 维语义融合造物',
            desc: '把大模型高维语义空间可视化为可交互星图，用户可自由组合概念节点，直观感受语义碰撞生成新形态的过程。'
          },
          {
            title: '战甲级四层全息拆解 & 4 智能体协飞',
            desc: '构建精密机械层级结构与四智能体编队协同飞行视觉反馈，配合摄像头隔空手势识别，带来钢铁侠座舱般的操控沉浸感。'
          },
          {
            title: 'WASD 穿梭机飞入虫洞，无缝切换双世界',
            desc: '打破单页 3D Demo 边界，驾驶穿梭机冲入时空虫洞即可从宏大宇宙跃迁至家乡临沂的城市地面沙盘。'
          },
          {
            title: '地面端：OSM 真实沙盘 + 汉简 UV 刷土考古 + GLSL 水墨古琴',
            desc: '基于 OpenStreetMap 真实地理数据构建临沂地景，内置银雀山汉简 UV 笔刷清土修复体验，以及用自定义 GLSL 着色器编写的水墨涟漪古琴池。'
          }
        ]
      },
      rework: {
        typeBadge: '02 看返工 · REWORK & FAILURES',
        badgeClass: 'badge-rework',
        headline: '把两座孤岛焊成双世界：架构打通与着色器调校',
        summary: '把硬核科幻 AGI 视觉和传统在地文化无缝拼接在同一套 WebGL 体验里，经历过数次渲染管线与交互节奏推倒重来。',
        details: [
          {
            title: '❌ 痛点一：两套独立 Three.js 工程风格割裂、场景切换黑屏卡顿',
            desc: '早期太空星图与临沂地图各自独立开发，内存占用叠加，切场景时容易触发 WebGL 上下文丢帧或漫长白屏。'
          },
          {
            title: '🔧 返工重写：统一同域路由与虫洞跃迁缓冲过场',
            desc: '利用穿梭机飞入虫洞的戏剧化动势作为视觉过渡锚点，同步做好资源分阶段释放与预加载，让跃迁丝滑且充满仪式感。'
          },
          {
            title: '❌ 痛点二：隔空手势容易误触发，汉简考古刷土缺乏真实质感',
            desc: '直接绑定摄像头关键点会导致画面高频抖动；普通贴图切换也体现不出拂去尘土露出竹简墨迹的惊喜感。'
          },
          {
            title: '🔧 返工重写：手势防抖滤波 + 动态 UV 遮罩擦除着色',
            desc: '为摄像头手势引入平滑阻尼滤波，并用实时 UV Canvas 遮罩驱动刷土显影，搭配 GLSL 水墨扩散方程让每一下交互都带真实手感。'
          }
        ]
      },
      tradeoff: {
        typeBadge: '03 看取舍 · TRADEOFFS & BOUNDARIES',
        badgeClass: 'badge-tradeoff',
        headline: '拒绝做只能截图的“花瓶 3D”',
        summary: '3D 交互的终点不是炫技，而是把原本冰冷抽象的技术概念变成普通人愿意动手探索的感官体验。',
        details: [
          {
            title: '⛔ 坚决不做：为了画面堆砌上百 MB 外部模型导致网页打不开',
            desc: '优先采用程序化几何、轻量 OSM 数据与自定义 GLSL Shader 生成视觉细节，让普通浏览器无需下载客户端即可直达体验。'
          },
          {
            title: '⛔ 坚决不做：只让用户“看动画”而不能亲手操控',
            desc: '无论太空端的语义融合、手势操控，还是地面端的刷土考古、拨弦生墨，每一屏都坚持给足用户主导权。'
          },
          {
            title: '💡 价值坚持：科技感与在地人文的双向奔赴',
            desc: 'AI 与 3D 不必只服务于冷冰冰的赛博想象，它同样能让家乡临沂的汉简与水墨焕发出全新的数字生命力。'
          },
          {
            title: '💡 展示理念：好作品要经得起现场路演与随时点开验证',
            desc: '坚持公开线上体验地址，让人人都能亲手飞进虫洞验证效果。'
          }
        ]
      }
    },
    3: {
      id: 3,
      ch: '03 / 05',
      title: '安全与价值实验室',
      subtitle: '《安心答（乐天知性）》—— GOAI 世界人工智能开源大赛赛道前 7.81%',
      badge: 'GOAI Top 7.81%',
      quote: '“在最敏感也最容易被回避的领域，AI 必须同时守住专业准度与伦理底线。”',
      links: [
        { label: '在线体验安心答 ↗', href: 'https://xiao44119-sketch.github.io/anxin-da/', primary: true },
        { label: 'GitHub 开源仓库 ↗', href: 'https://github.com/xiao44119-sketch/anxin-da', primary: false }
      ],
      output: {
        typeBadge: '01 看产物 · ARTIFACT',
        badgeClass: 'badge-output',
        headline: '《安心答（乐天知性）》— 分龄性健康教育与伦理护栏 AI 系统',
        summary: '直击中文语境下青少年与成年人分龄性健康教育资源缺失、通用大模型易产生事实幻觉与伦理失控的核心痛点，从全球参赛作品中进入 GOAI 世界人工智能开源大赛 Boundless Agents 赛道前 7.81%。',
        stats: [
          { label: '国际赛事成绩', value: 'GOAI 赛道全球前 7.81%' },
          { label: '核心分流架构', value: '青少版 / 18+ 适龄状态机' },
          { label: '知识可信底座', value: '25 条权威信源 RAG 检索' },
          { label: '安全工程验证', value: '152 评测集 · 47 红队攻防' }
        ],
        details: [
          {
            title: '「青少版 / 18+ 版」适龄分流状态机',
            desc: '严格区分未成年成长阶段与成年人科普语境，针对同一类问题自动切换科学、适龄、不越界的表达尺度与知识深度。'
          },
          {
            title: '25 条权威信源 RAG 精准检索',
            desc: '引入权威医学与公共卫生机构信源构建检索底座，用可溯源的科学共识压制通用大模型在健康问答中的事实幻觉。'
          },
          {
            title: '四层安全护栏与危机热线转介机制',
            desc: '建立前置意图识别、边界约束、输出校验与紧急兜底四层防护，一旦触发高危或侵害危机信号，立即提供权威救助热线与现实保护指引。'
          },
          {
            title: '152 条自动化评测集 + 47 条红队攻防真模型验证',
            desc: '不靠拍脑袋觉得“安全”，而是配套编写系统化评测与对抗性越狱测试集，在真实模型上跑通冒烟与安全回归验证。'
          }
        ]
      },
      rework: {
        typeBadge: '02 看返工 · REWORK & FAILURES',
        badgeClass: 'badge-rework',
        headline: '用红队思维打磨安全护栏：从“盲信提示词”到工程化评测',
        summary: '在性健康与青少年保护领域，只靠写一段温柔的 System Prompt 远远不够——真实对抗测试暴露了大量隐蔽漏洞。',
        details: [
          {
            title: '❌ 痛点一：通用模型要么过度敏感“一刀切拒答”，要么被诱导越界',
            desc: '面对正常的青春期生理困惑，裸调模型经常机械触发拒答伤害求助意愿；而换个角色扮演话术，又可能绕过防线输出失当内容。'
          },
          {
            title: '🔧 返工重写：拆分四层护栏状态机 + 47 条红队攻防实战压测',
            desc: '明确区分“正当科普求助”与“恶意诱导/高危风险”，针对隐喻表达、多轮套话等 47 种攻击路径逐一加固状态机与回退响应。'
          },
          {
            title: '❌ 痛点二：单靠模型参数记忆回答医学常识，出现细微事实偏差',
            desc: '在避孕安全、传染病防护等关键常识上，任何一句含糊或过时表述都可能误导用户。'
          },
          {
            title: '🔧 返工重写：25 条权威信源 RAG 强绑定 + 152 条自动化评测回归',
            desc: '让回答优先锚定经核验的权威信源条目，每次调整策略都跑全量 152 条评测集做真模型冒烟验证，用数据说话。'
          }
        ]
      },
      tradeoff: {
        typeBadge: '03 看取舍 · TRADEOFFS & BOUNDARIES',
        badgeClass: 'badge-tradeoff',
        headline: '恪守红线：专业边界比“什么都能聊”更重要',
        summary: '越是敏感刚需的公共健康议题，越需要清晰的技术边界与对人的尊重。',
        details: [
          {
            title: '⛔ 坚决不做：替代执业医生给出个体医疗诊断或处方',
            desc: '清晰区分“科学健康科普”与“临床诊疗”，遇到症状判断一律明确引导至正规医院或专业机构。'
          },
          {
            title: '⛔ 坚决不做：为了流量或猎奇模糊分龄界限',
            desc: '青少版严守保护与科学启蒙原则，绝不向未成年语境泄漏越界表述。'
          },
          {
            title: '💡 工程坚持：安全必须可测试、可量化、可开源审视',
            desc: '把评测集和红队用例一起做成工程资产开源，让安全不再是一句公关口号。'
          },
          {
            title: '💡 价值坚持：温柔、平视、不评判的科学陪伴',
            desc: '用清醒、体面、有科学依据的回答，接住每一个不好意思开口的真实困惑。'
          }
        ]
      }
    },
    4: {
      id: 4,
      ch: '04 / 05',
      title: '交互与工程开发台',
      subtitle: '《樱花海岸：长板 Dancing 3D》（WaytoAGI 三等奖）与全栈开源工具矩阵',
      badge: 'WaytoAGI Award · Open Source',
      quote: '“用纯代码复现真实世界的物理律动，是我写程序最上头的时刻。”',
      links: [
        { label: '在线试玩樱花长板 3D ↗', href: 'https://xiao44119-sketch.github.io/sakura-longboard/', primary: true },
        { label: '长板 3D 开源仓库 ↗', href: 'https://github.com/xiao44119-sketch/sakura-longboard', primary: false }
      ],
      output: {
        typeBadge: '01 看产物 · ARTIFACT',
        badgeClass: 'badge-output',
        headline: '《樱花海岸：长板 Dancing 3D》 & 全栈开源工程工具',
        summary: '把学校滑板社社长对长板 Dancing / 平花的真实体感写成纯代码 3D 交互，斩获 WaytoAGI「万物皆可交互」三等奖；同时持续开源 QuantumLink、WinDiag 等实用全栈调度与诊断工具。',
        stats: [
          { label: '赛事荣誉', value: 'WaytoAGI 活动三等奖' },
          { label: '核心技术栈', value: 'TS + Three.js + React 19' },
          { label: '动作物理系统', value: '双骨骼 IK · 12 招正反脚平花' },
          { label: '纯代码亮点', value: '3 阶卡通着色 · 112 BPM 合成器' }
        ],
        details: [
          {
            title: '手写双骨骼 IK 与 12 招真实长板 Dancing / 平花',
            desc: '拒绝死板关键帧动画，用数学解析手写双腿逆向运动学（IK），精准还原交叉步、Peter Pan、板尾平花等 12 招动作并支持正反脚（Goofy/Regular）镜像切换。'
          },
          {
            title: '48 寸竹板物理形变与 3 阶卡通着色器',
            desc: '模拟真实长板踩踏时的弹性弯曲与压弯倾斜，配合自定义 3 阶 Toon Shader，在零外部贴图素材的情况下呈现清透日系海滨氛围。'
          },
          {
            title: '112 BPM City-Pop WebAudio 实时合成器',
            desc: '不加载任何外部音频 MP3，完全通过 WebAudio API 实时合成轻快海风感 City-Pop 律动，纯代码零外部素材离线可跑。'
          },
          {
            title: '开源工程与全栈效率工具（QuantumLink / WinDiag 等）',
            desc: '除 3D 交互作品外，持续打磨开源工具链与个人数字岛屿纯原生静态架构，让好工具保持极简、可验证、跨端秒开。'
          }
        ]
      },
      rework: {
        typeBadge: '02 看返工 · REWORK & FAILURES',
        badgeClass: 'badge-rework',
        headline: '跟物理规律死磕：让代码里的脚真的“踩在板面上”',
        summary: '会滑长板的人一眼就能看出动画假不假。为了那 1 厘米的真实踩板脚感，把骨骼与着色器推翻调了无数遍。',
        details: [
          {
            title: '❌ 痛点一：早期人物腿部动作穿模飘在空中，完全没有走板重心感',
            desc: '直接拼凑旋转角度做走步动画时，脚掌经常穿透板面或悬空滑行，失去长板 Dancing 最迷人的重心转移韵律。'
          },
          {
            title: '🔧 返工重写：从零手写双骨骼 IK 求解器并耦合板面弹性形变',
            desc: '以板面实时落脚点为锚点反推膝盖与髋部姿态，让每次踩踏同步触发 48 寸竹板的微幅下弯与回弹，脚感瞬间真实。'
          },
          {
            title: '❌ 痛点二：引入外部 3D 模型和音轨导致加载慢、离线不可用',
            desc: '外部 GLB 模型与高清音频动辄十几 MB，在移动端打开漫长等待，极大劝退随手点开体验的玩家。'
          },
          {
            title: '🔧 返工重写：彻底清零外部素材，程序化建模 + WebAudio 合成全栈自给',
            desc: '用纯代码构建海滨樱花场景、卡通着色器与 112 BPM 合成音轨，实现轻盈秒开、断网离线也能流畅跑完 12 招连击。'
          }
        ]
      },
      tradeoff: {
        typeBadge: '03 看取舍 · TRADEOFFS & BOUNDARIES',
        badgeClass: 'badge-tradeoff',
        headline: '拒绝平庸模板：只做有灵魂、能亲手把玩的交互',
        summary: '技术栈不是拿来堆简历名词的，而是为了把你真正热爱的东西带到别人触手可及的地方。',
        details: [
          {
            title: '⛔ 坚决不做：只靠写实贴图堆砌、毫无交互深度的展示 Demo',
            desc: '选择克制的 3 阶卡通着色与真实长板物理手感，把算力花在动作响应、镜头跟随与音乐律动的统一上。'
          },
          {
            title: '⛔ 坚决不做：把小工具做成臃肿难维护的黑盒',
            desc: '无论是 TypeScript + Three.js 的 3D 工程，还是本站零依赖的纯静态架构，都坚持模块清晰、随时可跑、经得起开源检视。'
          },
          {
            title: '💡 价值坚持：热爱是最好的产品经理',
            desc: '因为自己真的踩过无数次 48 寸长板，才能写出懂滑手、也能让新手秒懂乐趣的 3D 作品。'
          },
          {
            title: '💡 工程哲学：让复杂留给自己，把零门槛留给体验者',
            desc: '打开一个链接就能直接滑起来，不需要装 App、不需要注册登录。'
          }
        ]
      }
    },
    5: {
      id: 5,
      ch: '05 / 05',
      title: '真实生活与跨界角',
      subtitle: '滑板社社长、辩论社 & 记者团副部长、咖啡社骨干与金巴黎调酒师',
      badge: 'Cross-Border & Live',
      quote: '“技术负责把东西做出来，而跨界生活与人群现场，让我知道如何把好作品讲进人心。”',
      output: {
        typeBadge: '01 看产物 · ARTIFACT',
        badgeClass: 'badge-output',
        headline: '多维社团实干、舞台路演表达与现实生活手感',
        summary: '在青岛高校求学期间横跨运动、思辨、融媒体与风味饮品四个现场——既能沉下心敲出 3D 物理与 AI 评测代码，也能站上舞台与展台，把团队和个人作品讲透讲亮。',
        stats: [
          { label: '校园角色', value: '滑板社社长 · 咖啡社骨干' },
          { label: '表达与传播', value: '辩论社 & 记者团副部长' },
          { label: '官媒实战', value: '抖音/视频号/公众号数十万播' },
          { label: '风味资质', value: '法国金巴黎调酒师认证' }
        ],
        details: [
          {
            title: '滑板社社长：把热爱带成社群，再写进 3D 代码',
            desc: '组织校内滑板交流与动作教学，在一次次平花摔打和板面律动中积累了《樱花海岸》最真实的运动直觉。'
          },
          {
            title: '辩论社副部长 × 大学记者团副部长：逻辑攻防与融媒叙事',
            desc: '辩论训练了高压下的快速拆题与结构化表达；记者团负责校级活动采访剪辑与多平台官媒运营，累计收获数十万播放，具备极强的现场路演与 Demo 讲述力。'
          },
          {
            title: '咖啡社骨干 × 法国金巴黎调酒师认证',
            desc: '痴迷浅烘手冲风味轮与经典鸡尾酒平衡配比，在粉水比、温度与酸甜苦辣的细微变量里，锤炼出做产品时对“手感”的敏锐直觉。'
          },
          {
            title: '多元真实工作现场的泥土气',
            desc: '除了科技公司 AI 交付，也做过传媒主播、电商运营甚至送过外卖——这些不加滤镜的现实经历，让代码和表达永远贴近具体的人。'
          }
        ]
      },
      rework: {
        typeBadge: '02 看返工 · REWORK & FAILURES',
        badgeClass: 'badge-rework',
        headline: '告别教条：在反复翻车中找回手感与现场感',
        summary: '冲一杯好咖啡、做一场高能路演、写一套好交互，底层其实完全相通：背参数救不了临场，唯有真实反馈能校准方向。',
        details: [
          {
            title: '❌ 痛点一：迷信“万能萃取参数”或“标准演讲稿”，现场一变就僵硬',
            desc: '早期冲咖啡死抄研磨与注水时间，演讲死背逐字稿，结果豆子状态或听众反应稍有变化就全盘失衡。'
          },
          {
            title: '🔧 返工修正：以感官和观众眼睛作为唯一实时仪表盘',
            desc: '冲煮看粉层排气与闻香气动态微调；路演看听众眼神把复杂技术翻译成人话与可上手的 Demo，让现场真正活起来。'
          },
          {
            title: '❌ 痛点二：早年调酒与剪辑过度炫技，反而丢了本体风味与叙事节奏',
            desc: '过度摇壶融水毁掉鸡尾酒骨架，满屏特效剪辑淹没了采访对象最动人的真话。'
          },
          {
            title: '🔧 返工修正：学会做减法，让每一次发力都服务于核心体验',
            desc: '懂得留白与克制——就像给网站砍掉多余花哨装饰，把焦点稳稳交给内容本身。'
          }
        ]
      },
      tradeoff: {
        typeBadge: '03 看取舍 · TRADEOFFS & BOUNDARIES',
        badgeClass: 'badge-tradeoff',
        headline: '拒绝人设表演：做一个立体、扎实、能落地的人',
        summary: '技术不该把人关进狭小的终端黑窗里，生活也不该沦为朋友圈的精修道具。',
        details: [
          {
            title: '⛔ 坚决不做：把爱好变成浮夸人设标签',
            desc: '长板、咖啡、调酒、辩论都不是为了装点简历，而是真正在深夜和阳光里滋养我的真实热爱。'
          },
          {
            title: '⛔ 坚决不做：只埋头写代码、不顾受众能否听懂的技术自嗨',
            desc: '再硬核的算法与架构，如果不能在 3 分钟内让用户上手感知、让听众听懂价值，就只完成了一半。'
          },
          {
            title: '💡 价值坚持：保持真实，让热爱有回响',
            desc: '真诚面对每一位同行者与合作方，既能并肩通宵打磨硬核 Demo，也能举起话筒把团队心血讲透讲亮。'
          },
          {
            title: '💡 生活与创作的互哺',
            desc: '技术负责解决问题的上限，生活负责界定什么问题值得被解决。'
          }
        ]
      }
    }
  };

  let currentArch = 1;
  let currentPersp = 'output';

  const theatreStage = document.getElementById('theatre-stage');
  const workshopStudio = document.getElementById('workshop-studio');
  const stageAllBtn = document.getElementById('stage-all-btn');
  const btnBackOverview = document.getElementById('btn-back-overview');
  const studioPrevBtn = document.getElementById('studio-prev-btn');
  const studioNextBtn = document.getElementById('studio-next-btn');

  function renderWorkshop(archId, perspKey = 'output') {
    const data = WORKSHOPS_DATA[archId];
    if (!data) return;
    currentArch = archId;
    currentPersp = perspKey;

    const chIndicator = document.getElementById('studio-ch-indicator');
    const currentTitle = document.getElementById('studio-current-title');
    if (chIndicator) chIndicator.textContent = data.ch;
    if (currentTitle) currentTitle.textContent = `${data.title} · ${data.badge}`;

    document.querySelectorAll('#persp-tabs .persp-tab').forEach((tab) => {
      if (tab.getAttribute('data-persp') === perspKey) {
        tab.classList.add('active');
      } else {
        tab.classList.remove('active');
      }
    });

    const panel = document.getElementById('studio-display-panel');
    if (!panel) return;

    const content = data[perspKey];
    if (!content) return;

    let statsHtml = '';
    if (content.stats && content.stats.length > 0) {
      statsHtml = `
        <div class="panel-stats-grid" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 12px; margin: 18px 0 22px 0;">
          ${content.stats.map(s => `
            <div class="stat-mini-card" style="background: var(--paper-card); border: 1px solid var(--line); border-radius: var(--radius-sm); padding: 12px 14px;">
              <div style="font-size: 11px; font-family: var(--font-mono); color: var(--ink-muted); margin-bottom: 4px;">${s.label}</div>
              <div style="font-size: 15px; font-weight: 700; color: var(--ink);">${s.value}</div>
            </div>
          `).join('')}
        </div>
      `;
    }

    let detailsHtml = '';
    if (content.details && content.details.length > 0) {
      detailsHtml = `
        <div class="panel-details-list">
          ${content.details.map(d => `
            <div class="detail-point-box">
              <div class="point-title">${d.title}</div>
              <div class="point-desc">${d.desc}</div>
            </div>
          `).join('')}
        </div>
      `;
    }

    let linksHtml = '';
    if (data.links && data.links.length > 0) {
      linksHtml = `
        <div class="studio-live-links">
          ${data.links.map(l => `
            <a class="btn btn-sm ${l.primary ? 'btn-primary' : 'btn-outline'}" href="${l.href}" target="_blank" rel="noopener noreferrer">
              <span>${l.label}</span>
            </a>
          `).join('')}
        </div>
      `;
    }

    panel.innerHTML = `
      <div class="panel-header-row">
        <span class="panel-badge ${content.badgeClass}">${content.typeBadge}</span>
        <span style="font-size: 12px; font-family: var(--font-mono); color: var(--ink-muted);">${data.badge}</span>
      </div>
      <h3 class="panel-title">${content.headline}</h3>
      <p class="panel-body">${content.summary}</p>
      ${linksHtml}
      ${statsHtml}
      ${detailsHtml}
      <div style="margin-top: 24px; padding-top: 16px; border-top: 1px dashed var(--line); display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px;">
        <span style="font-family: var(--font-serif); font-size: 13px; font-style: italic; color: var(--ink-muted);">${data.quote}</span>
        <button class="btn btn-sm btn-secondary" type="button" id="btn-studio-discuss" data-discuss-topic="${data.title}">
          <span>和 Finn 探讨此现场 ↗</span>
        </button>
      </div>
    `;

    const discussBtn = document.getElementById('btn-studio-discuss');
    if (discussBtn) {
      discussBtn.addEventListener('click', () => {
        const topicInput = document.getElementById('visitor-topic');
        if (topicInput) {
          topicInput.value = `对【${data.title}】的实战细节很感兴趣，想交流下`;
          if (typeof updateCollabPreview === 'function') {
            updateCollabPreview();
          }
        }
        const collabSec = document.getElementById('collaborate');
        if (collabSec) {
          collabSec.scrollIntoView({ behavior: 'smooth' });
        }
        sfx.play('click');
      });
    }
  }

  function openWorkshop(archId = 1) {
    triggerHaptic(8);
    if (theatreStage) theatreStage.style.display = 'none';
    if (workshopStudio) {
      workshopStudio.style.display = 'block';
      workshopStudio.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    renderWorkshop(archId, currentPersp);
    sfx.play('click');
  }

  function closeWorkshop() {
    triggerHaptic(8);
    if (workshopStudio) workshopStudio.style.display = 'none';
    if (theatreStage) {
      theatreStage.style.display = 'block';
      theatreStage.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    sfx.play('click');
  }

  document.querySelectorAll('.arch-door').forEach((door) => {
    door.addEventListener('click', () => {
      const archId = parseInt(door.getAttribute('data-arch'), 10) || 1;
      openWorkshop(archId);
    });
    door.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const archId = parseInt(door.getAttribute('data-arch'), 10) || 1;
        openWorkshop(archId);
      }
    });
  });

  document.querySelectorAll('[data-open-arch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const archId = parseInt(btn.getAttribute('data-open-arch'), 10) || 1;
      openWorkshop(archId);
    });
  });

  if (btnBackOverview) {
    btnBackOverview.addEventListener('click', closeWorkshop);
  }

  if (stageAllBtn) {
    stageAllBtn.addEventListener('click', () => {
      if (workshopStudio && workshopStudio.style.display !== 'none') {
        closeWorkshop();
      } else {
        openWorkshop(currentArch || 1);
      }
    });
  }

  if (studioPrevBtn) {
    studioPrevBtn.addEventListener('click', () => {
      let prev = currentArch - 1;
      if (prev < 1) prev = 5;
      renderWorkshop(prev, currentPersp);
      sfx.play('click');
    });
  }

  if (studioNextBtn) {
    studioNextBtn.addEventListener('click', () => {
      let next = currentArch + 1;
      if (next > 5) next = 1;
      renderWorkshop(next, currentPersp);
      sfx.play('click');
    });
  }

  document.querySelectorAll('#persp-tabs .persp-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const p = tab.getAttribute('data-persp');
      if (p) {
        renderWorkshop(currentArch, p);
        sfx.play('click');
      }
    });
  });

  // --- 10. 项目筛选功能 (Filter Chips) ---
  const filterBtns = document.querySelectorAll('#work-filter-bar .filter-btn');
  const featuredCards = document.querySelectorAll('.featured-card');
  const workListItems = document.querySelectorAll('.work-list-item');

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      filterBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const filter = btn.getAttribute('data-filter');
      sfx.play('click');

      featuredCards.forEach((card) => {
        const cat = card.getAttribute('data-category');
        if (filter === 'all' || cat === filter) {
          card.style.display = 'flex';
        } else {
          card.style.display = 'none';
        }
      });

      workListItems.forEach((item) => {
        const cat = item.getAttribute('data-category');
        if (filter === 'all' || cat === filter) {
          item.style.display = 'block';
        } else {
          item.style.display = 'none';
        }
      });
    });
  });

  // --- 11. 手风琴折叠面板 (Smooth Accordions) ---
  const accordionItems = document.querySelectorAll('.accordion-item');
  accordionItems.forEach((item) => {
    const trigger = item.querySelector('.accordion-trigger');
    if (trigger) {
      trigger.addEventListener('click', () => {
        const isActive = item.classList.contains('active');
        item.classList.toggle('active', !isActive);
        sfx.play('click');
      });
    }
  });

  // --- 12. 合作意向快速拼装器 (Collab Kickstart) ---
  const dirPills = document.querySelectorAll('#collab-direction-options .opt-pill');
  const visitorNameInput = document.getElementById('visitor-name');
  const visitorTopicInput = document.getElementById('visitor-topic');
  const previewTextEl = document.getElementById('builder-preview-text');
  const btnCopyCollab = document.getElementById('btn-copy-collab');

  let currentDir = '原型开发与网站';

  function updateCollabPreview() {
    if (!previewTextEl) return;
    const name = (visitorNameInput && visitorNameInput.value.trim()) || '朋友';
    const topic = (visitorTopicInput && visitorTopicInput.value.trim()) || '近期想探讨一个具体想法';
    previewTextEl.textContent = `嗨 Finn，我是${name}，在你的个人网站上看到了关于【${currentDir}】的内容，想和你聊聊：${topic}。方便时聊聊！`;
  }

  dirPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      dirPills.forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      currentDir = pill.getAttribute('data-dir');
      sfx.play('click');
      updateCollabPreview();
    });
  });

  if (visitorNameInput) visitorNameInput.addEventListener('input', updateCollabPreview);
  if (visitorTopicInput) visitorTopicInput.addEventListener('input', updateCollabPreview);

  if (btnCopyCollab && previewTextEl) {
    btnCopyCollab.addEventListener('click', () => {
      copyText(previewTextEl.textContent.trim(), '沟通文案已复制，可直接发送！');
    });
  }

  // --- 13. 统一模态框锁滚与焦点管理 (Modal Scroll Lock & Focus Restore) ---
  const activeModals = new Set();
  const focusReturnMap = new WeakMap();

  function syncBodyScrollLock() {
    if (activeModals.size > 0) {
      if (!document.body.dataset.scrollLocked) {
        const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
        document.body.dataset.scrollLocked = 'true';
        document.body.style.overflow = 'hidden';
        if (scrollbarWidth > 0) {
          document.body.style.paddingRight = `${scrollbarWidth}px`;
        }
      }
    } else if (document.body.dataset.scrollLocked) {
      delete document.body.dataset.scrollLocked;
      document.body.style.overflow = '';
      document.body.style.paddingRight = '';
    }
  }

  function registerModalOpen(modalEl) {
    if (!modalEl) return;
    if (!activeModals.has(modalEl)) {
      focusReturnMap.set(modalEl, document.activeElement);
    }
    activeModals.add(modalEl);
    syncBodyScrollLock();
  }

  function registerModalClose(modalEl) {
    if (!modalEl) return;
    activeModals.delete(modalEl);
    syncBodyScrollLock();
    const prevEl = focusReturnMap.get(modalEl);
    if (prevEl && typeof prevEl.focus === 'function' && document.contains(prevEl)) {
      prevEl.focus({ preventScroll: true });
    }
    focusReturnMap.delete(modalEl);
  }

  // --- 13.0 微信二维码全屏 Lightbox 弹窗 ---
  const qrImgContainer = document.getElementById('qr-img-container');
  const qrModal = document.getElementById('qr-modal');
  const modalCloseBtn = document.getElementById('modal-close-btn');

  function openQrModal() {
    if (qrModal) {
      registerModalOpen(qrModal);
      qrModal.classList.add('open');
      qrModal.setAttribute('aria-hidden', 'false');
      sfx.play('click');
    }
  }

  function closeQrModal() {
    if (qrModal) {
      qrModal.classList.remove('open');
      qrModal.setAttribute('aria-hidden', 'true');
      registerModalClose(qrModal);
      sfx.play('click');
    }
  }

  if (qrImgContainer) {
    qrImgContainer.addEventListener('click', openQrModal);
    qrImgContainer.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openQrModal();
      }
    });
  }
  if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeQrModal);
  if (qrModal) {
    qrModal.addEventListener('click', (e) => {
      if (e.target === qrModal) closeQrModal();
    });
  }

  // --- 13.1 登岛航线票根弹窗 (Boarding Pass Ticket Modal) ---
  const ticketModal = document.getElementById('ticket-modal');
  const ticketCloseBtn = document.getElementById('ticket-close-btn');
  const boardingTicketBtn = document.getElementById('boarding-ticket-btn');
  const heroTicketBtn = document.getElementById('btn-hero-ticket');

  function openTicketModal() {
    triggerHaptic(12);
    if (ticketModal) {
      registerModalOpen(ticketModal);
      ticketModal.classList.add('open');
      ticketModal.setAttribute('aria-hidden', 'false');
      sfx.play('click');
    }
  }

  function closeTicketModal() {
    triggerHaptic(8);
    if (ticketModal) {
      ticketModal.classList.remove('open');
      ticketModal.setAttribute('aria-hidden', 'true');
      registerModalClose(ticketModal);
      sfx.play('click');
    }
  }

  if (boardingTicketBtn) boardingTicketBtn.addEventListener('click', openTicketModal);
  if (heroTicketBtn) heroTicketBtn.addEventListener('click', openTicketModal);
  if (ticketCloseBtn) ticketCloseBtn.addEventListener('click', closeTicketModal);
  if (ticketModal) {
    ticketModal.addEventListener('click', (e) => {
      if (e.target === ticketModal) closeTicketModal();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (certLightboxModal && certLightboxModal.classList.contains('open')) {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepCertLightbox(1);
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepCertLightbox(-1);
        return;
      }
    }
    if (e.key === 'Escape') {
      if (certLightboxModal && certLightboxModal.classList.contains('open')) {
        closeCertLightbox();
        return;
      }
      if (credentialsModal && credentialsModal.classList.contains('open')) {
        closeCredentialsModal();
        return;
      }
      if (qrModal && qrModal.classList.contains('open')) closeQrModal();
      if (ticketModal && ticketModal.classList.contains('open')) closeTicketModal();
    }
  });

  // --- 15. 官方认证证书展台与超清灯箱系统 (Credentials Vault & Lightbox System) ---
  const CERTIFICATES_DATA = [
    {
      id: "aliyun-rag",
      title: "大模型Clouder认证：RAG应用构建及优化",
      enTitle: "RAG Architecture & Retrieval Optimization",
      org: "阿里云官方认证",
      cat: "agent",
      catName: "智能体与 RAG",
      date: "2026.09",
      thumb: "./assets/certificates/aliyun-rag_thumb.webp",
      preview: "./assets/certificates/aliyun-rag_preview.webp",
      full: "./assets/certificates/aliyun-rag_full.png",
      tags: ["检索增强生成", "向量检索", "混合检索", "大模型优化"],
      desc: "针对企业级知识库、多模态文档解析与 RAG 召回链路优化，通过高精度向量切分与重排序实现精准问答闭环。"
    },
    {
      id: "aliyun-bailian-agent",
      title: "大模型Clouder认证：基于百炼平台构建智能体应用",
      enTitle: "Bailian Agent Application Development",
      org: "阿里云官方认证",
      cat: "agent",
      catName: "智能体与 RAG",
      date: "2026.09",
      thumb: "./assets/certificates/aliyun-bailian-agent_thumb.webp",
      preview: "./assets/certificates/aliyun-bailian-agent_preview.webp",
      full: "./assets/certificates/aliyun-bailian-agent_full.png",
      tags: ["百炼平台", "AI Agent", "工作流编排", "Tool Call"],
      desc: "掌握百炼大模型应用开发全生命周期，精通多 Agent 路由、API 工具链插件编排与复杂业务闭环。"
    },
    {
      id: "aliyun-content",
      title: "大模型Clouder认证：利用大模型提升内容生产能力",
      enTitle: "LLM-Driven Content Generation & Knowledge Management",
      org: "阿里云官方认证",
      cat: "agent",
      catName: "智能体与 RAG",
      date: "2026.09",
      thumb: "./assets/certificates/aliyun-content_thumb.webp",
      preview: "./assets/certificates/aliyun-content_preview.webp",
      full: "./assets/certificates/aliyun-content_full.png",
      tags: ["内容生产", "知识管理", "结构化Prompt", "自动化流"],
      desc: "运用大模型上下文工程与结构化模板体系，将碎片化灵感高效转化为高价值文章、脚本与运营资产。"
    },
    {
      id: "huawei-deepseek-dify",
      title: "华为云微认证：基于DeepSeek和Dify实现智能拍照解题",
      enTitle: "Intelligent OCR & Reasoning with DeepSeek & Dify",
      org: "华为云官方微认证",
      cat: "agent",
      catName: "智能体与 RAG",
      date: "2026.09",
      thumb: "./assets/certificates/huawei-deepseek-dify_thumb.webp",
      preview: "./assets/certificates/huawei-deepseek-dify_preview.webp",
      full: "./assets/certificates/huawei-deepseek-dify_full.png",
      tags: ["DeepSeek", "Dify", "拍照解题", "多模态 Agent"],
      desc: "将华为云视觉 OCR、DeepSeek 高推理大模型与 Dify 编排引擎有机结合，打造端到端多模态解题智能体应用。"
    },
    {
      id: "aliyun-pai-artlab",
      title: "大模型Clouder认证：基于PAI ArtLab的AIGC设计基础",
      enTitle: "PAI ArtLab AIGC Generative Design",
      org: "阿里云官方认证",
      cat: "vision",
      catName: "多模态与视觉",
      date: "2026.09",
      thumb: "./assets/certificates/aliyun-pai-artlab_thumb.webp",
      preview: "./assets/certificates/aliyun-pai-artlab_preview.webp",
      full: "./assets/certificates/aliyun-pai-artlab_full.png",
      tags: ["PAI-ArtLab", "文生图", "LoRA微调", "视觉资产"],
      desc: "熟练运用阿里 PAI-ArtLab 设计平台，精通文生图参数调优、ControlNet 精准控形及商业设计二创。"
    },
    {
      id: "aliyun-vision-adv",
      title: "人工智能Clouder认证：VISION人工智能设计（进阶）",
      enTitle: "Vision AI Advanced Generative Design",
      org: "阿里云官方认证",
      cat: "vision",
      catName: "多模态与视觉",
      date: "2026.09",
      thumb: "./assets/certificates/aliyun-vision-adv_thumb.webp",
      preview: "./assets/certificates/aliyun-vision-adv_preview.webp",
      full: "./assets/certificates/aliyun-vision-adv_full.png",
      tags: ["高阶扩散模型", "多模态视觉", "商业质感", "风格迁移"],
      desc: "深入掌握高阶扩散模型提示词范式、分层采样控制与光影质感调教，输出工业级高质量视觉作品。"
    },
    {
      id: "aliyun-vision-intro",
      title: "人工智能Clouder认证：VISION人工智能设计（入门）",
      enTitle: "Vision AI Design & Creative Practice",
      org: "阿里云官方认证",
      cat: "vision",
      catName: "多模态与视觉",
      date: "2026.09",
      thumb: "./assets/certificates/aliyun-vision-intro_thumb.webp",
      preview: "./assets/certificates/aliyun-vision-intro_preview.webp",
      full: "./assets/certificates/aliyun-vision-intro_full.png",
      tags: ["AI视觉入门", "画面构图", "色彩基调", "创意发散"],
      desc: "夯实 AI 视觉生成基础理论，理解采样步数、CFG Scale 与随机种子的交互机制与创意实现。"
    },
    {
      id: "aliyun-spring-ai",
      title: "大模型Clouder认证：Spring AI 应用开发（入门）",
      enTitle: "Spring AI Enterprise Integration",
      org: "阿里云官方认证",
      cat: "cloud",
      catName: "云底座与架构",
      date: "2026.09",
      thumb: "./assets/certificates/aliyun-spring-ai_thumb.webp",
      preview: "./assets/certificates/aliyun-spring-ai_preview.webp",
      full: "./assets/certificates/aliyun-spring-ai_full.png",
      tags: ["Spring AI", "工程化落地", "模型抽象层", "API 集成"],
      desc: "掌握 Java / Spring 生态与主流大模型服务的标准化接入方案，构建企业级工程化大模型落地底座。"
    },
    {
      id: "aliyun-polardb",
      title: "云原生数据库Clouder认证：阿里云PolarDB数据库管理软件（分布式版）V2.0",
      enTitle: "PolarDB Distributed Cloud Database V2.0",
      org: "阿里云官方认证",
      cat: "cloud",
      catName: "云底座与架构",
      date: "2026.09",
      thumb: "./assets/certificates/aliyun-polardb_thumb.webp",
      preview: "./assets/certificates/aliyun-polardb_preview.webp",
      full: "./assets/certificates/aliyun-polardb_full.png",
      tags: ["PolarDB", "分布式数据库", "存储计算分离", "高可用架构"],
      desc: "掌握云原生分布式数据库计算与存储解耦架构、读写分离、并行执行与高并发场景运维核心技能。"
    },
    {
      id: "huawei-prompt",
      title: "华为云微认证：大模型的咒语-Prompt工程",
      enTitle: "LLM Prompt Engineering Mastery",
      org: "华为云官方微认证",
      cat: "cloud",
      catName: "云底座与架构",
      date: "2026.09",
      thumb: "./assets/certificates/huawei-prompt_thumb.webp",
      preview: "./assets/certificates/huawei-prompt_preview.webp",
      full: "./assets/certificates/huawei-prompt_full.png",
      tags: ["Prompt工程", "思维链(CoT)", "Few-Shot", "防御注入"],
      desc: "系统掌握结构化提示词设计范式、角色设定原则、思维链推理激发以及复杂业务条件约束引导技巧。"
    }
  ];

  const credentialsModal = document.getElementById('credentials-modal');
  const credentialsOpenBtn = document.getElementById('open-credentials-modal');
  const credentialsCloseBtn = document.getElementById('credentials-close-btn');
  const credentialsGrid = document.getElementById('credentials-grid');
  const credentialsScrollArea = document.getElementById('credentials-scroll-area');
  const filterTabs = document.querySelectorAll('.filter-tab');

  const certLightboxModal = document.getElementById('cert-lightbox-modal');
  const certLightboxCloseBtn = document.getElementById('cert-lightbox-close-btn');
  const certLightboxStage = document.getElementById('cert-lightbox-stage');
  const certLightboxImg = document.getElementById('cert-lightbox-img');
  const certLightboxOrg = document.getElementById('cert-lightbox-org');
  const certLightboxCounter = document.getElementById('cert-lightbox-counter');
  const certLightboxTitle = document.getElementById('cert-lightbox-title');
  const certLightboxTags = document.getElementById('cert-lightbox-tags');
  const certLightboxFullLink = document.getElementById('cert-lightbox-full-link');
  const certPrevBtn = document.getElementById('cert-lightbox-prev');
  const certNextBtn = document.getElementById('cert-lightbox-next');
  const certMobilePrevBtn = document.getElementById('cert-mobile-prev');
  const certMobileNextBtn = document.getElementById('cert-mobile-next');

  let currentCertFilter = 'all';
  let currentFilteredCerts = CERTIFICATES_DATA;
  let currentCertIndex = 0;

  function renderCertificates(filter = 'all') {
    if (!credentialsGrid) return;
    currentFilteredCerts = filter === 'all'
      ? CERTIFICATES_DATA
      : CERTIFICATES_DATA.filter(item => item.cat === filter);

    credentialsGrid.innerHTML = currentFilteredCerts.map((cert, idx) => `
      <div class="cert-card" data-cert-id="${cert.id}" data-cert-index="${idx}" tabindex="0" role="button" aria-label="查看 ${cert.title} 证书">
        <div class="cert-card-media">
          <img src="${cert.thumb}" alt="${cert.title}" class="cert-card-img" loading="lazy">
          <span class="cert-badge-org">${cert.org.replace('官方认证', '').replace('官方微认证', '')}</span>
          <div class="cert-hover-overlay">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line><line x1="11" y1="8" x2="11" y2="14"></line><line x1="8" y1="11" x2="14" y2="11"></line></svg>
            <span>点击查看超清证书</span>
          </div>
        </div>
        <div class="cert-card-body">
          <h4 class="cert-card-title">${cert.title}</h4>
          <span class="cert-card-en">${cert.enTitle}</span>
          <p class="cert-card-desc">${cert.desc}</p>
          <div class="cert-card-tags">
            ${cert.tags.map(t => `<span class="cert-tag-pill">${t}</span>`).join('')}
          </div>
          <div class="cert-card-footer">
            <span class="cert-card-date">${cert.date}</span>
            <span class="cert-card-action">查验凭证 →</span>
          </div>
        </div>
      </div>
    `).join('');

    if (credentialsScrollArea) {
      credentialsScrollArea.scrollTop = 0;
    }

    // 绑定卡片点击打开灯箱
    credentialsGrid.querySelectorAll('.cert-card').forEach(card => {
      const openCard = () => {
        const idx = Number(card.getAttribute('data-cert-index')) || 0;
        openCertLightboxByIndex(idx);
      };
      card.addEventListener('click', openCard);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openCard();
        }
      });
    });
  }

  function openCredentialsModal() {
    triggerHaptic(12);
    if (credentialsModal) {
      registerModalOpen(credentialsModal);
      credentialsModal.classList.add('open');
      credentialsModal.setAttribute('aria-hidden', 'false');
      sfx.play('click');
      renderCertificates(currentCertFilter);
    }
  }

  function closeCredentialsModal() {
    triggerHaptic(8);
    if (credentialsModal) {
      credentialsModal.classList.remove('open');
      credentialsModal.setAttribute('aria-hidden', 'true');
      registerModalClose(credentialsModal);
      sfx.play('click');
    }
  }

  function populateCertLightbox(cert, index, total, animateSwitch = false) {
    if (!cert || !certLightboxImg) return;
    const applyContent = () => {
      certLightboxImg.src = cert.preview;
      certLightboxImg.alt = cert.title;
      if (certLightboxOrg) certLightboxOrg.textContent = cert.org;
      if (certLightboxCounter) {
        const curStr = String(index + 1).padStart(2, '0');
        const totStr = String(total).padStart(2, '0');
        certLightboxCounter.textContent = `${curStr} / ${totStr}`;
      }
      if (certLightboxTitle) certLightboxTitle.textContent = cert.title;
      if (certLightboxFullLink) certLightboxFullLink.href = cert.full;
      if (certLightboxTags) {
        certLightboxTags.innerHTML = cert.tags.map(t => `<span class="cert-tag-pill">${t}</span>`).join('');
      }
    };

    if (animateSwitch && !prefersReducedMotion) {
      certLightboxImg.classList.add('is-switching');
      setTimeout(() => {
        applyContent();
        certLightboxImg.classList.remove('is-switching');
      }, 110);
    } else {
      applyContent();
    }
  }

  function openCertLightboxByIndex(index) {
    if (!currentFilteredCerts.length) return;
    currentCertIndex = ((index % currentFilteredCerts.length) + currentFilteredCerts.length) % currentFilteredCerts.length;
    const cert = currentFilteredCerts[currentCertIndex];
    triggerHaptic(14);
    if (certLightboxModal && certLightboxImg) {
      populateCertLightbox(cert, currentCertIndex, currentFilteredCerts.length, false);
      registerModalOpen(certLightboxModal);
      certLightboxModal.classList.add('open');
      certLightboxModal.setAttribute('aria-hidden', 'false');
      sfx.play('click');
    }
  }

  function stepCertLightbox(delta) {
    if (!currentFilteredCerts.length) return;
    triggerHaptic(8);
    currentCertIndex = ((currentCertIndex + delta) % currentFilteredCerts.length + currentFilteredCerts.length) % currentFilteredCerts.length;
    populateCertLightbox(currentFilteredCerts[currentCertIndex], currentCertIndex, currentFilteredCerts.length, true);
    sfx.play('click');
  }

  function closeCertLightbox() {
    triggerHaptic(8);
    if (certLightboxModal) {
      certLightboxModal.classList.remove('open');
      certLightboxModal.setAttribute('aria-hidden', 'true');
      registerModalClose(certLightboxModal);
      sfx.play('click');
    }
  }

  if (credentialsOpenBtn) {
    credentialsOpenBtn.addEventListener('click', openCredentialsModal);
    credentialsOpenBtn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openCredentialsModal();
      }
    });
  }
  if (credentialsCloseBtn) credentialsCloseBtn.addEventListener('click', closeCredentialsModal);
  if (credentialsModal) {
    credentialsModal.addEventListener('click', (e) => {
      if (e.target === credentialsModal) closeCredentialsModal();
    });
  }

  filterTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      triggerHaptic(8);
      filterTabs.forEach(t => {
        t.classList.remove('active');
        t.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('active');
      tab.setAttribute('aria-selected', 'true');
      currentCertFilter = tab.getAttribute('data-filter') || 'all';
      renderCertificates(currentCertFilter);
      sfx.play('click');
    });
  });

  if (certLightboxCloseBtn) certLightboxCloseBtn.addEventListener('click', closeCertLightbox);
  if (certPrevBtn) certPrevBtn.addEventListener('click', () => stepCertLightbox(-1));
  if (certNextBtn) certNextBtn.addEventListener('click', () => stepCertLightbox(1));
  if (certMobilePrevBtn) certMobilePrevBtn.addEventListener('click', () => stepCertLightbox(-1));
  if (certMobileNextBtn) certMobileNextBtn.addEventListener('click', () => stepCertLightbox(1));

  // 移动端灯箱左右滑动手势 (Swipe Gesture)
  if (certLightboxStage) {
    let touchStartX = 0;
    let touchStartY = 0;
    certLightboxStage.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }, { passive: true });
    certLightboxStage.addEventListener('touchend', (e) => {
      if (!e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        stepCertLightbox(dx < 0 ? 1 : -1);
      }
    }, { passive: true });
  }

  if (certLightboxModal) {
    certLightboxModal.addEventListener('click', (e) => {
      if (e.target === certLightboxModal) closeCertLightbox();
    });
  }

  // 预渲染一次
  renderCertificates('all');

  // --- 14. 动态 Canvas 呼吸波纹与微光星尘背景 ---
  const canvas = document.getElementById('bg-canvas');
  if (canvas) {
    const ctx = canvas.getContext('2d');
    let width, height;
    let particles = [];
    let mouse = { x: -1000, y: -1000 };
    let animFrame;

    function resize() {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
      initParticles();
      if (prefersReducedMotion) drawFrame();
    }

    function initParticles() {
      particles = [];
      const count = Math.floor(Math.min(width, height) / 28);
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          radius: Math.random() * 1.6 + 0.6,
          vx: (Math.random() - 0.5) * 0.3,
          vy: (Math.random() - 0.5) * 0.3,
          alpha: Math.random() * 0.5 + 0.2
        });
      }
    }

    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    }, { passive: true });

    let time = 0;
    function drawFrame() {
      ctx.clearRect(0, 0, width, height);
      const isDark = htmlRoot.getAttribute('data-theme') === 'dark';
      time += 0.008;

      // 绘制轻柔流动波纹（象征岛屿海岸潮汐）
      ctx.beginPath();
      const waveCount = 3;
      for (let w = 0; w < waveCount; w++) {
        ctx.moveTo(0, height * 0.7 + w * 40);
        for (let x = 0; x <= width; x += 40) {
          const waveY =
            height * 0.65 +
            Math.sin(x * 0.002 + time + w) * 35 +
            Math.cos(x * 0.001 - time * 0.8) * 20 +
            w * 40;
          ctx.lineTo(x, waveY);
        }
      }
      ctx.strokeStyle = isDark ? 'rgba(242, 106, 68, 0.04)' : 'rgba(217, 83, 47, 0.035)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // 绘制微光漂移星尘
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!prefersReducedMotion) {
          p.x += p.vx;
          p.y += p.vy;

          if (p.x < 0) p.x = width;
          if (p.x > width) p.x = 0;
          if (p.y < 0) p.y = height;
          if (p.y > height) p.y = 0;

          // 鼠标附近微斥力
          const dx = mouse.x - p.x;
          const dy = mouse.y - p.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 120 && dist > 0) {
            p.x -= (dx / dist) * 1.5;
            p.y -= (dy / dist) * 1.5;
          }
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = isDark
          ? `rgba(242, 106, 68, ${p.alpha * 0.7})`
          : `rgba(217, 83, 47, ${p.alpha * 0.45})`;
        ctx.fill();
      }
    }

    function render() {
      drawFrame();
      if (!prefersReducedMotion) {
        animFrame = requestAnimationFrame(render);
      }
    }

    resize();
    render();

    // 页面不可见时暂停动画以节省电量
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        cancelAnimationFrame(animFrame);
      } else if (!prefersReducedMotion) {
        render();
      }
    });
  }
})();

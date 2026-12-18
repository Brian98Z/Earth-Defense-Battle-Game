# 地球守卫战 · BUILD_BRIEF

targetFinish: whitebox / modern UI prototype
buildStage: whitebox
buildPath: custom

## 平台与范围

- 目标：方屏优先，可移植到移动端、掌机、桌面与其他平台。
- 当前测试运行时：现代浏览器静态页面。
- 核心范围：宽屏最多 12×12 格、小屏 8×8 格视窗、九章独立战场、地球守卫军六类单位与外星入侵军七类单位、移动/攻击/待命/结束回合、防守与夺回设施、阵亡和战败重试、轨道决战。
- 输入：鼠标、键盘快捷键；布局支持窄屏。

## 必须保真

保留回合制战棋、单位差异、射程、弹药、完整度、士气、疲劳、待命和由易到难教学。禁止直接复用原作名称、剧情、角色、地图、文案和素材。

## 运行

```text
toolchain: Node.js 24.20.0 + static HTML/CSS/JS
install: NONE
buildOrExport: NONE
start: npx serve .
modelCheck: node --check app.js
verify: node verify.mjs (Playwright Chromium)
```

## 限制

未验证原生移动端、掌机输入、平台打包、性能、完整 AI、存档、正式资产和联网。

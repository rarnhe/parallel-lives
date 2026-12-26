# Parallel Lives · 在遇见你之前

双线纸剧场，童年、求学、工作各自展开，相遇后同屏。示例是程序绘制的占位剪纸人物与风景，标题为虚构事件，多场景复用纸板，未包含私人照片。

## Windows 快速选择

| 你的目标 | 下载内容 | 需要准备 |
|---|---|---|
| 直接播放 | ParallelLives-Windows.zip | Edge 或 Chrome，更新素材时另需 Node.js 24 |
| 修改代码、重新构建 HTML、运行测试 | 源码 ZIP 或 Git 仓库 | Node.js 24、npm、Playwright Chromium |
| 导出带音乐的正式 MP4 | 同上 | 另加 FFmpeg 和 ffprobe |

下文使用 Windows **命令提示符（CMD）**。按 Win + R，输入 cmd 并回车。路径含空格时保留双引号。

## 一、免安装播放

1. 登录 GitHub，在 [Actions](https://github.com/rarnhe/parallel-lives/actions/workflows/test.yml) 选择最新成功运行，下载并完整解压 ParallelLives-Windows。
2. 双击 **index.html**，浏览器直接播放上次打包好的故事，无需选目录、联网或安装软件。
3. 更换照片或文字后，双击同目录的 **启动.cmd**。它用 Node.js 24 运行 sync.cjs，扫描旁边的 assets，创建或更新 index.json，重新生成 HTML 后自动打开。无需 npm install。文件夹应可写。

请保持 index.html 与 assets 相邻。图片、音乐均按相对路径按需加载。替换同名图片后刷新即可。增加、改名或删除文件和修改 index.json 后，请运行启动.cmd 同步目录清单与文字。直接双击网页采用 Canvas 本地预览，浏览器不允许 file 页面读回跨文件像素，人物对齐和阴影会与正式版略有区别。录制预览请使用 npm run dev，正式版通过 Playwright 将目录映射为同源资源，使用 Three.js WebGL，不开放系统端口。

点击或 → 推进，← 回退，↑ ↓ 切章节，A 自动播放或暂停，空格单步或暂停，Home/R 重播，End 结尾，F 全屏，H 控制条，D 时间，M 静音。拖动进度条定位。录制预览只含画面，受实时性能影响。可将有授权的 music.mp3 放在素材根目录。建议婚礼前导出正式视频备份。

## 二、准备和替换素材

**命名**　前三位为章节和两位序号，第四位 L 男方、R 女方，其他或空为合屏。101L_风筝 与 101R_花园 同步，缺号侧停在上一幕。第四章直接写 401 或 401_相遇，无需 J。标题跟随剪影，第四章固定居中。样例前 46 个目录各含六张等大 PNG，独立画幅 1∶1，共同画幅 2∶1。0 为局部环境，背景留透明，1 至 3 为远中近景，4 和 4-1 为主角两种姿势。
### 转场与合影收藏

- 日常场景使用水平视差。左侧布景向左、右侧布景向右，亲友保持原姿态和亮度。主角用 4-1.png 过渡。普通双栏换景为 1.6 秒，合屏后为 2.4 秒。缺号的一侧留在原处。
- 场景名含「父母、家人、全家、长辈、爷爷、奶奶、外公、外婆、合影、生日、毕业、求婚、领证、婚礼、收藏」任一词，或童年、求学章节结束时，会把城市背景和 0～4.png 合成带米白边的照片。可用 103L_收藏_小溪 这样的文件夹名指定收藏。判断依据是文件夹名和章节，不会识别照片里的人。改名后请同步修改 index.json 中对应的键，以保留说明。
- 有收藏时该轮为 3.2 秒。工作转相遇优先使用 4 秒合屏，第四章最后一幕用 4 秒落到桌面作为封面。两次特殊转场不额外收藏。
- 第五章先播放 501 最前面的两张照片，接着按故事顺序重现收藏，同一轮先左后右，再继续播放 501 剩余照片。收藏按需从原图重建，不生成额外文件。样例有 8 张收藏和 8 张原有照片。


**城市背景**　assets 根目录 1L/1R、2L/2R、3L/3R 分别为天门/常德、武汉/厦门、惠州/深圳，4.png 复制深圳图，5.png 为两广。示例是绘本风格概念图，正式制作可替换为高清 2∶1 PNG。请勿删除文件扩展名。

**第五章 · 照片树**　将 JPG、PNG、WebP 放入 dist/assets/501，按文件名自然排序，建议照片长边控制在 1600–2048 像素。使用 ↓ 跳到第五章，按 A 播放。示例使用城市插画代替私人照片。

- 左侧照片树持续上移。新照片先放大到落定尺寸的约 1.66 倍，再缩回、轻弹一次，左右交错叠放。文件名决定 ±7° 内的倾角，预览、倒放定位及 MP4 导出共用同一时间轴。
- 照片密集时每 420 毫秒进入一张。第五章时长取「（501 照片数 + 收藏数）× 0.42 秒 + 1.8 秒」和「5 秒 + 信件字符数 × 0.22 秒」中的较大值。照片较少时自动延长展示时间。最后一张落定后，照片树减速停住。
- 501 的文字坐标是右侧信纸内的行首，按数组顺序逐字显现。照片限定在左侧区域，长信请自行分段检查排版。
- 播放器只保留当前及之前最多 8 张相纸，另预读 2 张。直接跳转会重建目标位置的可见部分。原图仍需解码，超大照片建议先缩小副本。

**旧工程升级**　请先备份。旧 dist/assets 中 1L01 等目录迁移为 101L，旧 parallel-lives.json 的同名说明自动对应。首次从源码构建复制示例，以后直接维护 dist/assets，不覆盖已替换的图片。

### index.json

第一次构建或运行启动脚本时，按有效场景目录名自然排序建表。每个目录默认两行空文字，可增加任意条或使用空数组。示例片段如下。

~~~json
{
  "101L_风筝": [
    {"text":"那年夏天", "x":0.5, "y":0.12},
    {"text":"第一次放风筝", "x":0.5, "y":0.20}
  ],
  "101R_花园": [],
  "401_相遇": [{"text":"我们相遇了", "x":0.5, "y":0.15}]
}
~~~

坐标是文字中心，范围 0 到 1，原点在各自画面左上角。左右分屏各用自己的宽度，合屏用整个故事区，均不含状态条。靠近边缘的文字会裁切。说明文字随底图淡出，进入正式视频。

每次同步按完整文件夹名保留文字并重排，新增目录自动补齐。移除或改名时会在同目录备份旧 JSON 为带时间戳的 .bak，改名后可手动迁移原文字。格式或坐标错误会停止生成，修正后重试。

## 三、从源码安装和运行

### 1. 获取源码

下载 [PR 分支源码 ZIP](https://github.com/rarnhe/parallel-lives/archive/refs/heads/feat/paper-theatre.zip) 并解压，将含 package.json 和 package-lock.json 的目录作为项目根目录。下文假设为 D:\Wedding\parallel-lives。

也可安装 [Git for Windows](https://git-scm.com/download/win)，在 PR 分支存在期间使用以下命令。合并后可去掉 --branch feat/paper-theatre 使用默认分支。

~~~bat
if not exist D:\Wedding mkdir D:\Wedding
cd /d D:\Wedding
git clone --branch feat/paper-theatre https://github.com/rarnhe/parallel-lives.git
cd parallel-lives
~~~

### 2. 配置 Node.js 和 npm

在 [Node.js 24 下载目录](https://nodejs.org/dist/latest-v24.x/) 选择适合电脑架构的 Windows 安装包。常见 Intel/AMD 64 位电脑选 x64.msi，安装时保留 npm 和 PATH 选项，完成后重新打开 CMD。

使用便携版时，下载 win-x64.zip 并解压。假设将含 node.exe、npm.cmd 和 npx.cmd 的文件夹命名为 D:\Tools\node24，在当前 CMD 执行以下命令。

~~~bat
set "PATH=D:\Tools\node24;%PATH%"
~~~

检查实际使用的程序。若安装了多个 Node 版本，确认 where node 第一项和 node -v 对应所选的 24.x。

~~~bat
where node
where npm
where npx
node -v
npm -v
npx -v
~~~

set 只在当前 CMD 生效。长期使用可通过 Win + R → sysdm.cpl → 高级 → 环境变量 → 用户变量 Path → 编辑 → 新建，添加工具所在文件夹，保留原有条目，重新打开 CMD。

### 3. 安装项目依赖、编译和测试

首次安装依赖和下载 Chromium 需要联网。Three.js、TypeScript、esbuild 和 Playwright 由项目管理，无需全局安装，也无需 Python 来播放已有素材。

~~~bat
cd /d "D:\Wedding\parallel-lives"
npm ci
npx playwright install chromium
npm run build
npm test
type test_report.md
~~~

全部程序输出位于 dist。首次构建从根目录复制示例到 dist/assets，之后以 dist/assets 为准，重新构建不会覆盖照片。测试使用原始示例，请在替换之前运行。报告末尾应为 PASS。

### 4. 运行

开发预览会重新构建并自动载入 dist/assets。关闭浏览器窗口后结束。

~~~bat
npm run dev
~~~

仅更新 HTML 和 JSON 可在项目根目录运行 npm start。Windows 还可运行以下命令同步并打开页面。

~~~bat
dist\启动.cmd
~~~

## 四、导出正式 MP4

从 [FFmpeg 下载页](https://ffmpeg.org/download.html#build-windows) 的 Windows builds 入口下载包含 ffmpeg.exe 和 ffprobe.exe 的预编译包。解压后将实际 bin 目录加入 PATH，例如：

~~~bat
set "PATH=D:\Tools\ffmpeg\bin;%PATH%"
where ffmpeg
where ffprobe
ffmpeg -version
ffprobe -version
ffmpeg -encoders | findstr libx264
~~~

回到源码根目录，确保已完成第三节安装和构建。参数依次为输出文件、素材根目录、宽度（1920 或 3840）、帧率（30 或 60）。下列命令任选一条，输出目录须已存在。

~~~bat
cd /d "D:\Wedding\parallel-lives"
npm run export -- dist/wedding.mp4 dist/assets 1920 30
npm run export -- dist/master.mp4 dist/assets 3840 60
~~~

指定目标文件会覆盖同名文件。导出按固定时间取帧，H.264/yuv420p，存在背景音乐时混入 AAC。默认示例含 29 轮纸剧场和 1 段照片树动画，约 4 分钟，4K 软件渲染可能耗时较长。
导出也会同步 dist 下的 JSON 和 HTML。若传入其他目录，会按该目录重新生成当前项目，建议为不同项目分别保存 dist。检查成片规格可运行以下命令。

~~~bat
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,duration "dist\wedding.mp4"
~~~

## 五、Windows 常见问题

| 现象 | 处理 |
|---|---|
| npm 不是内部或外部命令 | 在 CMD 中检查 where npm，确认 PATH 指向含 npm.cmd 的目录。PowerShell 遇到脚本策略提示时可直接使用 npm.cmd 和 npx.cmd |
| npm ci 找不到 package.json | 使用 cd /d 进入源码根目录，先执行 dir package*.json |
| HTML 内容没更新 | 在同一目录运行启动.cmd，检查 node -v 及报错 |
| 浏览器找不到 Chromium | 在当前账户和项目目录重新执行 npx playwright install chromium |
| 打开后提示缺少 PNG | 检查 dist/assets，核对 4-1.png 等文件名 |
| 画面空白或 WebGL2 初始化失败 | 检查浏览器图形加速和显卡驱动，现场备好本地 MP4 |
| 导出提示找不到 ffmpeg | 在运行 npm 的同一个 CMD 中执行 where ffmpeg，核对 bin 路径 |

## 六、架构与调试

domain 定义同步和帧求值，application 校验素材，adapters 实现 Three.js 分区舞台，hosts 组装 HTML 和浏览器程序。scripts/sync.mjs 生成离线快照，scripts/movie.mjs 负责导出。

D 进入调试后，Shift + 左右键独立预览对应轨道，Ctrl + 左右键跳转关键点。再次 D 恢复正式时间轴。

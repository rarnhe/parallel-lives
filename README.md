# Parallel Lives · 在遇见你之前

双线纸剧场，童年、求学、工作各自展开，相遇后同屏。示例是程序绘制的占位剪纸人物与风景，标题为虚构事件，多场景复用纸板，未包含私人照片。

## Windows 快速选择

| 你的目标 | 下载内容 | 需要准备 |
|---|---|---|
| 直接播放、录制无声预览 | ParallelLives-Windows.zip | Edge 或 Chrome，更新素材时另需 Node.js 24 |
| 修改代码、重新构建 JS、运行测试 | 源码 ZIP 或 Git 仓库 | Node.js 24、npm、Playwright Chromium |
| 导出带音乐的正式 MP4 | 同上 | 另加 FFmpeg 和 ffprobe |

下文使用 Windows **命令提示符（CMD）**。按 Win + R，输入 cmd 并回车。路径含空格时保留双引号。

## 一、免安装播放

1. 登录 GitHub，在 [Actions](https://github.com/rarnhe/parallel-lives/actions/workflows/test.yml) 选择最新成功运行，下载并完整解压 ParallelLives-Windows。
2. 双击 **parallel-lives.html**，浏览器直接播放上次打包好的故事，无需选目录、联网或安装软件。
3. 更换照片或文字后，双击同目录的 **启动.cmd**。它用 Node.js 24 运行 sync.cjs，扫描旁边的 assets，创建或更新 parallel-lives.json，重新生成 HTML 后自动打开。无需 npm install。文件夹应可写。

普通浏览器不能静默枚举本地目录或改写 JSON。单独双击 HTML 只读内嵌快照，刷新网页也不会重新扫描磁盘。分享 HTML 就等于分享其中的所有图片和音乐。大批高清照片会增加文件大小和内存占用，建议先按展示分辨率缩图。

点击或 → 推进，← 回退，↑ ↓ 切章节，A 自动播放或暂停，空格单步或暂停，Home/R 重播，End 结尾，F 全屏，H 控制条，D 时间，M 静音。拖动进度条定位。录制预览只含画面，受实时性能影响。可将有授权的 music.mp3 放在素材根目录。建议婚礼前导出正式视频备份。

## 二、准备和替换素材

复制 assets 到仓库外再替换。1L、2L、3L 为男方，1R、2R、3R 为女方，亦接受 L1 等，4 为共同；前缀后接数字序号和可选下划线标题。每个目录六张等大 PNG，独立 2048×2048，共同 4096×2048，允许同比缩放。保持完整透明画布，底图 0 补全遮挡，1 至 3 由远到近，4 主人公，4-1 迈步姿态。主角脚底推荐 (0.5,0.86)。合屏后人物层包含两个人。已有样例无需重建，scripts/samples.py 供安装 Pillow 后在空目录复现。

### parallel-lives.json

第一次构建或运行启动脚本时，按有效场景目录名自然排序建表。每个目录默认两行空文字，可增加任意条或使用空数组。示例片段如下。

~~~json
{
  "1L01_风筝": [
    {"text":"那年夏天", "x":0.5, "y":0.12},
    {"text":"第一次放风筝", "x":0.5, "y":0.20}
  ],
  "1R01_花园": [],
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

指定目标文件会覆盖同名文件。导出按固定时间取帧，H.264/yuv420p，存在背景音乐时混入 AAC。默认示例 29 轮共 213.8 秒，4K 软件渲染可能耗时较长。
导出也会同步 dist 下的 JSON 和 HTML。若传入其他目录，会按该目录重新生成当前项目，建议为不同项目分别保存 dist。检查成片规格可运行以下命令。
若使用第一条自定义素材命令，可检查成片规格。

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


# Parallel Lives · 在遇见你之前

双线纸剧场，童年、求学、工作各自展开，相遇后同屏。示例是程序绘制的占位剪纸人物与风景，标题为虚构事件，多场景复用纸板，未包含私人照片。

## Windows 快速选择

| 你的目标 | 下载内容 | 需要准备 |
|---|---|---|
| 现场播放、替换照片、录制无声预览 | ParallelLives-Windows.zip | Windows Script Host、Edge 或 Chrome |
| 修改代码、重新构建 JS、运行测试 | 源码 ZIP 或 Git 仓库 | Node.js 24、npm、Playwright Chromium |
| 导出带音乐的正式 MP4 | 同上 | 另加 FFmpeg 和 ffprobe |

下文使用 Windows **命令提示符（CMD）**。按 Win + R，输入 cmd 并回车。路径含空格时保留双引号。

## 一、免安装播放

1. 登录 GitHub，打开 [Actions](https://github.com/rarnhe/parallel-lives/actions/workflows/test.yml)，选择对应分支上成功的运行，在 Artifacts 下载 **ParallelLives-Windows**。也可直接打开[首次通过完整验证的运行](https://github.com/rarnhe/parallel-lives/actions/runs/50485298940)。旧产物过期时可按下文从源码构建。
2. 将 ZIP 全部解压到 D:\Wedding\Player，确认该目录下直接包含 dist 和 assets。GitHub 的 Code → Download ZIP 是源码包，需自行构建。
3. 在 CMD 切换到解压目录并检查系统脚本宿主。

~~~bat
cd /d "D:\Wedding\Player"
where cscript
dir dist\ParallelLives_cscript.js
~~~

先检查素材，再启动播放器。原始示例校验成功会输出 46，换成自己的素材后数量会不同。

~~~bat
cscript //nologo //E:JScript dist\ParallelLives_cscript.js --validate assets
cscript //nologo //E:JScript dist\ParallelLives_cscript.js
~~~

Windows 需启用 WSH JScript，默认浏览器需支持 WebGL2 和目录选择。打开后选择整个 assets 目录。启动器在系统临时目录写入一个自包含 HTML，可在关页后删除。无 DLL、服务、端口、CDN 或 API。验证命令仅检查文件名，页面还检查 PNG 头及画布，损坏的图像数据可能到解码时才报错。

点击或 → 推进，← 回退，↑ ↓ 切章节，A 自动播放或暂停，空格单步或暂停，Home/R 重播，End 结尾，F 全屏，H 控制条，D 时间，M 静音。拖动进度条定位。录制预览只含画面，受实时性能影响。可将有授权的 music.mp3 放在素材根目录。建议婚礼前导出正式视频备份。

## 二、准备和替换素材

复制 assets 到仓库外再替换。1L、2L、3L 为男方，1R、2R、3R 为女方，亦接受 L1 等，4 为共同；前缀后接数字序号和可选下划线标题。每个目录六张等大 PNG，独立 2048×2048，共同 4096×2048，允许同比缩放。保持完整透明画布，底图 0 补全遮挡，1 至 3 由远到近，4 主人公，4-1 迈步姿态。主角脚底推荐 (0.5,0.86)。合屏后人物层包含两个人。已有样例无需重建，scripts/samples.py 供安装 Pillow 后在空目录复现。

可选 assets/story.json：

~~~json
{
 "playback":{"synchronization":"chapter","holdMs":5000,"transitionMs":2400,"mergeMs":4000},
 "paper":{"hinge":"alpha-bottom","shadow":true},
 "character":{"autoAlign":true},
 "progress":{"visible":true,"leftColor":"#537e91","rightColor":"#d88974","jointColor":"#ad7735"}
}
~~~

final 表示仅最终同步。canvas-bottom 改用画布底边。每场景可放 scene.json，例如 {"year":"2018","title":"初见","location":"深圳","layers":{"2":{"hingeY":0.78}},"holdMs":6000}。坐标自左上归一化。默认按章节等待，等待侧保持完整图像，最后画面停留。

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

构建生成 dist\ParallelLives_cscript.js 和 out\index.html。测试使用仓库原始 46 个场景，请把私人素材保存在其他目录。Windows 测试会调用真实 cscript，报告末尾应为 PASS。只想重新构建启动器时，安装 npm 依赖后运行 npm run build 即可。

### 4. 运行

开发预览会重新构建并自动载入项目 assets，关闭浏览器窗口后结束。

~~~bat
npm run dev
~~~

验证最终交付方式时，在项目根目录运行以下命令，再手动选择素材目录。

~~~bat
cscript //nologo //E:JScript dist\ParallelLives_cscript.js --profile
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
npm run export -- "out\wedding.mp4" "D:\Wedding\My Photos" 1920 30
npm run export -- out/story.mp4 assets 1920 30
npm run export -- out/master.mp4 assets 3840 60
~~~

指定目标文件会覆盖同名文件。导出按固定时间取帧，H.264/yuv420p，存在背景音乐时混入 AAC。默认示例 29 轮共 213.8 秒，4K 软件渲染可能耗时较长。

若使用第一条自定义素材命令，可检查成片规格。

~~~bat
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,duration "out\wedding.mp4"
~~~

## 五、Windows 常见问题

| 现象 | 处理 |
|---|---|
| npm 不是内部或外部命令 | 在 CMD 中检查 where npm，确认 PATH 指向含 npm.cmd 的目录。PowerShell 遇到脚本策略提示时可直接使用 npm.cmd 和 npx.cmd |
| npm ci 找不到 package.json | 使用 cd /d 进入源码根目录，先执行 dir package*.json |
| 找不到 dist 下的 JS | 检查是否下载了源码包，按第三节运行 npm run build |
| cscript 或 JScript 被系统策略禁用 | 直接用浏览器打开构建生成的 out\index.html，或联系设备管理员 |
| 浏览器找不到 Chromium | 在当前账户和项目目录重新执行 npx playwright install chromium |
| 打开后提示缺少 PNG | 选择包含所有章节文件夹的上级目录，核对 4-1.png 等文件名 |
| 画面空白或 WebGL2 初始化失败 | 检查浏览器图形加速和显卡驱动，现场备好本地 MP4 |
| 导出提示找不到 ffmpeg | 在运行 npm 的同一个 CMD 中执行 where ffmpeg，核对 bin 路径 |

## 六、架构与调试

domain 定义同步和帧求值，application 通过 ports 接收目录、渲染器和时钟，adapters 实现 Three.js 分区舞台与剪影，hosts 组装浏览器和 WSH。scripts/movie.mjs 是独立导出驱动。CI 只对 main 推送和目标为 main 的 PR运行，避免重复执行。每个平台上传报告与关键帧，Linux 附短视频。

D 进入调试后，Shift + 左右键独立预览对应轨道后续素材，Ctrl + 左右键跳转关键点。再次 D 恢复正式时间轴。--profile 显示启动器耗时。
仅在草稿预览中，缺失的 1–3 使用透明占位，缺失的 4-1 复用 4。正式导出始终严格校验。

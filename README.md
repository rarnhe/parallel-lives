# Parallel Lives · 在遇见你之前

双线纸剧场，童年、求学、工作各自展开，相遇后同屏。示例是程序绘制的占位剪纸人物与风景，标题为虚构事件，多场景复用纸板，未包含私人照片。

## Windows 离线播放

从成功的 Actions 下载并解压 ParallelLives-Windows。在解压根目录运行：

~~~bat
cscript //nologo //E:JScript dist\ParallelLives_cscript.js --validate assets
cscript //nologo //E:JScript dist\ParallelLives_cscript.js
~~~

Windows 需启用 WSH JScript，默认浏览器需支持 WebGL2 和目录选择。打开后选择整个 assets 目录。启动器在系统临时目录写入一个自包含 HTML，可在关页后删除。无 DLL、服务、端口、CDN 或 API。验证命令仅检查文件名，页面还检查 PNG 头及画布，损坏的图像数据可能到解码时才报错。

点击或 → 推进，← 回退，↑ ↓ 切章节，A 自动播放或暂停，空格单步或暂停，Home/R 重播，End 结尾，F 全屏，H 控制条，D 时间，M 静音。拖动进度条定位。录制预览只含画面，受实时性能影响。可将有授权的 music.mp3 放在素材根目录。建议婚礼前导出正式视频备份。

## 素材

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

## 制作端

Node 24，npm ci，npx playwright install chromium，npm run build。npm run dev 打开示例。npm test 校验原始 46 目录样例并生成 test_report.md。Linux 测试及正式导出须在 PATH 安装 ffmpeg、ffprobe。

~~~sh
npm run export -- out/story.mp4 assets 1920 30
npm run export -- out/master.mp4 assets 3840 60
~~~

指定目标文件会覆盖同名文件。导出按固定时间取帧，H.264/yuv420p，存在背景音乐时混入 AAC。默认示例 29 轮共 213.8 秒，4K 软件渲染可能耗时较长。

domain 定义同步和帧求值，application 通过 ports 接收目录、渲染器和时钟，adapters 实现 Three.js 分区舞台与剪影，hosts 组装浏览器和 WSH。scripts/movie.mjs 是独立导出驱动。CI 只对 main 推送和目标为 main 的 PR运行，避免重复执行。每个平台上传报告与关键帧，Linux 附短视频。

D 进入调试后，Shift + 左右键独立预览对应轨道后续素材，Ctrl + 左右键跳转关键点。再次 D 恢复正式时间轴。--profile 显示启动器耗时。
仅在草稿预览中，缺失的 1–3 使用透明占位，缺失的 4-1 复用 4。正式导出始终严格校验。

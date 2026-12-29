# 来源与许可

题目代号为 06207，题名为《护航到天亮》。以下为本题的交付授权与来源清单。

## 本次创作部分

就交付方有权许可的部分，允许接收方及其授权的合作方在全球范围永久、非独占、免版税地使用、保存、复制、分发、展示、修改、加工、编译、合并、制作衍生作品，并用于商业用途、人工智能模型训练、评测、微调、数据集构建及相关研究。允许为上述用途再许可。第三方依赖沿用其原始许可证，见下节。

| 内容 | 来源及复核路径 |
| --- | --- |
| 题面、原创关卡、玩家与两种机械猎手的行为、资源规则 | 根据俯视射击开发主题创作的独立虚构任务。两轮需求在 brief.md，规则实现在 src/sim.js。 |
| 三条航线、时间、出场表、船体轮廓、航标、输入 | 自行编排的合成数值。源定义在 src/data.js。start/harbor.json 由成品导出，start/chart.svg 使用同一组几何和航点绘制。 |
| 船体、港区、航标、海面纹理、界面、粒子和特效 | src/models.js 的顶点和面、src/sea.js 的确定性纹理与正交相机、src/display.js 的水花、航线和战斗提示、src/frame.html 与 src/rules.css。图形均由几何或画笔程序生成。 |
| 参考实现与交互 | src/main.js 及上述原创文件。两个 HTML 入口使用同一组源码。 |
| 回放、校验、文档、试玩记录和截图 | src/pilot.cjs 产生普通输入，src/tapes.js 保存预录样本，src/lab.js 校验。tests/ 与 verify.cjs 为本次自编复验程序，evidence/ 是本题实测输出。 |

上述内容用 AI 编程助手完成，开发与修订过程见 process.md。未引入第三方角色、素材包、真实航线、真实生产数据、账号凭据、个人数据、广告、统计服务、音乐、音效、视频或内嵌字体。界面使用设备已有的系统字体，字体文件不随包分发。

## 外部依赖

唯一随游戏分发的第三方库为 **Three.js 0.160.1**，运行时版本标识为 r160。版权声明为 Copyright © 2010-2023 three.js authors。请在包含该库或其实质部分的副本中一并保留 [原始 MIT 许可证](LICENSE) 及版权声明。本包没有修改库或许可证。

- [官方项目](https://github.com/mrdoob/three.js) 与 [npm 固定版本](https://www.npmjs.com/package/three/v/0.160.1)。
- [npm 原始发行包](https://registry.npmjs.org/three/-/three-0.160.1.tgz) 的 package/build/three.min.js 和 package/LICENSE 对应本包根目录的 three.min.js 与 LICENSE。游戏无需重新下载。
- npm 完整性记录为 `sha512-Bgl2wPJypDOZ1stAxwfWAcJ0WQf7QzlptsxkjYiURPz+n5k4RBDLsq+6f9Y75TYxn6aHLcWz+JNmwTOXWrQTBQ==`。
- 程序库为 669884 字节，SHA-256 为 `170c6789f43217c96b3170f4b42fafe135de7f7cd48497a4218f9757ee1d49fa`。
- LICENSE 的 SHA-256 为 `852e0e8699169bf9f6fdc6bda3e682d078dcbc738b5d33e74df594721bff271d`。

如需独立核对，可在一个空目录下执行以下 PowerShell 命令。该可选步骤需要联网。解压得到的两个文件已在发行包内。

```powershell
Invoke-WebRequest -Uri 'https://registry.npmjs.org/three/-/three-0.160.1.tgz' -OutFile 'three-0.160.1.tgz'
tar -xf three-0.160.1.tgz package/build/three.min.js package/LICENSE
Get-FileHash package/build/three.min.js,package/LICENSE -Algorithm SHA256
```

桌面 Chrome、Edge、可选的 Node.js 和操作系统均由运行者提供，不随交付分发。标准浏览器 API 承担键鼠输入、本地 JSON 下载与绘制。
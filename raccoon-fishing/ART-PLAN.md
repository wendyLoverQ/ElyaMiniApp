# 河畔拾遗 · 角色与水面制作计划

以 ElyaMiniApp 55bfbec 的自动垂钓为基线。只读取已有阶段、时钟、天气、竿等级、鱼重、图鉴和营地状态。保留全局空格收竿、判定窗口、暂停、减少动态效果、音效、语言与存档契约。包内运行使用 Three.js r180 的 WebGLRenderer，不依赖在线素材。

## 1. 角色资产

在 Blender 中用头部曲面、眼皮、口鼻、耳廓和环尾构成可辨认的剪影。烘焙局部遮蔽到顶点色，静态褶皱与毛根保留明暗，太阳和灯笼仍由场景计算。眼睛制作闭眼形态键，嘴部制作笑与失落形态键。把动作曲线同模型一起导出为 GLB。构建时核对动作、表情和骨架数据，缺项时中断打包。

## 2. 表演和握竿

以游戏时钟采样 Blender 关键帧，用 AnimationMixer 混合呼吸、抛竿蓄力、咬钩、拉扯、展示和落空。暂停时保持动作时间，低动态设置降低幅度。动作决定肩位，鱼竿握点约束两爪，双骨 IK 和蒙皮负责肘部转折。鱼竿在负载改变时回弹，导环与钓线共享弯曲曲线。

## 3. 毛发与光照

脸颊、尾巴的几何毛尖保留外轮廓，叠加随骨骼变形的短毛层，避开眼睛、鼻尖、服装。利用固定机位，将坐垫与脚下的柔和接触暗部叠加到岩石和草地。保留现有透明画布、环境反射、叶影、动态阳光与夜灯。避免增加全屏后处理。

## 4. 水面和鱼影

以 GPU 双缓冲高度场记录历史波形。浮漂落水、鱼尾、雨滴和出水各自产生扰动。统一表面位移、法线、折射偏移和倒影，限制计算范围在河面。鱼影接近浮漂的路径也驱动水纹。影像与波动不改变上鱼判定。

## 5. 桌面与交付

保留尾巴拖动和透明穿透。限制模拟步长、毛发层数和离屏渲染分辨率，隐藏窗口停止更新，销毁时释放计算纹理与动画绑定。按现有 CLI 契约仅导入一次完整 app 目录，定向读取新包核对身份。旧包删除独立遵循实际数据授权。项目检查限于资产构建、源码与协议静态门禁，实际验收由用户负责。

## 实现依据

- [Three.js 动画与形态键](https://github.com/mrdoob/three.js/blob/r180/examples/webgl_animation_skinning_morph.html) 与 [混合权重](https://github.com/mrdoob/three.js/blob/r180/examples/webgl_animation_skinning_additive_blending.html)
- [Three.js 末端目标及骨链](https://github.com/mrdoob/three.js/blob/r180/examples/webgl_animation_skinning_ik.html)
- [毛壳和轮廓毛片](https://pixl.cs.princeton.edu/pubs/Lengyel_2001_RFO/index.php)
- [Windland 光照烘焙](https://tympanus.net/codrops/2022/04/25/case-study-windland-an-immersive-three-js-experience/)
- [GPU 高度场](https://github.com/mrdoob/three.js/blob/r180/examples/webgl_gpgpu_water.html) 与 [Water2](https://github.com/mrdoob/three.js/blob/r180/examples/jsm/objects/Water2.js)


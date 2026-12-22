// 星湾咖啡馆 · 场景插画与客人形象。全部为本地内联 SVG，不引用外部资源。
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash

export const sceneSvg = `
<svg class="scene-art" viewBox="0 0 900 410" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="wallGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f4e4cd"/><stop offset=".62" stop-color="#efdcc3"/><stop offset="1" stop-color="#e7d1b4"/>
    </linearGradient>
    <linearGradient id="wainscotGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#7c9b8f"/><stop offset="1" stop-color="#66857b"/>
    </linearGradient>
    <linearGradient id="floorGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#c89c6f"/><stop offset=".5" stop-color="#bd8f62"/><stop offset="1" stop-color="#ab7c53"/>
    </linearGradient>
    <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#5f7396"/><stop offset=".38" stop-color="#9b8aa2"/><stop offset=".68" stop-color="#e2a98d"/><stop offset="1" stop-color="#f4cda6"/>
    </linearGradient>
    <linearGradient id="seaGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#7d9fa8"/><stop offset="1" stop-color="#4f6f7c"/>
    </linearGradient>
    <linearGradient id="woodTop" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f0d3ab"/><stop offset="1" stop-color="#d9b184"/>
    </linearGradient>
    <linearGradient id="woodFront" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#b98857"/><stop offset=".45" stop-color="#a97a4b"/><stop offset="1" stop-color="#94673d"/>
    </linearGradient>
    <linearGradient id="brass" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f0d49a"/><stop offset=".5" stop-color="#c9a25f"/><stop offset="1" stop-color="#a67d41"/>
    </linearGradient>
    <linearGradient id="machineGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#5d837b"/><stop offset="1" stop-color="#3d5f58"/>
    </linearGradient>
    <linearGradient id="glassGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fdfbf3" stop-opacity=".62"/><stop offset=".5" stop-color="#e9f2ef" stop-opacity=".28"/>
      <stop offset="1" stop-color="#cfdedd" stop-opacity=".5"/>
    </linearGradient>
    <linearGradient id="ovenGlow" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f7c673"/><stop offset="1" stop-color="#c9762f"/>
    </linearGradient>
    <linearGradient id="doorGlass" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#cfe0dc" stop-opacity=".85"/><stop offset=".55" stop-color="#a9c4c1" stop-opacity=".7"/>
      <stop offset="1" stop-color="#dfeadf" stop-opacity=".85"/>
    </linearGradient>
    <radialGradient id="lampGlow" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#ffe6b0" stop-opacity=".5"/><stop offset="1" stop-color="#ffe6b0" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="sunGlow" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#f6c48c" stop-opacity=".55"/><stop offset="1" stop-color="#f6c48c" stop-opacity="0"/>
    </radialGradient>
    <filter id="softShadow" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#4a2f24" flood-opacity=".22"/>
    </filter>
    <filter id="tinyShadow" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#4a2f24" flood-opacity=".18"/>
    </filter>
    <clipPath id="windowClip">
      <path d="M208 246 V122 A129 129 0 0 1 466 122 V246 Z"/>
    </clipPath>
    <clipPath id="chalkClip"><rect x="58" y="80" width="122" height="108" rx="6"/></clipPath>
  </defs>

  <rect width="900" height="330" fill="url(#wallGrad)"/>
  <g opacity=".22" stroke="#c9a87f" stroke-width="1">
    <path d="M0 40h900M0 96h900M0 152h900M0 208h900M0 264h900"/>
  </g>

  <g class="sun-glow"><circle cx="404" cy="126" r="96" fill="url(#sunGlow)"/></g>

  <g clip-path="url(#windowClip)">
    <rect x="200" y="50" width="280" height="200" fill="url(#skyGrad)"/>
    <g class="stars" fill="#fdf4df">
      <circle cx="250" cy="94" r="1.7"/><circle cx="292" cy="76" r="1.2"/><circle cx="336" cy="104" r="1.5"/>
      <circle cx="382" cy="82" r="1.1"/><circle cx="424" cy="110" r="1.4"/><circle cx="446" cy="78" r="1"/>
      <circle cx="272" cy="132" r="1.1"/><circle cx="316" cy="60" r="1.3"/><circle cx="404" cy="58" r="1.2"/>
    </g>
    <g>
      <circle cx="414" cy="112" r="19" fill="#fbf0d4" opacity=".92"/>
      <circle cx="406" cy="106" r="17" fill="#cfb3a8" opacity=".55"/>
      <circle cx="414" cy="112" r="19" fill="#fbf0d4" opacity=".45"/>
    </g>
    <path d="M200 196 H480 V250 H200 Z" fill="url(#seaGrad)"/>
    <g stroke="#c4dcda" stroke-width="1.4" fill="none" opacity=".5" class="waves">
      <path d="M214 210 q14 -4 28 0 t28 0 t28 0 t28 0"/>
      <path d="M318 226 q14 -4 28 0 t28 0 t28 0"/>
      <path d="M228 238 q14 -4 28 0 t28 0 t28 0"/>
    </g>
    <path d="M228 196 h22 l-3 -10 h-16 Z" fill="#42545c" opacity=".7"/>
    <path d="M239 186 v-12" stroke="#f5e4c6" stroke-width="2" opacity=".8"/>
    <path d="M234 178 l5 -6 l5 6 Z" fill="#f5e4c6" opacity=".8"/>
    <path d="M438 196 q10 -8 22 0 Z" fill="#4c5f64" opacity=".55"/>
    <g opacity=".8">
      <rect x="206" y="122" width="5" height="126" fill="#f2e3c8"/>
      <rect x="464" y="122" width="5" height="126" fill="#f2e3c8"/>
      <rect x="208" y="186" width="258" height="4" fill="#f2e3c8" opacity=".85"/>
      <rect x="335" y="60" width="4" height="188" fill="#f2e3c8" opacity=".85"/>
    </g>
  </g>
  <path d="M206 248 V122 A131 131 0 0 1 468 122 V248" fill="none" stroke="#f7ebd3" stroke-width="9"/>
  <path d="M206 248 V122 A131 131 0 0 1 468 122 V248" fill="none" stroke="#d9c1a0" stroke-width="2"/>

  <g class="curtains" fill="#f2e2c6">
    <path d="M196 58 q22 34 12 76 q-8 34 2 62 h-24 q10 -44 2 -70 q-8 -34 8 -68 Z" opacity=".92"/>
    <path d="M478 58 q-22 34 -12 76 q8 34 -2 62 h24 q-10 -44 -2 -70 q8 -34 -8 -68 Z" opacity=".92"/>
    <path d="M202 92 q6 24 2 44" stroke="#dcc6a6" stroke-width="1.4" fill="none"/>
    <path d="M472 92 q-6 24 -2 44" stroke="#dcc6a6" stroke-width="1.4" fill="none"/>
  </g>
  <g class="window-sill">
    <rect x="196" y="246" width="282" height="14" rx="5" fill="#f3e5ca"/>
    <rect x="196" y="258" width="282" height="5" rx="2.5" fill="#d9bf9b" opacity=".65"/>
    <g class="cat" transform="translate(430 236)">
      <ellipse cx="0" cy="10" rx="22" ry="8" fill="#c9a071" opacity=".35"/>
      <path d="M-18 6 q-2 -14 12 -15 q16 -1 18 12 q1 7 -8 8 h-14 q-8 0 -8 -5 Z" fill="#8d6a4f"/>
      <path d="M-18 4 q-7 -2 -9 5 q-1 4 4 4" fill="none" stroke="#8d6a4f" stroke-width="3" stroke-linecap="round"/>
      <circle cx="6" cy="1" r="7.5" fill="#a27c5c"/>
      <path d="M-1 -5 l2 -6 l4 5 Z" fill="#a27c5c"/><path d="M8 -6 l4 -5 l2 7 Z" fill="#a27c5c"/>
      <path d="M2 2 q2 2 4 0 M9 2 q2 2 4 0" stroke="#4a3526" stroke-width="1.1" fill="none" stroke-linecap="round"/>
      <path d="M6 5 q2 1 4 0" stroke="#4a3526" stroke-width="1" fill="none" stroke-linecap="round"/>
    </g>
    <g class="sill-plant" transform="translate(226 234)">
      <path d="M-9 8 h18 l-3 12 h-12 Z" fill="#b9744f"/>
      <path d="M0 8 q-10 -12 -16 -16 M0 8 q8 -14 14 -18 M0 8 q-2 -16 2 -20" stroke="#5f8a6f" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <ellipse cx="-13" cy="-8" rx="5" ry="3" fill="#79a183" transform="rotate(-30 -13 -8)"/>
      <ellipse cx="11" cy="-11" rx="5" ry="3" fill="#79a183" transform="rotate(28 11 -11)"/>
    </g>
  </g>

  <g class="chalkboard" filter="url(#tinyShadow)">
    <rect x="50" y="72" width="138" height="126" rx="9" fill="#8a6039"/>
    <rect x="56" y="78" width="126" height="112" rx="6" fill="#3d4c44"/>
    <g clip-path="url(#chalkClip)" stroke="#e9e2cf" fill="none" stroke-linecap="round">
      <text x="119" y="102" text-anchor="middle" font-family="Georgia, 'Songti SC', serif" font-size="13" letter-spacing="4" fill="#efe8d5" stroke="none">MENU</text>
      <path d="M74 110 h90" stroke-opacity=".55" stroke-width="1"/>
      <g stroke-opacity=".75" stroke-width="1.1">
        <path d="M74 126 h44 M150 126 h14"/>
        <path d="M74 144 h52 M150 144 h14"/>
        <path d="M74 162 h38 M150 162 h14"/>
      </g>
      <g fill="#efe8d5" stroke="none" font-family="Georgia, serif" font-size="8" opacity=".85">
        <text x="152" y="129">14</text><text x="152" y="147">12</text><text x="152" y="165">13</text>
      </g>
      <path d="M171 86 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 Z" fill="#efe8d5" stroke="none" opacity=".8"/>
    </g>
    <rect x="85" y="192" width="70" height="5" rx="2.5" fill="#6f4c2d"/>
    <path d="M96 191 h14" stroke="#e9e2cf" stroke-width="2" stroke-linecap="round"/>
    <path d="M126 191 h9" stroke="#d9a98a" stroke-width="2" stroke-linecap="round"/>
  </g>

  <g class="pendants" stroke="#e9d8bd">
    <g><path d="M110 0 v46" stroke-width="1.6"/><path d="M92 46 h36 l-6 20 h-24 Z" fill="#3f6862" stroke="none"/><ellipse cx="110" cy="66" rx="20" ry="4" fill="#f6d79c" opacity=".8"/><circle cx="110" cy="74" r="26" fill="url(#lampGlow)"/></g>
    <g><path d="M330 0 v40" stroke-width="1.6"/><path d="M313 40 h34 l-6 18 h-22 Z" fill="#3f6862" stroke="none"/><ellipse cx="330" cy="58" rx="18" ry="4" fill="#f6d79c" opacity=".8"/><circle cx="330" cy="66" r="24" fill="url(#lampGlow)"/></g>
    <g><path d="M620 0 v54" stroke-width="1.6"/><path d="M602 54 h36 l-6 20 h-24 Z" fill="#3f6862" stroke="none"/><ellipse cx="620" cy="74" rx="20" ry="4" fill="#f6d79c" opacity=".8"/><circle cx="620" cy="84" r="28" fill="url(#lampGlow)"/></g>
    <g><path d="M800 0 v66" stroke-width="1.6"/><path d="M782 66 h36 l-6 20 h-24 Z" fill="#3f6862" stroke="none"/><ellipse cx="800" cy="86" rx="20" ry="4" fill="#f6d79c" opacity=".8"/><circle cx="800" cy="96" r="28" fill="url(#lampGlow)"/></g>
  </g>

  <rect y="258" width="900" height="72" fill="url(#wainscotGrad)"/>
  <g stroke="#5a7a70" stroke-width="2" opacity=".5">
    <path d="M0 262 H900"/><path d="M0 324 H900"/>
  </g>
  <g fill="#6f9084">
    <rect x="16" y="270" width="80" height="46" rx="3"/><rect x="112" y="270" width="80" height="46" rx="3"/>
    <rect x="208" y="270" width="80" height="46" rx="3"/><rect x="304" y="270" width="80" height="46" rx="3"/>
    <rect x="400" y="270" width="80" height="46" rx="3"/><rect x="496" y="270" width="80" height="46" rx="3"/>
    <rect x="592" y="270" width="80" height="46" rx="3"/><rect x="688" y="270" width="80" height="46" rx="3"/>
    <rect x="784" y="270" width="80" height="46" rx="3"/>
  </g>
  <g stroke="#82a094" stroke-width="1.4" opacity=".55">
    <path d="M26 274 v38 M122 274 v38 M218 274 v38 M314 274 v38 M410 274 v38 M506 274 v38 M602 274 v38 M698 274 v38 M794 274 v38"/>
  </g>
  <rect y="330" width="900" height="80" fill="url(#floorGrad)"/>
  <g stroke="#95673f" stroke-width="1.4" opacity=".5">
    <path d="M0 346 H900 M0 368 H900 M0 392 H900"/>
    <path d="M120 330 v16 M320 330 v16 M520 330 v16 M720 330 v16 M140 346 v22 M360 346 v22 M580 346 v22 M800 346 v22 M60 368 v24 M280 368 v24 M500 368 v24 M700 368 v24"/>
  </g>
  <ellipse cx="700" cy="330" rx="198" ry="66" fill="#4f6f64" opacity=".22"/>
  <ellipse cx="700" cy="330" rx="182" ry="56" fill="none" stroke="#f0d9b4" stroke-width="1.6" opacity=".35"/>
  <ellipse cx="700" cy="330" rx="158" ry="42" fill="none" stroke="#f0d9b4" stroke-width="1" opacity=".22"/>

  <g class="door" filter="url(#tinyShadow)">
    <rect x="828" y="146" width="70" height="188" rx="6" fill="#e7d3b4"/>
    <rect x="834" y="152" width="58" height="172" rx="4" fill="url(#doorGlass)"/>
    <path d="M838 158 h50 M838 316 h50" stroke="#f7eeda" stroke-width="3" opacity=".7"/>
    <path d="M846 160 l34 156" stroke="#ffffff" stroke-width="9" opacity=".22"/>
    <circle cx="852" cy="242" r="4.6" fill="url(#brass)" stroke="#8a6737" stroke-width="1"/>
    <path d="M852 242 v-14" stroke="#a67d41" stroke-width="2.4"/>
    <g transform="translate(862 150)">
      <path d="M-9 0 q9 10 18 0" stroke="#b78a4a" stroke-width="2" fill="none"/>
      <circle cx="0" cy="13" r="5" fill="url(#brass)" stroke="#8a6737" stroke-width="1"/>
      <rect x="-4" y="18" width="8" height="9" rx="2" fill="#f6ead2"/>
    </g>
    <rect x="838" y="170" width="42" height="30" rx="4" fill="#3f6862" opacity=".92"/>
    <text x="859" y="182" text-anchor="middle" font-family="Georgia, serif" font-size="7" letter-spacing="1.4" fill="#f4e9d2">OPEN</text>
    <path d="M852 187 h14" stroke="#c9a25f" stroke-width="1"/>
    <path d="M852 191 h9" stroke="#c9a25f" stroke-width="1"/>
    <ellipse cx="866" cy="350" rx="40" ry="9" fill="#8f5f38" opacity=".28"/>
    <rect x="832" y="332" width="64" height="16" rx="4" fill="#b98857"/>
  </g>

  <g class="seats">
    <g class="seat seat-0">
      <ellipse cx="624" cy="258" rx="42" ry="9" fill="#8f5f38" opacity=".25"/>
      <g class="chair"><rect x="578" y="232" width="15" height="34" rx="6" fill="#7d5233"/><rect x="576" y="226" width="19" height="8" rx="4" fill="#8f6039"/></g>
      <g class="chair"><rect x="655" y="232" width="15" height="34" rx="6" fill="#7d5233"/><rect x="653" y="226" width="19" height="8" rx="4" fill="#8f6039"/></g>
      <ellipse cx="624" cy="228" rx="31" ry="9" fill="#a97b4e"/>
      <ellipse cx="624" cy="224" rx="31" ry="9" fill="#dcb489"/>
      <path d="M624 233 v12" stroke="#8a6039" stroke-width="4"/>
      <ellipse cx="624" cy="248" rx="16" ry="4" fill="#8a6039"/>
      <g><path d="M616 218 h13 l-2 7 h-9 Z" fill="#f1e2c6"/><path d="M622 214 q-4 -6 -1 -9 M626 214 q3 -6 1 -9" stroke="#6f9084" stroke-width="1.6" fill="none"/></g>
    </g>
    <g class="seat seat-1">
      <ellipse cx="780" cy="258" rx="42" ry="9" fill="#8f5f38" opacity=".25"/>
      <g class="chair"><rect x="734" y="232" width="15" height="34" rx="6" fill="#7d5233"/><rect x="732" y="226" width="19" height="8" rx="4" fill="#8f6039"/></g>
      <g class="chair"><rect x="811" y="232" width="15" height="34" rx="6" fill="#7d5233"/><rect x="809" y="226" width="19" height="8" rx="4" fill="#8f6039"/></g>
      <ellipse cx="780" cy="228" rx="31" ry="9" fill="#a97b4e"/>
      <ellipse cx="780" cy="224" rx="31" ry="9" fill="#dcb489"/>
      <path d="M780 233 v12" stroke="#8a6039" stroke-width="4"/>
      <ellipse cx="780" cy="248" rx="16" ry="4" fill="#8a6039"/>
      <g><circle cx="780" cy="218" r="6" fill="#f3e4c8"/><path d="M776 214 q4 -5 8 0" stroke="#b9744f" stroke-width="1.4" fill="none"/></g>
    </g>
    <g class="seat seat-2">
      <ellipse cx="624" cy="384" rx="42" ry="9" fill="#8f5f38" opacity=".25"/>
      <g class="chair"><rect x="578" y="358" width="15" height="34" rx="6" fill="#7d5233"/><rect x="576" y="352" width="19" height="8" rx="4" fill="#8f6039"/></g>
      <g class="chair"><rect x="655" y="358" width="15" height="34" rx="6" fill="#7d5233"/><rect x="653" y="352" width="19" height="8" rx="4" fill="#8f6039"/></g>
      <ellipse cx="624" cy="354" rx="31" ry="9" fill="#a97b4e"/>
      <ellipse cx="624" cy="350" rx="31" ry="9" fill="#dcb489"/>
      <path d="M624 359 v12" stroke="#8a6039" stroke-width="4"/>
      <ellipse cx="624" cy="374" rx="16" ry="4" fill="#8a6039"/>
      <g><path d="M616 344 h13 l-2 7 h-9 Z" fill="#f1e2c6"/><path d="M622 340 q-4 -6 -1 -9 M626 340 q3 -6 1 -9" stroke="#6f9084" stroke-width="1.6" fill="none"/></g>
    </g>
    <g class="seat seat-3">
      <ellipse cx="780" cy="384" rx="42" ry="9" fill="#8f5f38" opacity=".25"/>
      <g class="chair"><rect x="734" y="358" width="15" height="34" rx="6" fill="#7d5233"/><rect x="732" y="352" width="19" height="8" rx="4" fill="#8f6039"/></g>
      <g class="chair"><rect x="811" y="358" width="15" height="34" rx="6" fill="#7d5233"/><rect x="809" y="352" width="19" height="8" rx="4" fill="#8f6039"/></g>
      <ellipse cx="780" cy="354" rx="31" ry="9" fill="#a97b4e"/>
      <ellipse cx="780" cy="350" rx="31" ry="9" fill="#dcb489"/>
      <path d="M780 359 v12" stroke="#8a6039" stroke-width="4"/>
      <ellipse cx="780" cy="374" rx="16" ry="4" fill="#8a6039"/>
      <g><circle cx="780" cy="344" r="6" fill="#f3e4c8"/><path d="M776 340 q4 -5 8 0" stroke="#b9744f" stroke-width="1.4" fill="none"/></g>
    </g>
  </g>

  <g class="barista">
    <ellipse cx="304" cy="300" rx="30" ry="7" fill="#4a2f24" opacity=".2"/>
    <path d="M282 300 q-2 -44 22 -46 q24 2 22 46 Z" fill="#f3e2c6"/>
    <path d="M289 300 q0 -34 15 -36 q15 2 15 36 Z" fill="#6f9084"/>
    <path d="M298 272 h12 l-2 10 h-8 Z" fill="#f3e2c6"/>
    <path d="M281 264 q-8 4 -9 20 q0 6 5 6" fill="none" stroke="#f3e2c6" stroke-width="8" stroke-linecap="round"/>
    <path d="M327 264 q8 4 9 20 q0 6 -5 6" fill="none" stroke="#f3e2c6" stroke-width="8" stroke-linecap="round"/>
    <circle cx="304" cy="238" r="20" fill="#f0cdb0"/>
    <path d="M284 238 q0 -24 20 -24 q20 0 20 24 q-6 -12 -20 -12 q-14 0 -20 12 Z" fill="#46322a"/>
    <circle cx="304" cy="212" r="9" fill="#46322a"/>
    <path d="M292 240 q3 3 6 0 M310 240 q3 3 6 0" stroke="#4a3526" stroke-width="1.4" fill="none" stroke-linecap="round"/>
    <circle cx="291" cy="245" r="3.4" fill="#e6a08c" opacity=".55"/>
    <circle cx="317" cy="245" r="3.4" fill="#e6a08c" opacity=".55"/>
    <path d="M300 248 q4 3 8 0" stroke="#8a4f3d" stroke-width="1.4" fill="none" stroke-linecap="round"/>
    <rect x="299" y="286" width="10" height="7" rx="2" fill="#c9a25f" opacity=".85"/>
  </g>

  <g class="counter" filter="url(#softShadow)">
    <rect x="14" y="292" width="458" height="74" rx="7" fill="url(#woodFront)"/>
    <rect x="20" y="300" width="446" height="58" rx="4" fill="none" stroke="#8a5f38" stroke-width="1.6" opacity=".55"/>
    <g stroke="#8a5f38" stroke-width="1.4" opacity=".4">
      <path d="M92 300 v58 M170 300 v58 M248 300 v58 M326 300 v58 M404 300 v58"/>
    </g>
    <rect x="8" y="284" width="470" height="16" rx="6" fill="url(#woodTop)"/>
    <rect x="8" y="284" width="470" height="5" rx="2.5" fill="#f8e5c6" opacity=".75"/>
    <path d="M28 358 h430" stroke="#a67d41" stroke-width="3" opacity=".8"/>
    <path d="M34 358 v8 M450 358 v8" stroke="#a67d41" stroke-width="3"/>
  </g>

  <g class="equipment">
    <g class="espresso-machine">
      <rect x="56" y="236" width="104" height="52" rx="8" fill="url(#machineGrad)" filter="url(#tinyShadow)"/>
      <rect x="60" y="240" width="96" height="10" rx="5" fill="#d9d3c6" opacity=".85"/>
      <circle cx="86" cy="266" r="10" fill="#f4efe2"/>
      <circle cx="86" cy="266" r="7.6" fill="#eee4cc"/>
      <path d="M86 266 l4 -5" stroke="#8a5a3b" stroke-width="1.6" stroke-linecap="round"/>
      <circle cx="86" cy="266" r="1.4" fill="#8a5a3b"/>
      <rect x="104" y="254" width="34" height="8" rx="3" fill="#c9a25f"/>
      <rect x="110" y="262" width="20" height="5" rx="2" fill="#8a6737"/>
      <path d="M110 267 q10 10 20 0" fill="none" stroke="#8a6737" stroke-width="2"/>
      <rect x="66" y="280" width="18" height="8" rx="2" fill="#f0e5cd"/>
      <rect x="138" y="252" width="4" height="26" rx="2" fill="#d9d3c6"/>
      <path d="M140 278 q8 6 4 12" stroke="#d9d3c6" stroke-width="3" fill="none" stroke-linecap="round"/>
      <g fill="#f4efe2"><rect x="62" y="272" width="12" height="8" rx="2"/><rect x="76" y="274" width="10" height="6" rx="2"/></g>
      <rect x="118" y="228" width="20" height="8" rx="3" fill="#f0e5cd"/>
    </g>
    <g class="brew-stand">
      <rect x="174" y="268" width="84" height="20" rx="4" fill="#8a6039"/>
      <rect x="176" y="266" width="80" height="6" rx="3" fill="#dcb489"/>
      <path d="M186 264 h18 M222 264 h22" stroke="#6b4c2e" stroke-width="3" stroke-linecap="round"/>
      <g class="kettle">
        <path d="M188 236 q-1 -14 14 -14 q15 0 14 14 l-2 18 q-12 6 -24 0 Z" fill="#c9a25f"/>
        <path d="M216 238 q16 2 14 16 q-1 6 -7 4" fill="none" stroke="#c9a25f" stroke-width="4" stroke-linecap="round"/>
        <path d="M190 234 q12 -6 24 0" stroke="#f0d49a" stroke-width="2" fill="none"/>
        <path d="M188 222 q12 -8 24 0" stroke="#a67d41" stroke-width="3" fill="none" stroke-linecap="round"/>
        <rect x="186" y="226" width="30" height="5" rx="2.5" fill="#6b4c2e"/>
      </g>
      <path d="M230 252 l-2 18" stroke="#d9d3c6" stroke-width="1.6"/>
      <path d="M212 252 q-4 18 8 22" stroke="#e7ddc8" stroke-width="2" fill="none" opacity=".7"/>
      <g><path d="M226 258 q0 -8 8 -8 q8 0 8 8 l-1 10 h-14 Z" fill="#f3ead7" opacity=".9"/><path d="M228 268 h12" stroke="#c9a25f" stroke-width="2"/></g>
    </g>
    <g class="oven">
      <rect x="266" y="302" width="88" height="66" rx="7" fill="#4a3a30" filter="url(#tinyShadow)"/>
      <rect x="272" y="308" width="76" height="44" rx="5" fill="#2f2620"/>
      <rect x="276" y="312" width="68" height="36" rx="4" fill="url(#ovenGlow)" opacity=".9"/>
      <g fill="#8a4f2e" opacity=".8"><ellipse cx="294" cy="338" rx="12" ry="6"/><ellipse cx="322" cy="340" rx="10" ry="5"/></g>
      <path d="M286 316 q6 -6 12 0" stroke="#f7dcae" stroke-width="2" fill="none" opacity=".8"/>
      <rect x="274" y="356" width="72" height="4" rx="2" fill="#c9a25f"/>
      <rect x="282" y="364" width="56" height="1.6" fill="#c9a25f" opacity=".6"/>
      <circle cx="340" cy="312" r="3" fill="#e3c48c"/><circle cx="350" cy="312" r="3" fill="#e3c48c"/>
      <g transform="translate(280 288)"><ellipse cx="0" cy="6" rx="20" ry="4" fill="#8a5f38" opacity=".3"/><path d="M-14 4 q4 -10 14 -10 q10 0 14 10 q-14 4 -28 0 Z" fill="#d8a659"/><path d="M-8 0 q6 -4 12 0" stroke="#a97b4e" stroke-width="1.4" fill="none"/></g>
    </g>
    <g class="cold-bar">
      <rect x="364" y="252" width="98" height="36" rx="6" fill="#d9cdb6" filter="url(#tinyShadow)"/>
      <rect x="368" y="256" width="90" height="28" rx="4" fill="url(#glassGrad)"/>
      <g opacity=".95">
        <rect x="376" y="268" width="14" height="14" rx="2" fill="#b9744f"/>
        <rect x="394" y="264" width="12" height="18" rx="2" fill="#7d9fa8"/>
        <rect x="410" y="270" width="12" height="12" rx="2" fill="#c9c85f"/>
        <path d="M430 282 q0 -16 10 -16 q10 0 10 16 Z" fill="#f0e5cd"/>
        <path d="M430 272 q10 -4 20 0" stroke="#d8a659" stroke-width="2" fill="none"/>
      </g>
      <path d="M368 258 q44 10 90 -2" stroke="#ffffff" stroke-width="2" fill="none" opacity=".5"/>
      <rect x="440" y="262" width="17" height="22" rx="2" fill="#e9dcc2" stroke="#c9a25f" stroke-width="1.4"/>
      <path d="M444 262 v22 M448 262 v22 M452 262 v22" stroke="#c9a25f" stroke-width="1"/>
      <g fill="#f4efe2"><circle cx="372" cy="248" r="5"/><circle cx="384" cy="248" r="5"/></g>
    </g>
    <g class="tip-jar" transform="translate(344 266)">
      <path d="M-9 12 h18 l-2 12 h-14 Z" fill="#e9dcc2" opacity=".9"/>
      <path d="M-10 10 h20 l-2 4 h-16 Z" fill="#c9a25f"/>
      <circle cx="-3" cy="20" r="2" fill="#c9a25f"/><circle cx="3" cy="21" r="2" fill="#d8a659"/>
      <rect x="-10" y="12" width="20" height="1.5" fill="#ffffff" opacity=".6"/>
    </g>
    <g class="counter-cups" transform="translate(254 268)">
      <path d="M0 8 h10 l-1.5 10 h-7 Z" fill="#f3ead7"/><path d="M10 10 q4 4 0 6" stroke="#f3ead7" stroke-width="1.6" fill="none"/>
      <path d="M13 4 h10 l-1.5 10 h-7 Z" fill="#e9dcc2"/>
      <path d="M26 10 h10 l-1.5 10 h-7 Z" fill="#f3ead7"/>
    </g>
  </g>

  <g class="decor decor-lights">
    <path d="M0 34 q120 46 250 30 q130 -16 250 6 q150 20 400 -18" stroke="#8a6737" stroke-width="1.4" fill="none"/>
    <g fill="#ffe2a4">
      <circle cx="58" cy="48" r="4"/><circle cx="126" cy="60" r="4"/><circle cx="196" cy="66" r="4"/>
      <circle cx="266" cy="64" r="4"/><circle cx="336" cy="58" r="4"/><circle cx="406" cy="54" r="4"/>
      <circle cx="476" cy="54" r="4"/><circle cx="546" cy="58" r="4"/><circle cx="616" cy="62" r="4"/>
      <circle cx="686" cy="62" r="4"/><circle cx="756" cy="56" r="4"/><circle cx="826" cy="46" r="4"/>
    </g>
    <g fill="#ffd27a" opacity=".35">
      <circle cx="58" cy="48" r="10"/><circle cx="126" cy="60" r="10"/><circle cx="196" cy="66" r="10"/>
      <circle cx="266" cy="64" r="10"/><circle cx="336" cy="58" r="10"/><circle cx="406" cy="54" r="10"/>
      <circle cx="476" cy="54" r="10"/><circle cx="546" cy="58" r="10"/><circle cx="616" cy="62" r="10"/>
      <circle cx="686" cy="62" r="10"/><circle cx="756" cy="56" r="10"/><circle cx="826" cy="46" r="10"/>
    </g>
  </g>

  <g class="decor decor-plants">
    <g transform="translate(500 36)">
      <path d="M0 0 v22 M-16 0 q-4 20 16 22 M16 0 q4 20 -16 22" stroke="#b08d5a" stroke-width="1.6" fill="none"/>
      <path d="M-14 22 h28 l-4 18 h-20 Z" fill="#b9744f"/>
      <g fill="#5f8a6f">
        <ellipse cx="-16" cy="36" rx="10" ry="6" transform="rotate(-28 -16 36)"/>
        <ellipse cx="16" cy="40" rx="10" ry="6" transform="rotate(26 16 40)"/>
        <ellipse cx="-4" cy="48" rx="9" ry="5" transform="rotate(-8 -4 48)"/>
        <ellipse cx="10" cy="30" rx="8" ry="5" transform="rotate(34 10 30)"/>
      </g>
      <path d="M-2 40 q4 14 -2 24" stroke="#79a183" stroke-width="2" fill="none"/>
    </g>
    <g transform="translate(486 286)">
      <path d="M-10 10 h20 l-3 14 h-14 Z" fill="#b9744f"/>
      <path d="M0 10 q-10 -14 -18 -18 M0 10 q8 -16 16 -20 M0 10 q-2 -18 3 -22" stroke="#5f8a6f" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <ellipse cx="-14" cy="-9" rx="6" ry="3.4" fill="#79a183" transform="rotate(-30 -14 -9)"/>
      <ellipse cx="12" cy="-12" rx="6" ry="3.4" fill="#79a183" transform="rotate(28 12 -12)"/>
    </g>
  </g>

  <g class="decor decor-lamp">
    <path d="M492 158 v-18" stroke="#a67d41" stroke-width="2.4"/>
    <path d="M478 140 h28 l-5 14 h-18 Z" fill="#c9a25f"/>
    <ellipse cx="492" cy="154" rx="14" ry="3" fill="#ffe2a4" opacity=".9"/>
    <circle cx="492" cy="168" r="38" fill="url(#lampGlow)"/>
    <circle cx="492" cy="140" r="3" fill="#a67d41"/>
  </g>

  <g class="decor decor-gramophone">
    <rect x="740" y="150" width="82" height="7" rx="3" fill="#8a6039"/>
    <path d="M752 150 v-6 h10 v6" fill="#8a6039"/>
    <g transform="translate(778 128)">
      <rect x="-12" y="8" width="24" height="14" rx="3" fill="#8a6039"/>
      <path d="M-12 8 q-10 -16 2 -22 q16 -8 30 8 q10 12 2 14 Z" fill="#c9a25f"/>
      <path d="M6 8 q0 10 8 12" stroke="#a67d41" stroke-width="2" fill="none"/>
      <circle cx="18" cy="22" r="3" fill="#3f3a30"/>
    </g>
  </g>

  <g class="vignette" opacity=".35">
    <rect width="900" height="46" fill="#4a2f24" opacity=".12"/>
    <rect y="384" width="900" height="26" fill="#4a2f24" opacity=".14"/>
  </g>
</svg>
`;

function hairShape(style, tone) {
  switch (style) {
    case 'bun':
      return `<circle cx="32" cy="14" r="7.5" fill="${tone}"/><path d="M16 30 q0 -20 16 -20 q16 0 16 20 q-6 -9 -16 -9 q-10 0 -16 9 Z" fill="${tone}"/>`;
    case 'bob':
      return `<path d="M14 34 q-2 -24 18 -24 q20 0 18 24 q-3 10 -9 10 l-2 -16 q-7 5 -14 0 l-2 16 q-6 0 -9 -10 Z" fill="${tone}"/>`;
    case 'wave':
      return `<path d="M14 32 q-2 -22 18 -22 q20 0 18 22 q-4 10 -10 12 q1 -8 -2 -14 q-6 6 -13 2 q-5 -3 -6 -10 q-3 6 -1 10 q-2 0 -4 0 Z" fill="${tone}"/>`;
    case 'pony':
      return `<path d="M16 30 q0 -20 16 -20 q16 0 16 20 q-6 -10 -16 -10 q-10 0 -16 10 Z" fill="${tone}"/><path d="M47 24 q9 6 6 18 q-2 8 -7 8 q4 -14 -3 -22 Z" fill="${tone}"/>`;
    case 'long':
      return `<path d="M13 62 q-3 -30 1 -40 q5 -14 18 -14 q13 0 18 14 q4 10 1 40 q-4 4 -8 2 l-1 -32 q-5 6 -10 6 q-5 0 -10 -6 l-1 32 q-4 2 -8 -2 Z" fill="${tone}"/>`;
    default:
      return `<path d="M15 30 q0 -20 17 -20 q17 0 17 20 q-7 -8 -17 -8 q-10 0 -17 8 Z" fill="${tone}"/>`;
  }
}

// 顾客形象：姿势用于座位、离店与预览图。编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash
export function guestFigure(guest, { holding = false, sitting = false, flip = false } = {}) {
  const cup = holding
    ? `<g class="held-cup" transform="translate(43 52)"><path d="M0 0 h9 l-1.5 9 h-6 Z" fill="#f3ead7"/><path d="M9 2 q4 3 0 5" stroke="#f3ead7" stroke-width="1.4" fill="none"/><path d="M2 1 h5" stroke="${guest.trim}" stroke-width="1.6"/></g>`
    : '';
  return `
<svg class="guest-art${flip ? ' flip' : ''}" viewBox="0 0 64 100" aria-hidden="true" focusable="false" style="--coat:${guest.coat};--trim:${guest.trim};--skin:${guest.skin}">
  <ellipse cx="32" cy="96" rx="17" ry="3.6" fill="#4a2f24" opacity=".22"/>
  <g class="${sitting ? 'sitting' : ''}">
    <path d="M24 66 h7 v26 h-7 Z" fill="#4a3a32"/>
    <path d="M33 66 h7 v26 h-7 Z" fill="#54433a"/>
    <path d="M22 92 h11 v4 h-12 Z" fill="#3d2f2a"/>
    <path d="M32 92 h12 v4 h-13 Z" fill="#3d2f2a"/>
    <path d="M20 46 q0 -10 12 -10 q12 0 12 10 l2 24 q-14 5 -28 0 Z" fill="${guest.coat}"/>
    <path d="M27 37 h10 l2 14 q-7 3 -14 0 Z" fill="${guest.trim}"/>
    <path d="M27 37 q5 5 10 0" stroke="${guest.trim}" stroke-width="2" fill="none"/>
    <path d="M20 46 q-6 6 -4 20" stroke="${guest.coat}" stroke-width="7" stroke-linecap="round" fill="none"/>
    <path d="M44 46 q6 6 4 20" stroke="${guest.coat}" stroke-width="7" stroke-linecap="round" fill="none"/>
    <circle cx="16" cy="68" r="4" fill="${guest.skin}"/>
    <circle cx="48" cy="68" r="4" fill="${guest.skin}"/>
    ${cup}
    <circle cx="32" cy="23" r="17" fill="${guest.skin}"/>
    ${hairShape(guest.hair, guest.hairTone)}
    <path d="M24 24 q2 2 4 0 M36 24 q2 2 4 0" stroke="#42302a" stroke-width="1.5" fill="none" stroke-linecap="round"/>
    <circle cx="22" cy="29" r="2.6" fill="#e29a88" opacity=".5"/>
    <circle cx="42" cy="29" r="2.6" fill="#e29a88" opacity=".5"/>
    <path d="M29 31 q3 2.6 6 0" stroke="#8a4f3d" stroke-width="1.4" fill="none" stroke-linecap="round"/>
  </g>
</svg>`;
}

// 配方小图标（24 × 24）。编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash
export function recipeArt(art, tint = '#b9776e') {
  const common = 'fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"';
  switch (art) {
    case 'cup':
      return `<svg viewBox="0 0 24 24" ${common}><path d="M4 9h12v5a6 6 0 0 1-12 0Z"/><path d="M16 10h2a2.5 2.5 0 0 1 0 5h-2"/><path d="M7 3v3M11 3v3"/><path d="M4 21h14" stroke="${tint}"/></svg>`;
    case 'tea':
      return `<svg viewBox="0 0 24 24" ${common}><path d="M4 10h16l-2 8H6Z"/><path d="M5 18h14" stroke="${tint}"/><path d="M9 7c0-2 1-3 1-4M13 7c0-2 1-3 1-4" opacity=".7"/></svg>`;
    case 'bottle':
      return `<svg viewBox="0 0 24 24" ${common}><path d="M9 3h6v3l2 3v11a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V9l2-3Z"/><path d="M9 12h6" stroke="${tint}"/><path d="M9 16h6" stroke="${tint}" opacity=".6"/></svg>`;
    case 'glass':
      return `<svg viewBox="0 0 24 24" ${common}><path d="M7 3h10l-1 17H8Z"/><path d="M8 9h8" stroke="${tint}"/><path d="M14 3 9 1"/><path d="M10 12l1 5M13 12l1 5" stroke="${tint}" opacity=".8"/></svg>`;
    case 'croissant':
      return `<svg viewBox="0 0 24 24" ${common}><path d="M4 14c-1-5 3-9 8-9s9 4 8 9c-3 0-4-2-8-2s-5 2-8 2Z"/><path d="M8 6.5 7 11M12 5v6M16 6.5 17 11" stroke="${tint}"/></svg>`;
    case 'roll':
      return `<svg viewBox="0 0 24 24" ${common}><circle cx="12" cy="12" r="8"/><path d="M12 12c0-3 4-4 5-1s-3 6-6 4-2-6 1-7" stroke="${tint}"/></svg>`;
    case 'tart':
      return `<svg viewBox="0 0 24 24" ${common}><path d="M3 12h18l-2 7H5Z"/><path d="M4 12c4-6 12-6 16 0" stroke="${tint}"/><path d="M9 9v3M14 8v4" opacity=".7"/></svg>`;
    default:
      return `<svg viewBox="0 0 24 24" ${common}><path d="M5 8h14l-2 12H7Z"/><path d="M8 8c0-3 2-5 4-5s4 2 4 5" stroke="${tint}"/><path d="M12 12v4M10 14h4" stroke="${tint}" opacity=".8"/></svg>`;
  }
}

export function stationArt(id) {
  const common = 'fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';
  if (id === 'espresso') return `<svg viewBox="0 0 24 24" ${common}><rect x="4" y="8" width="16" height="10" rx="2"/><path d="M8 8V5h8v3M9 13h2M15 11v4"/><path d="M7 21h10"/></svg>`;
  if (id === 'brew') return `<svg viewBox="0 0 24 24" ${common}><path d="M6 9h9v5a4 4 0 0 1-8 0Z"/><path d="M15 10h2a2 2 0 0 1 0 4h-2"/><path d="M8 5c0-1 1-2 1-3M12 5c0-1 1-2 1-3"/><path d="M5 21h14"/></svg>`;
  if (id === 'oven') return `<svg viewBox="0 0 24 24" ${common}><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9h16M8 13h8v5H8Z"/><path d="M8 6.5h.01M11 6.5h.01"/></svg>`;
  return `<svg viewBox="0 0 24 24" ${common}><path d="M6 6h12l-1 15H7Z"/><path d="M6 6l-1-3h14l-1 3"/><path d="M9 10v7M15 10v7" opacity=".7"/></svg>`;
}

// ==============================
// 3D PROCESSOR SCENE (Three.js)
// A CPU that follows the scroll and comes apart, layer by layer,
// in the #core section, then the camera dives into its circuits (city3d.js).
// If WebGL is missing, the visitor prefers
// reduced motion, or Three.js fails to load, #core stays a plain list.
// ==============================
(() => {
    const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

    const root    = document.documentElement;
    const canvas  = document.getElementById('scene3d');
    const core    = document.getElementById('core');
    const steps   = [...core.querySelectorAll('.core-step')];
    const ticks   = [...core.querySelectorAll('.core-tick')];
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

    function hasWebGL() {
        try {
            return !!document.createElement('canvas').getContext('webgl2');
        } catch {
            return false;
        }
    }

    if (reduced || !hasWebGL()) {
        root.classList.remove('intro');
        return;
    }

    // Set right away so the page height is final before Three.js arrives
    root.classList.add('has-3d');

    import(THREE_URL).then(start).catch((err) => {
        console.warn('3D scene unavailable, showing the static version:', err);
        root.classList.remove('has-3d', 'intro');
    });

    const clamp  = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
    const lerp   = (a, b, t) => a + (b - a) * t;
    const smooth = (a, b, v) => {
        const t = clamp((v - a) / (b - a));
        return t * t * (3 - 2 * t);
    };

    function start(THREE) {
        const CYAN  = '#00d2ff';
        const GREEN = '#00ff9d';

        const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
        renderer.toneMapping = THREE.ACESFilmicToneMapping;

        const scene  = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60);
        camera.position.z = 12;

        // ---------- Lighting ----------
        // A tiny "studio" of glowing panels gives the metal something to reflect
        const studio = new THREE.Scene();
        const panel = (color, power, w, h, x, y, z) => {
            const mesh = new THREE.Mesh(
                new THREE.PlaneGeometry(w, h),
                new THREE.MeshBasicMaterial({
                    color: new THREE.Color(color).multiplyScalar(power),
                    side: THREE.DoubleSide
                })
            );
            mesh.position.set(x, y, z);
            mesh.lookAt(0, 0, 0);
            studio.add(mesh);
        };
        studio.background = new THREE.Color('#141c2a');
        // Overhead strip lights: the gaps between them show up as bands on the lid
        panel('#eaf6ff', 3.4, 2.2, 9, -2.6, 8, -1.5);
        panel('#bfe6ff', 1.5, 1.6, 9, 0.4, 8, -1.5);
        panel('#8fd4ff', 0.8, 2.4, 9, 3.4, 8, -1.5);
        panel('#33c8ff', 7, 2, 8, -8, 2.5, 1);
        panel('#0090ff', 6, 2, 8, 8, 2, -1);
        panel('#ffffff', 3, 8, 0.8, 0, 2.5, 9);
        const pmrem = new THREE.PMREMGenerator(renderer);
        scene.environment = pmrem.fromScene(studio, 0.04).texture;
        pmrem.dispose();

        const key = new THREE.DirectionalLight('#ffffff', 1.6);
        key.position.set(3, 6, 5);
        // Cyan light from behind draws the edges out of the dark
        const rim = new THREE.DirectionalLight('#6cc4ff', 3);
        rim.position.set(-5, 2, -4);
        scene.add(key, rim);

        // ---------- Helpers ----------
        // Repeatable "random" so the chip looks the same on every visit
        let seed = 7;
        const rand = () => {
            seed = (seed * 16807) % 2147483647;
            return seed / 2147483647;
        };

        function slab(size, height, radius, material) {
            const h = size / 2;
            const s = new THREE.Shape();
            s.moveTo(-h + radius, -h);
            s.lineTo(h - radius, -h);
            s.quadraticCurveTo(h, -h, h, -h + radius);
            s.lineTo(h, h - radius);
            s.quadraticCurveTo(h, h, h - radius, h);
            s.lineTo(-h + radius, h);
            s.quadraticCurveTo(-h, h, -h, h - radius);
            s.lineTo(-h, -h + radius);
            s.quadraticCurveTo(-h, -h, -h + radius, -h);
            const bevel = Math.min(0.025, height / 4);
            const geo = new THREE.ExtrudeGeometry(s, {
                depth: height - bevel * 2,
                bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 6
            });
            geo.rotateX(-Math.PI / 2);
            geo.translate(0, bevel, 0);
            return new THREE.Mesh(geo, material);
        }

        function texture(px, draw) {
            const c = document.createElement('canvas');
            c.width = c.height = px;
            draw(c.getContext('2d'), px);
            const t = new THREE.CanvasTexture(c);
            t.colorSpace = THREE.SRGBColorSpace;
            t.anisotropy = renderer.capabilities.getMaxAnisotropy();
            return t;
        }

        function decal(size, y, material) {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
            m.rotation.x = -Math.PI / 2;
            m.position.y = y;
            return m;
        }

        // ---------- Layer 1: heat spreader ----------
        const lid = new THREE.Group();
        const brushed = texture(512, (g, s) => {
            for (let y = 0; y < s; y++) {
                const v = 120 + rand() * 110;
                g.fillStyle = `rgb(${v}, ${v}, ${v})`;
                g.fillRect(0, y, s, 1);
            }
        });
        brushed.colorSpace = THREE.NoColorSpace;
        brushed.wrapS = brushed.wrapT = THREE.RepeatWrapping;
        const steel = new THREE.MeshStandardMaterial({
            color: '#b9c6d4', metalness: 1, roughness: 0.42, roughnessMap: brushed
        });
        const lidTop = slab(2.7, 0.18, 0.16, steel);
        lidTop.position.y = 0.1;
        lid.add(slab(3.1, 0.12, 0.2, steel), lidTop);

        const engraving = texture(1024, (g, s) => {
            g.fillStyle = '#1b2733';
            g.textAlign = 'center';
            g.font = '800 128px Outfit, sans-serif';
            g.fillText('SOUJAS MANE', s / 2, s * 0.47);
            g.font = '700 46px "JetBrains Mono", monospace';
            g.fillText('B.SC. IT / MUMBAI', s / 2, s * 0.56);
            g.beginPath();
            g.moveTo(70, s - 70);
            g.lineTo(150, s - 70);
            g.lineTo(70, s - 150);
            g.fill();
        });
        lid.add(decal(2.6, 0.284, new THREE.MeshStandardMaterial({
            map: engraving, transparent: true, metalness: 0.4, roughness: 0.6
        })));

        // ---------- Layer 2: silicon die ----------
        const die = new THREE.Group();
        die.add(slab(1.6, 0.1, 0.04, new THREE.MeshStandardMaterial({
            color: '#0b1220', metalness: 0.8, roughness: 0.2
        })));
        const floorplan = texture(1024, (g, s) => {
            g.fillStyle = '#04101a';
            g.fillRect(0, 0, s, s);
            const block = (x, y, w, h, cells, color) => {
                g.strokeStyle = color;
                g.lineWidth = 5;
                g.globalAlpha = 0.9;
                g.strokeRect(x, y, w, h);
                g.fillStyle = color;
                const cw = w / cells;
                const rows = Math.round(h / cw);
                for (let i = 0; i < cells; i++) {
                    for (let j = 0; j < rows; j++) {
                        g.globalAlpha = 0.08 + rand() * 0.55;
                        g.fillRect(x + i * cw + 4, y + j * cw + 4, cw - 8, cw - 8);
                    }
                }
                g.globalAlpha = 1;
            };
            block(50, 50, 290, 390, 8, CYAN);
            block(684, 50, 290, 390, 8, CYAN);
            block(50, 584, 290, 390, 8, CYAN);
            block(684, 584, 290, 390, 8, CYAN);
            block(380, 50, 264, 924, 6, GREEN);
            block(50, 476, 290, 72, 12, '#4d8dff');
            block(684, 476, 290, 72, 12, '#4d8dff');
        });
        const dieGlow = new THREE.MeshStandardMaterial({
            color: '#05080d', emissive: '#ffffff', emissiveMap: floorplan,
            emissiveIntensity: 1, metalness: 0.4, roughness: 0.25
        });
        die.add(decal(1.52, 0.103, dieGlow));

        // ---------- Layer 3: substrate with traces ----------
        const substrate = new THREE.Group();
        substrate.add(slab(3.9, 0.14, 0.1, new THREE.MeshStandardMaterial({
            color: '#0c3a44', metalness: 0.2, roughness: 0.5
        })));

        // Each trace leaves the die, bends 45 degrees and fans out to the edge
        const traces = [];
        for (let side = 0; side < 4; side++) {
            for (let i = 0; i < 13; i++) {
                const u     = -0.72 + i * 0.12;
                const end   = u * 2.2;
                const bend  = 0.92;
                const local = [[u, 0.8], [u, bend], [end, bend + Math.abs(end - u)], [end, 1.86]];
                const a = side * Math.PI / 2;
                traces.push(local.map(([x, y]) => [
                    x * Math.cos(a) - y * Math.sin(a),
                    x * Math.sin(a) + y * Math.cos(a)
                ]));
            }
        }
        const board = texture(1024, (g, s) => {
            const at = (v) => (v / 3.8 + 0.5) * s;
            g.fillStyle = '#0a2f39';
            g.fillRect(0, 0, s, s);
            g.lineWidth = 6;
            g.lineJoin = 'round';
            traces.forEach((line, i) => {
                g.strokeStyle = i % 4 === 0 ? '#1fae86' : '#1b8fa8';
                g.beginPath();
                line.forEach(([x, z], k) => (k ? g.lineTo(at(x), at(z)) : g.moveTo(at(x), at(z))));
                g.stroke();
                const [ex, ez] = line[3];
                g.fillStyle = '#e0b45c';
                g.beginPath();
                g.arc(at(ex), at(ez), 9, 0, Math.PI * 2);
                g.fill();
            });
        });
        substrate.add(decal(3.8, 0.144, new THREE.MeshStandardMaterial({
            map: board, metalness: 0.3, roughness: 0.45
        })));

        // Light that travels through the traces. uReveal runs it from the edge
        // to the die during the intro; afterwards soft waves roll outwards.
        const glowMap = texture(1024, (g, s) => {
            const at = (v) => (v / 3.8 + 0.5) * s;
            g.fillStyle = '#000';
            g.fillRect(0, 0, s, s);
            g.lineJoin = 'round';
            for (const [width, blur, color] of [[8, 26, '#8a8a8a'], [4, 0, '#ffffff']]) {
                g.lineWidth = width;
                g.shadowBlur = blur;
                g.shadowColor = g.strokeStyle = color;
                traces.forEach((line) => {
                    g.beginPath();
                    line.forEach(([x, z], k) => (k ? g.lineTo(at(x), at(z)) : g.moveTo(at(x), at(z))));
                    g.stroke();
                });
            }
        });
        glowMap.colorSpace = THREE.NoColorSpace;
        const traceGlow = new THREE.ShaderMaterial({
            uniforms: {
                uMap: { value: glowMap }, uReveal: { value: 0 },
                uTime: { value: 0 }, uPower: { value: 1 }
            },
            transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: `
                varying vec2 vUv;
                void main() {
                    vUv = uv;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }`,
            fragmentShader: `
                uniform sampler2D uMap;
                uniform float uReveal, uTime, uPower;
                varying vec2 vUv;
                void main() {
                    vec2 q = abs(vUv - 0.5) * 2.0;
                    float r = max(q.x, q.y);
                    float front = mix(1.05, 0.3, uReveal);
                    float on = smoothstep(front - 0.02, front + 0.04, r);
                    float head = exp(-abs(r - front) * 16.0) * (1.0 - smoothstep(0.92, 1.0, uReveal));
                    float wave = pow(0.5 + 0.5 * sin(r * 9.0 - uTime * 2.4), 6.0);
                    float m = texture2D(uMap, vUv).r;
                    vec3 c = vec3(0.05, 0.75, 1.0) * m * (on * (0.35 + wave * 0.55) + head * 3.0);
                    gl_FragColor = vec4(c * uPower, 1.0);
                }`
        });
        substrate.add(decal(3.8, 0.15, traceGlow));

        // Soft light the die throws onto the board around it
        const halo = texture(256, (g, s) => {
            const f = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
            f.addColorStop(0, 'rgba(90, 225, 255, 1)');
            f.addColorStop(0.35, 'rgba(0, 170, 255, 0.45)');
            f.addColorStop(1, 'rgba(0, 120, 255, 0)');
            g.fillStyle = f;
            g.fillRect(0, 0, s, s);
        });
        const spill = new THREE.MeshBasicMaterial({
            map: halo, transparent: true, depthWrite: false,
            blending: THREE.AdditiveBlending, toneMapped: false
        });
        substrate.add(decal(3.6, 0.155, spill));

        // Lit seam around the edge of the board
        const seam = new THREE.MeshBasicMaterial({ color: CYAN, toneMapped: false });
        const seamMesh = slab(3.93, 0.03, 0.11, seam);
        seamMesh.position.y = 0.055;
        substrate.add(seamMesh);

        // Tiny capacitors in the four corners
        const matrix = new THREE.Matrix4();
        const caps = new THREE.InstancedMesh(
            new THREE.BoxGeometry(0.13, 0.07, 0.07),
            new THREE.MeshStandardMaterial({ color: '#b89a72', metalness: 0.5, roughness: 0.4 }),
            24
        );
        let n = 0;
        for (const sx of [-1, 1]) {
            for (const sz of [-1, 1]) {
                for (let i = 0; i < 6; i++) {
                    matrix.makeTranslation(
                        sx * (1.12 + (i % 2) * 0.2), 0.175, sz * (0.98 + Math.floor(i / 2) * 0.12)
                    );
                    caps.setMatrixAt(n++, matrix);
                }
            }
        }
        substrate.add(caps);

        // Signals that run along the traces
        const SIGNALS = 40;
        const signalPos = new Float32Array(SIGNALS * 3);
        const signals = Array.from({ length: SIGNALS }, () => ({
            line: traces[Math.floor(rand() * traces.length)],
            t: rand(),
            speed: 0.25 + rand() * 0.45
        }));
        const signalGeo = new THREE.BufferGeometry();
        signalGeo.setAttribute('position', new THREE.BufferAttribute(signalPos, 3));
        const dot = texture(64, (g, s) => {
            const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
            r.addColorStop(0, '#ffffff');
            r.addColorStop(0.3, '#7df0ff');
            r.addColorStop(1, 'rgba(0, 210, 255, 0)');
            g.fillStyle = r;
            g.fillRect(0, 0, s, s);
        });
        const signalPoints = new THREE.Points(signalGeo, new THREE.PointsMaterial({
            map: dot, size: 0.17, transparent: true, depthWrite: false,
            blending: THREE.AdditiveBlending
        }));
        signalPoints.frustumCulled = false;
        substrate.add(signalPoints);

        function moveSignals(dt) {
            signals.forEach((s, i) => {
                s.t += s.speed * dt;
                if (s.t > 1) {
                    s.t = 0;
                    s.line = traces[Math.floor(rand() * traces.length)];
                }
                const f = s.t * 3;
                const k = Math.min(2, Math.floor(f));
                const [a, b] = [s.line[k], s.line[k + 1]];
                signalPos[i * 3]     = lerp(a[0], b[0], f - k);
                signalPos[i * 3 + 1] = 0.17;
                signalPos[i * 3 + 2] = lerp(a[1], b[1], f - k);
            });
            signalGeo.attributes.position.needsUpdate = true;
        }

        // ---------- Layer 4: socket with gold pins ----------
        const socket = new THREE.Group();
        socket.add(slab(4.3, 0.16, 0.14, new THREE.MeshStandardMaterial({
            color: '#1c2430', metalness: 0.3, roughness: 0.55
        })));
        const GRID = 22;
        const pins = new THREE.InstancedMesh(
            new THREE.CylinderGeometry(0.035, 0.035, 0.16, 8),
            new THREE.MeshStandardMaterial({ color: '#ffb84d', metalness: 0.75, roughness: 0.3, emissive: '#7a4300', emissiveIntensity: 0.5 }),
            GRID * GRID
        );
        n = 0;
        for (let i = 0; i < GRID; i++) {
            for (let j = 0; j < GRID; j++) {
                const x = (i - (GRID - 1) / 2) * 0.17;
                const z = (j - (GRID - 1) / 2) * 0.17;
                if (Math.abs(x) < 0.6 && Math.abs(z) < 0.6) continue;
                matrix.makeTranslation(x, 0.22, z);
                pins.setMatrixAt(n++, matrix);
            }
        }
        pins.count = n;
        socket.add(pins);

        // ---------- Assembly ----------
        // closed = resting height, open = height when fully taken apart
        const layers = [
            { group: lid,       closed: 0.56, open: 2.15,  size: 3.4 },
            { group: die,       closed: 0.44, open: 0.95,  size: 1.9 },
            { group: substrate, closed: 0.3,  open: -0.35, size: 4.2 },
            { group: socket,    closed: 0,    open: -1.75, size: 4.6 }
        ];
        const chip = new THREE.Group();
        const body = new THREE.Group();
        chip.add(body);
        scene.add(chip);

        // Glow in the air behind the chip
        const aura = new THREE.Sprite(new THREE.SpriteMaterial({
            map: halo, transparent: true, depthWrite: false, depthTest: false,
            blending: THREE.AdditiveBlending, toneMapped: false
        }));
        aura.renderOrder = -1;
        scene.add(aura);

        // Dark glass under the chip. The chip is drawn a second time upside down
        // into a small texture, which this plane shows faded and slightly blurred.
        const mirror = new THREE.WebGLRenderTarget(4, 4, { samples: 2 });
        const floorMat = new THREE.ShaderMaterial({
            uniforms: {
                uMirror: { value: mirror.texture },
                uSize: { value: new THREE.Vector2(1, 1) },
                uAmount: { value: 0 }
            },
            transparent: true, depthWrite: false,
            vertexShader: `
                varying vec2 vUv;
                void main() {
                    vUv = uv;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }`,
            fragmentShader: `
                uniform sampler2D uMirror;
                uniform vec2 uSize;
                uniform float uAmount;
                varying vec2 vUv;
                void main() {
                    vec2 at = gl_FragCoord.xy / uSize;
                    vec4 c = vec4(0.0);
                    for (int x = -1; x <= 1; x++)
                        for (int y = -1; y <= 1; y++)
                            c += texture2D(uMirror, at + vec2(x, y) * 2.5 / uSize);
                    c /= 9.0;
                    vec3 col = pow(c.rgb / (1.0 + c.rgb), vec3(0.4545));
                    float fade = 1.0 - smoothstep(0.25, 0.5, length(vUv - 0.5));
                    gl_FragColor = vec4(col, c.a * fade * uAmount);
                }`
        });
        const floor = decal(9, 0, floorMat);
        chip.add(floor);

        const city = window.createCity(THREE, renderer, innerWidth < 1024);
        layers.forEach((layer) => {
            const h = layer.size / 2;
            const corner = h * 0.3;
            const pts = [];
            for (const sx of [-1, 1]) {
                for (const sz of [-1, 1]) {
                    pts.push(
                        sx * h, 0, sz * h, sx * (h - corner), 0, sz * h,
                        sx * h, 0, sz * h, sx * h, 0, sz * (h - corner)
                    );
                }
            }
            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
            layer.marker = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({
                color: CYAN, transparent: true, opacity: 0
            }));
            layer.marker.position.y = 0.08;
            layer.focus = 0;
            layer.group.add(layer.marker);
            body.add(layer.group);
        });

        // ---------- Scroll choreography ----------
        // x / y are fractions of half the screen, so poses adapt to any size.
        const POSES = {
            wide: {
                hero:    { x: 0.7,   y: 0.27,  s: 0.6,  rx: 0.85, ry: 0.65, e: 0.16, o: 1 },
                coreIn:  { x: 0.36,  y: -0.08, s: 0.95, rx: 0.62, ry: 0.8,  e: 0,    o: 1 }
            },
            narrow: {
                hero:    { x: 0,    y: 0.42, s: 0.8,  rx: 0.9,  ry: 0.6, e: 0.1,  o: 0.45 },
                coreIn:  { x: 0,    y: 0.13, s: 0.52, rx: 0.6,  ry: 0.8, e: 0,    o: 1 }
            }
        };

        let halfW = 1;
        let halfH = 1;
        let fit = 1;
        let reflective = false;
        let quality = 1;
        let lastSize = '';
        let poses = POSES.wide;
        let coreTop = 0;
        let coreEnd = 1;
        let docks = [];

        function layout() {
            // clientWidth/Height follow the CSS box, which uses the large viewport unit
            const w = canvas.clientWidth;
            const h = canvas.clientHeight;
            if (!w || !h) return;
            const narrow = w < 1024 && h > w;
            // Resizing wipes the canvas, so only do it when the size really changed
            const ratio = Math.min(devicePixelRatio, narrow ? 1.5 : 2) * quality;
            const size = `${w} ${h} ${ratio}`;
            if (size !== lastSize) {
                lastSize = size;
                renderer.setPixelRatio(ratio);
                renderer.setSize(w, h, false);
                renderer.getDrawingBufferSize(floorMat.uniforms.uSize.value);
                mirror.setSize(Math.ceil(canvas.width / 2), Math.ceil(canvas.height / 2));
                city.resize(w / h);
            }
            reflective = !narrow;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
            halfW = halfH * camera.aspect;
            fit = narrow ? Math.min(1, halfW / 2.1) : Math.min(1, halfW / 5.4);

            poses = POSES[narrow ? 'narrow' : 'wide'];
            coreTop = core.getBoundingClientRect().top + scrollY;
            coreEnd = coreTop + core.offsetHeight - innerHeight;

            // Docks are empty boxes in the page. The chip sits in them and scrolls
            // with the content, so no card ever slides across it.
            docks = [...document.querySelectorAll('.chip-dock')]
                .map((el) => ({ rect: el.getBoundingClientRect(), open: Number(el.dataset.open) }))
                .filter(({ rect }) => rect.height > 0)
                .map(({ rect, open }, i) => ({
                    x: ((rect.left + rect.width / 2) / w) * 2 - 1,
                    mid: rect.top + scrollY + rect.height / 2,
                    s: ((rect.height / h) * 2 * halfH) / (5.4 + open * 3.5) / fit,
                    open, ry: 0.65 + i * 0.3
                }));
        }

        const pose = { x: 0, y: 0, s: 1, rx: 0, ry: 0, e: 0, o: 1 };
        const flight = { dive: 0, city: 0, fade: 0, warp: 0 };
        let active = -1;

        // #core runs in three acts: captions, the dive into the die, the city.
        // Numbers are fractions of the section's scroll length.
        const DIVE_FROM = 0.52;
        const COVERED   = 0.72; // from here on the city hides the chip completely

        function readCore(p) {
            const base = poses.coreIn;
            // The dive only ever speeds up, so it carries straight on into the city
            const t = clamp((p - DIVE_FROM) / (COVERED - DIVE_FROM));
            const dive = Math.pow(t, 1.8);
            const aim  = smooth(0, 0.8, t);
            // Size at which the die covers the whole view, whatever the screen shape
            const wideAs = 0.6306 * Math.max(1, camera.aspect);
            const full = Math.min(10, (12 * wideAs * 1.15) / (1.52 + 0.95 * wideAs)) / fit;
            pose.x  = lerp(base.x, 0, aim);
            pose.y  = lerp(base.y, 0, aim);
            pose.s  = base.s * Math.pow(full / base.s, dive * 1.2);
            pose.rx = lerp(base.rx, Math.PI / 2, aim);
            pose.ry = lerp(lerp(base.ry, 2.7, clamp(p / DIVE_FROM)), Math.PI, aim);
            pose.e  = smooth(0, 0.1, p);
            pose.o  = 1;
            flight.dive = aim;
        }

        function readDocks(y) {
            pose.o = 0;
            const middle = y + innerHeight / 2;
            const near = docks
                .map((d) => ({ d, far: Math.abs(d.mid - middle) }))
                .sort((a, b) => a.far - b.far);
            if (!near.length || flight.fade > 0) return;
            const { d, far } = near[0];
            const rival = near[1] ? near[1].far - far : Infinity;
            pose.x  = d.x;
            pose.y  = 1 - ((d.mid - y) / canvas.clientHeight) * 2;
            pose.s  = d.s;
            pose.rx = 0.8;
            pose.ry = d.ry + (middle - d.mid) / innerHeight * 1.4;
            pose.e  = d.open;
            // Hand over between two docks through a short fade
            pose.o  = smooth(0, innerHeight * 0.2, rival);
        }

        function readScroll(y) {
            const p = (y - coreTop) / Math.max(1, coreEnd - coreTop);
            const after = (y - coreEnd) / innerHeight;
            const dark = root.classList.contains('dark');

            flight.dive = 0;
            const u = clamp((y - lerp(coreTop, coreEnd, 0.655)) /
                (lerp(coreTop, coreEnd, 0.345) - coreTop + innerHeight * 0.8));
            flight.city = 1 - Math.pow(1 - u, 1.3);
            flight.warp = smooth(0.6, 0.69, p) * (1 - smooth(0.7, 0.82, p));
            // On dark the city lingers behind the Skill Matrix; on light it clears
            // early so the dark text stays readable
            flight.fade = smooth(0.655, COVERED, p) *
                (1 - (dark ? smooth(0.1, 0.95, after) : smooth(0, 0.35, after)));

            if (p <= 0) {
                const t = smooth(0, 1, y / Math.max(1, coreTop));
                for (const k in pose) pose[k] = lerp(poses.hero[k], poses.coreIn[k], t);
                return -1;
            }
            if (p < COVERED) readCore(p);
            else readDocks(scrollY); // the real scroll position keeps it glued to the page

            if (p > DIVE_FROM) return -1;
            return clamp(Math.floor((p - 0.04) / 0.12), 0, 3);
        }

        function setActive(next) {
            if (next === active) return;
            active = next;
            if (next < 0) return; // keep the last caption up while the chip closes
            steps.forEach((el, i) => el.classList.toggle('is-active', i === next));
            ticks.forEach((el, i) => el.classList.toggle('is-active', i === next));
        }

        // ---------- Pointer ----------
        const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
        if (matchMedia('(hover: hover)').matches) {
            addEventListener('pointermove', (e) => {
                pointer.tx = (e.clientX / innerWidth) * 2 - 1;
                pointer.ty = (e.clientY / innerHeight) * 2 - 1;
            }, { passive: true });
        }

        // ---------- Frame loop ----------
        // power: 0 = dark chip, 1 = fully running
        let power = root.classList.contains('intro') ? 0 : 1;
        let hurry = 1;
        const endIntro = () => {
            hurry = 6;
            root.classList.remove('intro', 'intro-go');
        };
        if (power < 1) {
            root.classList.add('intro-go');
            ['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach((type) => {
                addEventListener(type, endIntro, { once: true, passive: true });
            });
        }

        let eased = scrollY;
        let last  = performance.now();
        let sampled = 0;
        let spent   = 0;

        function frame(now) {
            // The first timestamp can be slightly older than "last"; never step backwards
            const real = Math.max(0, now - last) / 1000;
            const dt = Math.min(0.05, real);
            last = now;
            const ease = 1 - Math.exp(-dt * 7);
            eased     += (scrollY - eased) * ease;
            pointer.x += (pointer.tx - pointer.x) * ease;
            pointer.y += (pointer.ty - pointer.y) * ease;

            // On slow machines trade sharpness for smooth motion
            if (real < 0.2 && ++sampled > 30) spent += real;
            if (sampled === 90) {
                if (spent / 60 > 0.024 && quality > 0.65) {
                    quality = Math.max(0.65, quality - 0.2);
                    layout();
                }
                sampled = spent = 0;
            }

            setActive(readScroll(eased));

            const time = now / 1000;
            const dark = root.classList.contains('dark');
            const { dive, fade, warp } = flight;
            const calm = 1 - dive;
            core.classList.toggle('is-diving', eased > lerp(coreTop, coreEnd, DIVE_FROM + 0.01));
            canvas.style.opacity = lerp(pose.o, 1, fade);

            if (fade < 1 && pose.o > 0) {
                if (power < 1) power = Math.min(1, power + (Math.min(0.2, real) * hurry) / 2.3);
                const dieOn = smooth(0.38, 0.6, power);
                const lamps = smooth(0.5, 1, power);
                scene.environmentIntensity = lerp(0.03, 1, lamps);
                key.intensity = 1.2 * lamps;
                rim.intensity = 3 * smooth(0.3, 0.7, power);

                // During the intro the lid hovers so the die can be seen lighting up
                const open = Math.max(pose.e, 0.8 * (1 - smooth(0.6, 1, power)));

                chip.position.set(
                    pose.x * halfW, pose.y * halfH + Math.sin(time * 0.9) * 0.06 * calm, 0
                );
                chip.scale.setScalar(pose.s * fit);
                chip.rotation.x = pose.rx + pointer.y * 0.12 * calm;
                chip.rotation.y = pose.ry + (pointer.x * 0.25 + Math.sin(time * 0.35) * 0.08) * calm;

                layers.forEach((layer, i) => {
                    layer.focus += ((i === active ? 1 : 0) - layer.focus) * ease;
                    layer.group.position.y = lerp(layer.closed, layer.open, open);
                    layer.group.scale.setScalar(1 + layer.focus * 0.07);
                    layer.marker.material.opacity = layer.focus;
                    layer.marker.material.color.set(dark ? CYAN : '#0077a3');
                });
                // The lid slides away to clear the view of the die
                const away = smooth(0, 0.45, dive);
                lid.position.x = away * 7;
                lid.visible = away < 1;

                const beat = 1 + Math.sin(time * 2.2) * 0.12;
                dieGlow.emissiveIntensity = dieOn * (1.5 * beat + layers[1].focus * 0.6 + dive * 0.8);
                spill.opacity = dieOn * beat * lerp(0.35, 0.6, open);
                traceGlow.uniforms.uReveal.value = smooth(0, 0.45, power);
                traceGlow.uniforms.uTime.value = time;
                seam.color.set(CYAN).multiplyScalar(lerp(0.05, 0.9, smooth(0, 0.3, power)));
                signalPoints.visible = power === 1;
                moveSignals(dt);

                aura.position.set(chip.position.x, chip.position.y, -2.5);
                aura.scale.setScalar(pose.s * fit * 9);
                aura.material.opacity = (dark ? 0.2 : 0) * dieOn * calm;

                const showFloor = reflective && dive < 0.9;
                floor.visible = false;
                if (showFloor) {
                    const level = socket.position.y - 0.4;
                    body.scale.y = -1;
                    body.position.y = 2 * level;
                    aura.visible = false;
                    renderer.setRenderTarget(mirror);
                    renderer.clear();
                    renderer.render(scene, camera);
                    renderer.setRenderTarget(null);
                    aura.visible = true;
                    body.scale.y = 1;
                    body.position.y = 0;
                    floor.position.y = level;
                    floorMat.uniforms.uAmount.value = (dark ? 0.34 : 0.22) * calm * lamps;
                    floor.visible = true;
                }
                renderer.render(scene, camera);
            } else {
                renderer.clear();
            }
            if (fade > 0 || warp > 0) city.render(flight.city, fade, warp, time, pointer);
        }

        layout();
        city.warmUp();
        addEventListener('resize', layout);
        new ResizeObserver(layout).observe(document.body);
        // Browsers pause this loop by themselves while the tab is hidden
        renderer.setAnimationLoop(frame);
        canvas.classList.add('is-ready');
        root.classList.add('scene-on');

        // The engraving is drawn before web fonts may have loaded; redraw it after
        document.fonts.load('800 128px Outfit').then(() => document.fonts.ready).then(() => {
            const g = engraving.image.getContext('2d');
            const s = engraving.image.width;
            g.clearRect(0, 0, s, s * 0.6);
            g.font = '800 128px Outfit, sans-serif';
            g.fillText('SOUJAS MANE', s / 2, s * 0.47);
            g.font = '700 46px "JetBrains Mono", monospace';
            g.fillText('B.SC. IT / MUMBAI', s / 2, s * 0.56);
            engraving.needsUpdate = true;
        });
    }
})();

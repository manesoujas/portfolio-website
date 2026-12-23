// ==============================
// 3D PROCESSOR SCENE (Three.js)
// A CPU that follows the scroll and comes apart, layer by layer,
// in the #core section. If WebGL is missing, the visitor prefers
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

    if (reduced || !hasWebGL()) return;

    // Set right away so the page height is final before Three.js arrives
    root.classList.add('has-3d');

    import(THREE_URL).then(start).catch((err) => {
        console.warn('3D scene unavailable, showing the static version:', err);
        root.classList.remove('has-3d');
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
        studio.background = new THREE.Color('#2a3548');
        panel('#ffffff', 5, 6, 3, 0, 8, 3);
        panel('#dcecff', 2.6, 12, 6, 0, 8, -3.5);
        panel('#9fdcff', 5, 3, 8, -8, 3, 2);
        panel(GREEN, 1.6, 3, 5, 8, 1, -2);
        panel('#ffffff', 3, 8, 1.2, 0, 3, 9);
        const pmrem = new THREE.PMREMGenerator(renderer);
        scene.environment = pmrem.fromScene(studio, 0.03).texture;
        pmrem.dispose();

        const key = new THREE.DirectionalLight('#ffffff', 1.6);
        key.position.set(3, 6, 5);
        scene.add(key);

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
        const steel = new THREE.MeshStandardMaterial({ color: '#c3ccd6', metalness: 1, roughness: 0.3 });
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
            new THREE.MeshStandardMaterial({ color: '#f2b94b', metalness: 1, roughness: 0.25 }),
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
        scene.add(chip);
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
            chip.add(layer.group);
        });

        // ---------- Scroll choreography ----------
        // x / y are fractions of half the screen, so poses adapt to any size.
        const POSES = {
            wide: {
                hero:    { x: 0.7,   y: 0.27,  s: 0.6,  rx: 0.85, ry: 0.65, e: 0.16, o: 1 },
                coreIn:  { x: 0.36,  y: -0.08, s: 0.95, rx: 0.62, ry: 0.8,  e: 0,    o: 1 },
                coreOut: { x: 0.36,  y: -0.08, s: 0.95, rx: 0.62, ry: 3.9,  e: 0,    o: 1 },
                stats:   { x: 0.1,   y: 0.64,  s: 0.26, rx: 0.8,  ry: 4.6,  e: 0,    o: 0.85 },
                quests:  { x: 0.68,  y: 0.45,  s: 0.46, rx: 0.8,  ry: 5.6,  e: 0.2,  o: 1 },
                contact: { x: -0.82, y: -0.1,  s: 0.6,  rx: 0.75, ry: 7,    e: 0,    o: 1 }
            },
            narrow: {
                hero:    { x: 0,    y: 0.42, s: 0.8,  rx: 0.9,  ry: 0.6, e: 0.1,  o: 0.45 },
                coreIn:  { x: 0,    y: 0.13, s: 0.52, rx: 0.6,  ry: 0.8, e: 0,    o: 1 },
                coreOut: { x: 0,    y: 0.13, s: 0.52, rx: 0.6,  ry: 3.9, e: 0,    o: 1 },
                stats:   { x: 0.6,  y: 0.72, s: 0.3,  rx: 0.8,  ry: 4.6, e: 0,    o: 0.3 },
                quests:  { x: 0.6,  y: 0.72, s: 0.3,  rx: 0.8,  ry: 5.6, e: 0.2,  o: 0.3 },
                contact: { x: 0,    y: 0.75, s: 0.36, rx: 0.75, ry: 7,   e: 0,    o: 0.4 }
            }
        };

        let halfW = 1;
        let halfH = 1;
        let fit = 1;
        let stops = [];

        function layout() {
            // clientWidth/Height follow the CSS box, which uses the large viewport unit
            const w = canvas.clientWidth;
            const h = canvas.clientHeight;
            if (!w || !h) return;
            const narrow = w < 1024 && h > w;
            renderer.setPixelRatio(Math.min(devicePixelRatio, narrow ? 1.5 : 2));
            renderer.setSize(w, h, false);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
            halfW = halfH * camera.aspect;
            fit = narrow ? Math.min(1, halfW / 2.1) : Math.min(1, halfW / 5.4);

            const top = (el) => el.getBoundingClientRect().top + scrollY;
            const max = root.scrollHeight - innerHeight;
            const p = POSES[narrow ? 'narrow' : 'wide'];
            const coreTop = top(core);
            stops = [
                { at: 0, pose: p.hero },
                { at: coreTop, pose: p.coreIn },
                { at: coreTop + core.offsetHeight - innerHeight, pose: p.coreOut, core: true },
                ...['stats', 'quests', 'contact'].map((id) => ({
                    at: Math.min(max, top(document.getElementById(id))), pose: p[id]
                }))
            ];
        }

        const pose = { x: 0, y: 0, s: 1, rx: 0, ry: 0, e: 0, o: 1 };
        let active = -1;

        function readScroll(y) {
            let i = 1;
            while (i < stops.length - 1 && y > stops[i].at) i++;
            const from = stops[i - 1];
            const to   = stops[i];
            const raw  = clamp((y - from.at) / Math.max(1, to.at - from.at));
            const t    = to.core ? raw : raw * raw * (3 - 2 * raw);
            for (const k in pose) pose[k] = lerp(from.pose[k], to.pose[k], t);

            let next = -1;
            if (to.core) {
                pose.e = smooth(0, 0.16, raw) * (1 - smooth(0.9, 1, raw));
                next = raw > 0.9 ? -1 : clamp(Math.floor((raw - 0.06) / 0.2), 0, 3);
            }
            return next;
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
        let eased = scrollY;
        let last  = performance.now();

        function frame(now) {
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;
            const ease = 1 - Math.exp(-dt * 7);
            eased     += (scrollY - eased) * ease;
            pointer.x += (pointer.tx - pointer.x) * ease;
            pointer.y += (pointer.ty - pointer.y) * ease;

            setActive(readScroll(eased));

            const time = now / 1000;
            chip.position.set(pose.x * halfW, pose.y * halfH + Math.sin(time * 0.9) * 0.06, 0);
            chip.scale.setScalar(pose.s * fit);
            chip.rotation.x = pose.rx + pointer.y * 0.12;
            chip.rotation.y = pose.ry + pointer.x * 0.25 + Math.sin(time * 0.35) * 0.08;

            const dark = root.classList.contains('dark');
            layers.forEach((layer, i) => {
                layer.focus += ((i === active ? 1 : 0) - layer.focus) * ease;
                layer.group.position.y = lerp(layer.closed, layer.open, pose.e);
                layer.group.scale.setScalar(1 + layer.focus * 0.07);
                layer.marker.material.opacity = layer.focus;
                layer.marker.material.color.set(dark ? CYAN : '#0077a3');
            });
            dieGlow.emissiveIntensity = 1 + Math.sin(time * 2.2) * 0.2 + layers[1].focus * 0.6;
            moveSignals(dt);

            canvas.style.opacity = pose.o;
            renderer.render(scene, camera);
        }

        layout();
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

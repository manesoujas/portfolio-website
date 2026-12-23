// ==============================
// CIRCUIT CITY
// The world inside the chip. scene3d.js calls createCity() once and then
// render(...) while the visitor scrolls through the fly-through.
// Everything is drawn with two small shaders, so it needs no image files.
// ==============================
window.createCity = (THREE, renderer, light) => {
    const scene  = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 260);
    const shared = {
        uTime: { value: 0 }, uFade: { value: 0 },
        uUnproject: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() }
    };

    const COMMON = `
        uniform float uTime;
        uniform float uFade;
        const vec3 NIGHT = vec3(0.012, 0.024, 0.05);
        const vec3 CYAN  = vec3(0.0, 0.82, 1.0);
        const vec3 GREEN = vec3(0.0, 1.0, 0.62);
        float hash(vec2 p) {
            p = fract(p * vec2(123.34, 456.21));
            p += dot(p, p + 45.32);
            return fract(p.x * p.y);
        }
        vec3 fog(vec3 c, float d) {
            return mix(vec3(0.01, 0.075, 0.13), c, exp(-pow(d / 95.0, 1.7)));
        }
    `;

    // ---------- Night sky, also fades the page out behind the city ----------
    const sky = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({
            uniforms: shared, transparent: true, depthTest: false, depthWrite: false,
            vertexShader: `
                varying vec2 vNdc;
                void main() { vNdc = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
            fragmentShader: `${COMMON}
                uniform mat4 uUnproject;
                uniform vec3 uEye;
                varying vec2 vNdc;
                void main() {
                    vec4 far = uUnproject * vec4(vNdc, 1.0, 1.0);
                    vec3 dir = normalize(far.xyz / far.w - uEye);
                    vec3 c = NIGHT + vec3(0.0, 0.055, 0.095) * exp(-abs(dir.y) * 7.0);

                    // The core: a ringed light at the end of the avenue
                    vec2 q = vec2(dir.x, dir.y - 0.13) / max(0.001, -dir.z);
                    float r = length(q);
                    float a = atan(q.y, q.x);
                    float ahead = step(dir.z, 0.0);
                    vec3 core = CYAN * exp(-r * 7.0) * 0.55;
                    core += vec3(0.75, 0.97, 1.0) * (1.0 - smoothstep(0.035, 0.05, r));
                    for (int i = 0; i < 4; i++) {
                        float k = float(i);
                        float R = 0.085 + k * 0.042;
                        float w = fwidth(r) + 0.0018;
                        float ring = 1.0 - smoothstep(w * 0.4, w * 1.4, abs(r - R));
                        float turn = a + uTime * (0.25 + k * 0.08) * (mod(k, 2.0) * 2.0 - 1.0);
                        float dash = smoothstep(-0.25, -0.1, sin(turn * (2.0 + k)));
                        core += mix(CYAN, GREEN, k == 2.0 ? 0.8 : 0.0) * ring * dash * (0.9 - k * 0.14);
                    }
                    gl_FragColor = vec4(c + core * ahead, uFade);
                }`
        })
    );
    sky.frustumCulled = false;
    sky.renderOrder = -2;
    scene.add(sky);

    // ---------- Streets with signals racing along them ----------
    const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(260, 420),
        new THREE.ShaderMaterial({
            uniforms: shared, transparent: true,
            vertexShader: `
                varying vec3 vWorld;
                varying vec3 vView;
                void main() {
                    vec4 w = modelMatrix * vec4(position, 1.0);
                    vec4 v = viewMatrix * w;
                    vWorld = w.xyz;
                    vView = v.xyz;
                    gl_Position = projectionMatrix * v;
                }`,
            fragmentShader: `${COMMON}
                varying vec3 vWorld;
                varying vec3 vView;
                // across = position over the lanes, along = direction of travel
                vec3 lanes(float across, float along, float size) {
                    float id   = floor(across / size);
                    float d    = abs(fract(across / size) - 0.5) * size;
                    float px   = fwidth(across) * 1.2;
                    float line = 1.0 - smoothstep(0.03, 0.03 + px, d);
                    float glow = exp(-d * 5.0);
                    float h    = hash(vec2(id, 7.0));
                    float dir  = h > 0.5 ? 1.0 : -1.0;
                    float run  = fract(along * 0.022 * dir + uTime * (0.16 + h * 0.3) + h * 9.0);
                    float head = pow(run, 14.0);
                    vec3 tint  = h > 0.82 ? GREEN : CYAN;
                    return tint * (line * 0.22 + (line + glow * 0.7) * head * 1.9);
                }
                void main() {
                    vec3 c = NIGHT * 1.5;
                    c += lanes(vWorld.x, vWorld.z, 1.5);
                    c += lanes(vWorld.z, vWorld.x, 6.0) * 0.5;
                    gl_FragColor = vec4(fog(c, length(vView)), uFade);
                }`
        })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.z = -110;
    ground.renderOrder = -1;
    ground.frustumCulled = false;
    scene.add(ground);

    // ---------- Buildings ----------
    let seed = 11;
    const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
    };
    const HALF = light ? 7 : 12;
    const spots = [];
    for (let row = -4; row < 40; row++) {
        for (let col = -HALF; col <= HALF; col++) {
            if (col === 0) continue; // the avenue the camera flies along
            if (rand() < 0.08) continue;
            const side = Math.sign(col);
            const near = Math.abs(col);
            const tall = Math.pow(rand(), 2.4) * (near === 1 ? 12 : 22) + 1.5;
            spots.push([
                side * (near * 6 + 0.5), tall, -row * 6,
                3 + rand() * 1.8, 3 + rand() * 1.8, rand()
            ]);
        }
    }
    const boxes = new THREE.InstancedMesh(
        new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
        new THREE.ShaderMaterial({
            uniforms: shared, transparent: true,
            vertexShader: `
                attribute float aSeed;
                varying vec3 vLocal;
                varying vec3 vSize;
                varying vec3 vNormalW;
                varying float vSeed;
                varying float vDist;
                void main() {
                    vSize = vec3(instanceMatrix[0][0], instanceMatrix[1][1], instanceMatrix[2][2]);
                    vLocal = position * vSize;
                    vNormalW = normal;
                    vSeed = aSeed;
                    vec4 v = viewMatrix * instanceMatrix * vec4(position, 1.0);
                    vDist = length(v.xyz);
                    gl_Position = projectionMatrix * v;
                }`,
            fragmentShader: `${COMMON}
                varying vec3 vLocal;
                varying vec3 vSize;
                varying vec3 vNormalW;
                varying float vSeed;
                varying float vDist;
                void main() {
                    bool roof = vNormalW.y > 0.5;
                    vec2 p, s;
                    if (roof) { p = vLocal.xz + vSize.xz * 0.5; s = vSize.xz; }
                    else if (abs(vNormalW.x) > 0.5) { p = vec2(vLocal.z + vSize.z * 0.5, vLocal.y); s = vSize.zy; }
                    else { p = vec2(vLocal.x + vSize.x * 0.5, vLocal.y); s = vSize.xy; }

                    vec3 tint = vSeed > 0.86 ? GREEN : CYAN;
                    vec2 e = min(p, s - p);
                    float d = roof ? min(e.x, e.y) : min(e.x, s.y - p.y);
                    float px = fwidth(d) * 1.2;
                    float edge = 1.0 - smoothstep(0.02, 0.02 + px, d);
                    vec3 c = NIGHT * (roof ? 2.4 : 1.6);
                    c += tint * (edge * 0.85 + exp(-d * 6.0) * 0.16);

                    // Memory cells: small lit windows that switch on and off
                    vec2 grid = p / vec2(0.42, 0.3);
                    vec2 id = floor(grid);
                    vec2 f = abs(fract(grid) - 0.5);
                    float cell = step(f.x, 0.34) * step(f.y, 0.22);
                    float h = hash(id + floor(vSeed * 97.0));
                    float lit = step(0.74, h) * (0.55 + 0.45 * sin(uTime * (0.6 + h * 2.0) + h * 40.0));
                    float inside = step(0.3, min(e.x, e.y));
                    float detail = 1.0 - smoothstep(35.0, 75.0, vDist);
                    c += tint * cell * lit * inside * (roof ? 0.35 : 0.6) * detail;

                    // Light rising from the street
                    if (!roof) c += CYAN * 0.14 * exp(-vLocal.y * 0.8);
                    gl_FragColor = vec4(fog(c, vDist), uFade);
                }`
        }),
        spots.length
    );
    const seeds = new Float32Array(spots.length);
    const m = new THREE.Matrix4();
    spots.forEach(([x, h, z, w, d, s], i) => {
        m.makeScale(w, h, d).setPosition(x, 0, z);
        boxes.setMatrixAt(i, m);
        seeds[i] = s;
    });
    boxes.geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
    boxes.frustumCulled = false;
    scene.add(boxes);

    // ---------- Light traffic above the streets ----------
    const TRAFFIC = light ? 40 : 90;
    const lanes = new Float32Array(TRAFFIC * 4);
    for (let i = 0; i < TRAFFIC; i++) {
        const lane = Math.floor(rand() * 5) - 2;
        lanes.set([lane * 6 + 3 + (rand() - 0.5), 2 + rand() * 13, rand(), rand()], i * 4);
    }
    const beams = new THREE.InstancedBufferGeometry();
    const beam = new THREE.BoxGeometry(0.06, 0.06, 5);
    beams.index = beam.index;
    beams.setAttribute('position', beam.attributes.position);
    beams.setAttribute('aLane', new THREE.InstancedBufferAttribute(lanes, 4));
    beams.instanceCount = TRAFFIC;
    const traffic = new THREE.Mesh(beams, new THREE.ShaderMaterial({
        uniforms: shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: `
            uniform float uTime;
            attribute vec4 aLane;
            varying float vAlong;
            varying float vTint;
            varying float vDist;
            void main() {
                float dir = aLane.w > 0.5 ? 1.0 : -1.0;
                float z = 20.0 - fract(aLane.z + uTime * dir * (0.035 + aLane.w * 0.04)) * 230.0;
                vAlong = 0.5 + position.z / 5.0 * -dir;
                vTint = aLane.z;
                vec4 v = viewMatrix * vec4(aLane.x + position.x, aLane.y + position.y, z + position.z, 1.0);
                vDist = length(v.xyz);
                gl_Position = projectionMatrix * v;
            }`,
        fragmentShader: `${COMMON}
            varying float vAlong;
            varying float vTint;
            varying float vDist;
            void main() {
                vec3 tint = vTint > 0.8 ? GREEN : mix(CYAN, vec3(1.0), 0.35);
                gl_FragColor = vec4(tint * pow(vAlong, 3.0) * exp(-vDist / 90.0), uFade);
            }`
    }));
    traffic.frustumCulled = false;
    traffic.renderOrder = 1;
    scene.add(traffic);

    // ---------- Light streaks that carry the camera from the chip into the city ----------
    const warpScene = new THREE.Scene();
    const warp = { uWarp: { value: 0 }, uTime: shared.uTime, uAspect: { value: 1 }, uTravel: { value: 0 } };
    const streaks = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({
            uniforms: warp, transparent: true, depthTest: false, depthWrite: false,
            blending: THREE.AdditiveBlending,
            vertexShader: `
                varying vec2 vNdc;
                void main() { vNdc = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
            fragmentShader: `
                uniform float uWarp, uTime, uAspect, uTravel;
                varying vec2 vNdc;
                float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
                void main() {
                    vec2 p = vec2(vNdc.x * uAspect, vNdc.y) / max(1.0, uAspect * 0.6);
                    float r = length(p);
                    float a = atan(p.y, p.x) / 6.28318 + 0.5;
                    vec3 c = vec3(0.0);
                    for (int i = 0; i < 3; i++) {
                        float k = float(i);
                        float n = 70.0 + k * 50.0;
                        float id = floor(a * n);
                        float h = hash(id + k * 91.0);
                        float across = 1.0 - smoothstep(0.1, 0.5, abs(fract(a * n) - 0.5));
                        float depth = 0.22 / (r + 0.06);
                        float run = fract(depth + uTravel * (2.0 + h * 3.0) + uTime * 0.25 + h);
                        float on = step(0.45, h) * pow(run, 5.0) * across;
                        c += mix(vec3(0.0, 0.75, 1.0), vec3(0.2, 1.0, 0.7), step(0.88, h)) * on;
                    }
                    c *= smoothstep(0.05, 0.6, r) * 1.3;
                    c += vec3(0.35, 0.85, 1.0) * exp(-r * 3.2) * 0.9;
                    gl_FragColor = vec4(c * uWarp, uWarp);
                }`
        })
    );
    streaks.frustumCulled = false;
    warpScene.add(streaks);

    // ---------- Flight path: drop in, race down the avenue, climb out ----------
    const path = (pts) => new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const fly = path([
        [0, 62, -8], [0, 30, -8], [0, 7, -22], [0, 3, -52], [0, 3.4, -86], [0, 9, -118], [0, 30, -140]
    ]);
    const aim = path([
        [0, 0, -10], [0, 0, -20], [0, 2, -52], [0, 3.6, -84], [0, 5, -120], [0, 10, -160], [0, 24, -200]
    ]);
    const eye = new THREE.Vector3();
    const target = new THREE.Vector3();

    function resize(aspect) {
        camera.aspect = aspect;
        camera.fov = aspect < 1 ? 68 : 55;
        camera.updateProjectionMatrix();
        warp.uAspect.value = aspect;
    }

    function render(progress, fade, warpAmount, time, pointer) {
        shared.uTime.value = time;
        shared.uFade.value = fade;
        fly.getPoint(progress, eye);
        aim.getPoint(progress, target);
        camera.position.copy(eye);
        camera.lookAt(target);
        camera.rotateY(-pointer.x * 0.05);
        camera.rotateX(-pointer.y * 0.03);
        camera.updateMatrixWorld();
        shared.uEye.value.copy(camera.position);
        shared.uUnproject.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
        warp.uWarp.value = warpAmount;
        warp.uTravel.value = progress * 4;
        renderer.autoClear = false;
        renderer.clearDepth();
        if (fade > 0) renderer.render(scene, camera);
        if (warpAmount > 0) renderer.render(warpScene, camera);
        renderer.autoClear = true;
    }

    // Draw everything once, invisibly, so nothing has to load mid-scroll
    function warmUp() {
        render(0.5, 1e-4, 1e-4, 0, { x: 0, y: 0 });
    }

    return { resize, render, warmUp };
};

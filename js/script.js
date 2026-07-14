document.addEventListener("DOMContentLoaded", () => {
    console.log("System initialization started...");

    // ==========================================
    // 1. NAVIGATION & TAB SWITCHING ENGINE
    // ==========================================
    if (typeof $ !== 'undefined') {
        $('.hub-tab-btn').on('click', function() {
            const chosenTarget = $(this).data('target');
            $('.hub-tab-btn').removeClass('active');
            $(this).addClass('active');
            $('.hub-panel').removeClass('active');
            $('#' + chosenTarget).addClass('active');
        });

        $('.nav-link').on('click', function(e) {
            const targetTab = $(this).data('target-tab');
            if (targetTab) {
                $('.hub-tab-btn[data-target="' + targetTab + '"]').click();
            }
            $('.nav-link').removeClass('active');
            $(this).addClass('active');
        });
    } else {
        console.warn("jQuery is not loaded. Tab navigation skipped.");
    }

    // Shared global mouse tracking matrix
    let globalMouse = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    window.addEventListener('mousemove', (e) => {
        globalMouse.x = e.clientX;
        globalMouse.y = e.clientY;
    });

    // ==========================================
    // 2. FLUID CURSOR EFFECT ENGINE
    // ==========================================
    const fluidCanvas = document.getElementById('fluid-canvas');
    if (fluidCanvas) {
        try {
            const glFluid = fluidCanvas.getContext('webgl') || fluidCanvas.getContext('experimental-webgl');
            if (!glFluid) throw new Error("Could not acquire Fluid WebGL context");

            const FLUID_CONFIG = { SPLAT_RADIUS: 0.2, DENSITY_DISSIPATION: 3.5, COLOR_SPEED: 10.0 };

            function resizeFluid() {
                fluidCanvas.width = window.innerWidth;
                fluidCanvas.height = window.innerHeight;
                glFluid.viewport(0, 0, fluidCanvas.width, fluidCanvas.height);
            }
            window.addEventListener('resize', resizeFluid);
            resizeFluid();

            const fluidVs = `attribute vec2 position; varying vec2 vUv; void main() { vUv = position * 0.5 + 0.5; vUv.y = 1.0 - vUv.y; gl_Position = vec4(position, 0.0, 1.0); }`;
            const fluidFs = `
                precision highp float;
                varying vec2 vUv;
                uniform vec2 uMouse;
                uniform vec2 uResolution;
                uniform float uTime;
                uniform float uRadius;
                uniform float uDissipation;
                uniform float uColorSpeed;
                void main() {
                    vec2 st = gl_FragCoord.xy / uResolution.xy;
                    vec2 mouseSt = uMouse / uResolution.xy;
                    mouseSt.y = 1.0 - mouseSt.y;
                    float dist = distance(st, mouseSt);
                    vec3 color1 = vec3(0.02, 0.71, 0.83); 
                    vec3 color2 = vec3(0.39, 0.40, 0.95);
                    vec3 finalColor = mix(color1, color2, sin(uTime * uColorSpeed + st.x) * 0.5 + 0.5);
                    float intensity = smoothstep(uRadius, 0.0, dist); 
                    intensity = pow(intensity, uDissipation);
                    gl_FragColor = vec4(finalColor * intensity, intensity * 0.8);
                }
            `;

            function createShader(gl, type, source) {
                const shader = gl.createShader(type);
                gl.shaderSource(shader, source);
                gl.compileShader(shader);
                if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
                    console.error("Shader compile log:", gl.getShaderInfoLog(shader));
                    return null;
                }
                return shader;
            }

            const vs = createShader(glFluid, glFluid.VERTEX_SHADER, fluidVs);
            const fs = createShader(glFluid, glFluid.FRAGMENT_SHADER, fluidFs);
            const fluidProg = glFluid.createProgram();
            glFluid.attachShader(fluidProg, vs);
            glFluid.attachShader(fluidProg, fs);
            glFluid.linkProgram(fluidProg);

            const vertices = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);
            const buf = glFluid.createBuffer();
            glFluid.bindBuffer(glFluid.ARRAY_BUFFER, buf);
            glFluid.bufferData(glFluid.ARRAY_BUFFER, vertices, glFluid.STATIC_DRAW);
            const posLoc = glFluid.getAttribLocation(fluidProg, 'position');
            glFluid.enableVertexAttribArray(posLoc);
            glFluid.vertexAttribPointer(posLoc, 2, glFluid.FLOAT, false, 0, 0);

            const uMouseLoc = glFluid.getUniformLocation(fluidProg, 'uMouse');
            const uResLoc = glFluid.getUniformLocation(fluidProg, 'uResolution');
            const uTimeLoc = glFluid.getUniformLocation(fluidProg, 'uTime');
            const uRadiusLoc = glFluid.getUniformLocation(fluidProg, 'uRadius');
            const uDissipationLoc = glFluid.getUniformLocation(fluidProg, 'uDissipation');
            const uColorSpeedLoc = glFluid.getUniformLocation(fluidProg, 'uColorSpeed');

            let fMouseX = window.innerWidth / 2, fMouseY = window.innerHeight / 2;

            function loopFluid(t) {
                t *= 0.001;
                fMouseX += (globalMouse.x - fMouseX) * 0.08;
                fMouseY += (globalMouse.y - fMouseY) * 0.08;
                glFluid.clearColor(0, 0, 0, 0);
                glFluid.clear(glFluid.COLOR_BUFFER_BIT);
                glFluid.useProgram(fluidProg);
                glFluid.uniform2f(uMouseLoc, fMouseX, fMouseY);
                glFluid.uniform2f(uResLoc, fluidCanvas.width, fluidCanvas.height);
                glFluid.uniform1f(uTimeLoc, t);
                glFluid.uniform1f(uRadiusLoc, FLUID_CONFIG.SPLAT_RADIUS);
                glFluid.uniform1f(uDissipationLoc, FLUID_CONFIG.DENSITY_DISSIPATION);
                glFluid.uniform1f(uColorSpeedLoc, FLUID_CONFIG.COLOR_SPEED);
                glFluid.drawArrays(glFluid.TRIANGLES, 0, 6);
                requestAnimationFrame(loopFluid);
            }
            requestAnimationFrame(loopFluid);
            console.log("Fluid cursor engine active.");
        } catch (err) {
            console.error("Fluid Canvas Error:", err);
        }
    }

    // ==========================================
    // 3. LIGHT RAYS EFFECT ENGINE
    // ==========================================
    const raysContainer = document.getElementById('light-rays-container');
    if (!raysContainer) {
        console.error("LightRays: #light-rays-container element not found in DOM.");
    }
    if (raysContainer) {
        console.log("LightRays: container found, size:", raysContainer.clientWidth, "x", raysContainer.clientHeight);
        // Fixed: Scoped the library check using a guard clause so it doesn't break future implementations
        if (typeof ogl === 'undefined') {
            console.error("LightRays: OGL library is not loaded (window.ogl is undefined). Check that the <script src='.../ogl.umd.js'> tag in <head> loaded successfully — open the Network tab and look for ogl.umd.js.");
        } else {
            try {
                const RAYS_CONFIG = {
                    origin: 'top-center',
                    color: [0.4, 0.85, 1.0],   // brighter cyan so it's unmistakable against the dark theme
                    speed: 1.0,
                    lightSpread: 1.2,
                    rayLength: 2.5,
                    pulsating: false,
                    fadeDistance: 1.2,
                    saturation: 1.2,
                    mouseInfluence: 0.15
                };

                function getAnchorAndDir(origin, w, h) {
                    const outside = 0.2;
                    switch (origin) {
                        case 'top-left':      return { anchor: [0, -outside * h], dir: [0, 1] };
                        case 'top-right':     return { anchor: [w, -outside * h], dir: [0, 1] };
                        case 'left':          return { anchor: [-outside * w, 0.5 * h], dir: [1, 0] };
                        case 'right':         return { anchor: [(1 + outside) * w, 0.5 * h], dir: [-1, 0] };
                        case 'bottom-left':   return { anchor: [0, (1 + outside) * h], dir: [0, -1] };
                        case 'bottom-center': return { anchor: [0.5 * w, (1 + outside) * h], dir: [0, -1] };
                        case 'bottom-right':  return { anchor: [w, (1 + outside) * h], dir: [0, -1] };
                        default:              return { anchor: [0.5 * w, -outside * h], dir: [0, 1] };
                    }
                }

                const renderer = new ogl.Renderer({ dpr: Math.min(window.devicePixelRatio, 2), alpha: true });
                const gl = renderer.gl;
                gl.canvas.style.width = '100%';
                gl.canvas.style.height = '100%';
                raysContainer.appendChild(gl.canvas);

                const vert = `attribute vec2 position; varying vec2 vUv; void main() { vUv = position * 0.5 + 0.5; gl_Position = vec4(position, 0.0, 1.0); }`;
                const frag = `
                    precision highp float;
                    uniform float iTime;
                    uniform vec2  iResolution;
                    uniform vec2  rayPos;
                    uniform vec2  rayDir;
                    uniform vec3  raysColor;
                    uniform float raysSpeed;
                    uniform float lightSpread;
                    uniform float rayLength;
                    uniform float pulsating;
                    uniform float fadeDistance;
                    uniform float saturation;
                    uniform vec2  mousePos;
                    uniform float mouseInfluence;
                    varying vec2 vUv;

                    float rayStrength(vec2 raySource, vec2 rayRefDirection, vec2 coord, float seedA, float seedB, float speed) {
                        vec2 sourceToCoord = coord - raySource;
                        vec2 dirNorm = normalize(sourceToCoord);
                        float cosAngle = dot(dirNorm, rayRefDirection);
                        float spreadFactor = pow(max(cosAngle, 0.0), 1.0 / max(lightSpread, 0.001));
                        float distance = length(sourceToCoord);
                        float maxDistance = iResolution.x * rayLength;
                        float lengthFalloff = clamp((maxDistance - distance) / maxDistance, 0.0, 1.0);
                        float fadeFalloff = clamp((iResolution.x * fadeDistance - distance) / (iResolution.x * fadeDistance), 0.5, 1.0);
                        float pulse = pulsating > 0.5 ? (0.8 + 0.2 * sin(iTime * speed * 3.0)) : 1.0;
                        float baseStrength = clamp((0.45 + 0.15 * sin(cosAngle * seedA + iTime * speed)) + (0.3 + 0.2 * cos(-cosAngle * seedB + iTime * speed)), 0.0, 1.0);
                        return baseStrength * lengthFalloff * fadeFalloff * spreadFactor * pulse;
                    }

                    void main() {
                        vec2 coord = vec2(gl_FragCoord.x, iResolution.y - gl_FragCoord.y);
                        vec2 finalRayDir = rayDir;
                        if (mouseInfluence > 0.0) {
                            vec2 mouseScreenPos = mousePos * iResolution.xy;
                            vec2 mouseDirection = normalize(mouseScreenPos - rayPos);
                            finalRayDir = normalize(mix(rayDir, mouseDirection, mouseInfluence));
                        }
                        vec4 rays1 = vec4(1.0) * rayStrength(rayPos, finalRayDir, coord, 36.2214, 21.11349, 1.5 * raysSpeed);
                        vec4 rays2 = vec4(1.0) * rayStrength(rayPos, finalRayDir, coord, 22.3991, 18.0234, 1.1 * raysSpeed);
                        vec4 finalColor = rays1 * 0.5 + rays2 * 0.4;
                        
                        float brightness = 1.0 - (coord.y / iResolution.y);
                        finalColor.x *= 0.1 + brightness * 0.8;
                        finalColor.y *= 0.3 + brightness * 0.6;
                        finalColor.z *= 0.5 + brightness * 0.5;
                        
                        finalColor.rgb *= raysColor * 1.8;
                        gl_FragColor = finalColor;
                    }
                `;

                const uniforms = {
                    iTime: { value: 0 },
                    iResolution: { value: [1, 1] },
                    rayPos: { value: [0, 0] },
                    rayDir: { value: [0, 1] },
                    raysColor: { value: RAYS_CONFIG.color },
                    raysSpeed: { value: RAYS_CONFIG.speed },
                    lightSpread: { value: RAYS_CONFIG.lightSpread },
                    rayLength: { value: RAYS_CONFIG.rayLength },
                    pulsating: { value: RAYS_CONFIG.pulsating ? 1.0 : 0.0 },
                    fadeDistance: { value: RAYS_CONFIG.fadeDistance },
                    saturation: { value: RAYS_CONFIG.saturation },
                    mousePos: { value: [0.5, 0.5] },
                    mouseInfluence: { value: RAYS_CONFIG.mouseInfluence }
                };

                const geometry = new ogl.Triangle(gl);
                const program = new ogl.Program(gl, { vertex: vert, fragment: frag, uniforms });
                const mesh = new ogl.Mesh(gl, { geometry, program });

                let smoothMouse = { x: 0.5, y: 0.5 };

                function updatePlacement() {
                    const wCSS = raysContainer.clientWidth;
                    const hCSS = raysContainer.clientHeight;
                    renderer.setSize(wCSS, hCSS);
                    
                    const dpr = renderer.dpr;
                    const w = wCSS * dpr;
                    const h = hCSS * dpr;
                    
                    uniforms.iResolution.value = [w, h];
                    const { anchor, dir } = getAnchorAndDir(RAYS_CONFIG.origin, w, h);
                    uniforms.rayPos.value = anchor;
                    uniforms.rayDir.value = dir;
                }

                window.addEventListener('resize', updatePlacement);
                updatePlacement();

                function loopRays(t) {
                    uniforms.iTime.value = t * 0.001;
                    
                    const rect = raysContainer.getBoundingClientRect();
                    const currentMouseX = (globalMouse.x - rect.left) / (rect.width || 1);
                    const currentMouseY = (globalMouse.y - rect.top) / (rect.height || 1);

                    const smoothing = 0.92;
                    smoothMouse.x = smoothMouse.x * smoothing + currentMouseX * (1 - smoothing);
                    smoothMouse.y = smoothMouse.y * smoothing + currentMouseY * (1 - smoothing);
                    uniforms.mousePos.value = [smoothMouse.x, smoothMouse.y];

                    renderer.render({ scene: mesh });
                    requestAnimationFrame(loopRays);
                }
                requestAnimationFrame(loopRays);
                console.log("LightRays engine active.");
            } catch (err) {
                console.error("LightRays Framework Error:", err);
            }
        }
    }
});
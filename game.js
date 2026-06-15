// Zenith: Rage Golf - Main Game Logic
window.addEventListener('DOMContentLoaded', () => {
    // --- Canvas Setup ---
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');
    
    // --- DOM Elements ---
    const hud = document.getElementById('hud');
    const hudTime = document.getElementById('hud-time');
    const hudShots = document.getElementById('hud-shots');
    const hudHeight = document.getElementById('hud-height');
    const hudMaxHeight = document.getElementById('hud-max-height');
    const hudSettingsBtn = document.getElementById('hud-settings-btn');
    const hudResetBtn = document.getElementById('hud-reset-btn');
    
    const progressContainer = document.getElementById('progress-container');
    const progressBarFill = document.getElementById('progress-bar-fill');
    const progressIndicator = document.getElementById('progress-indicator');
    
    const rageOverlay = document.getElementById('rage-overlay');
    const rageQuote = document.getElementById('rage-quote');
    
    const mainMenu = document.getElementById('main-menu');
    const startBtn = document.getElementById('start-btn');
    const menuSettingsBtn = document.getElementById('menu-settings-btn');
    const howToBtn = document.getElementById('how-to-btn');
    
    const howToModal = document.getElementById('how-to-modal');
    const closeHowTo = document.getElementById('close-how-to');
    
    const settingsModal = document.getElementById('settings-modal');
    const closeSettings = document.getElementById('close-settings');
    const soundToggle = document.getElementById('sound-toggle');
    const musicToggle = document.getElementById('music-toggle');
    const shakeToggle = document.getElementById('shake-toggle');
    const deleteProgressBtn = document.getElementById('delete-progress-btn');
    
    const winScreen = document.getElementById('win-screen');
    const winTime = document.getElementById('win-time');
    const winShots = document.getElementById('win-shots');
    const winRecordMsg = document.getElementById('win-record-msg');
    const restartBtn = document.getElementById('restart-btn');

    // --- Game Configuration & Constants ---
    const MAP_WIDTH = 800;
    const MAP_HEIGHT = 12000;
    const GRAVITY = -0.22;       // Map coordinates (Y goes up, so gravity pulls Y down)
    const AIR_RESISTANCE = 0.993; // Velocity decay per frame
    const MIN_SPEED_TO_MOVE = 0.05;
    const MAX_LAUNCH_FORCE = 200; // Max drag distance in pixels
    const FORCE_SCALE = 0.09;    // Convert drag pixels to velocity
    
    // Camera follow parameters
    const camera = { x: MAP_WIDTH / 2, y: 300 };
    let screenShake = 0;
    
    // Game State
    let gameState = 'menu'; // menu, playing, win
    let shotsCount = 0;
    
    // Debug mode state
    let debugMode = false;
    const debugKeys = { w: false, a: false, s: false, d: false };
    let shiftPressed = false;
    let startTime = 0;
    let elapsedTime = 0; // in seconds
    let timerInterval = null;
    let saveInterval = null;
    let personalBestTime = localStorage.getItem('zenith_pb_time') ? parseFloat(localStorage.getItem('zenith_pb_time')) : null;
    let personalBestShots = localStorage.getItem('zenith_pb_shots') ? parseInt(localStorage.getItem('zenith_pb_shots')) : null;
    let lastStageId = 1;
    
    // Player object
    const player = {
        x: 200,
        y: 112,
        vx: 0,
        vy: 0,
        radius: 12,
        isGrounded: false,
        isStuck: false,
        stuckNormal: { x: 0, y: 0 },
        maxHeight: 112,
        lastGroundedY: 112,
        trail: [], // Array of past positions for glowing trail
        isTouchingPlatform: false
    };

    function canPlayerLaunch() {
        if (player.isGrounded || player.isStuck) return true;
        if (player.isTouchingPlatform && Math.hypot(player.vx, player.vy) < 0.8) return true;
        return false;
    }

    // Aiming state
    let mouseMap = { x: 200, y: 112 }; // Default to player spawn
    let isMouseOver = false;
    let isTouchAiming = false;
    
    // Particle system
    let particles = [];
    let floatingTexts = [];
    
    // Space Aesthetics Elements
    let stars = [];
    const backgroundPlanets = [
        { x: 150, y: 1500, radius: 50, color1: '#8a2be2', color2: '#4b0082', hasRing: true },
        { x: 650, y: 4000, radius: 85, color1: '#00f2fe', color2: '#005f73', hasRing: false },
        { x: 200, y: 7500, radius: 70, color1: '#ff007f', color2: '#800040', hasRing: true },
        { x: 600, y: 10500, radius: 110, color1: '#ffbb00', color2: '#ff3300', hasRing: false }
    ];
    const nebulas = [
        { x: 300, y: 800, radius: 250, color: 'rgba(138, 43, 226, 0.15)' }, // Purple
        { x: 500, y: 3000, radius: 350, color: 'rgba(0, 242, 254, 0.12)' }, // Cyan
        { x: 200, y: 6000, radius: 400, color: 'rgba(255, 0, 127, 0.12)' }, // Pink
        { x: 400, y: 9000, radius: 300, color: 'rgba(57, 255, 20, 0.08)' }  // Green
    ];
    
    // Settings state
    let settings = {
        sound: true,
        music: true,
        shake: true
    };
    
    // Level Map Elements
    let platforms = [];
    let bumpers = [];
    let portals = [];
    
    // Demotivating Rage Quotes
    const rageQuotes = [
        "La gravedad es una amante cruel.",
        "¿Duele ver cómo cae todo tu progreso?",
        "Eso no ha estado ni cerca.",
        "¿De verdad estás llorando?",
        "Tal vez el golf no es lo tuyo.",
        "Podrías dedicarte al parchís.",
        "Tranquilo, la caída libre es relajante.",
        "Vaya... otra vez al fondo.",
        "Casi... pero no.",
        "¿Ha sido culpa del viento?",
        "No te enfades, solo es física básica.",
        "¿Has probado a apuntar mejor?",
        "Disfruta del viaje de vuelta.",
        "Respira hondo... y vuelve a fallar."
    ];
    let quoteTimeout = null;

    // Stage definition
    const stages = [
        { id: 1, name: "Las Ruinas", startY: 0, endY: 2000, checkpointX: 200, checkpointY: 112, color1: "#020205", color2: "#080812" },
        { id: 2, name: "Glaciar Deslizante", startY: 2000, endY: 4500, checkpointX: 400, checkpointY: 2062, color1: "#010206", color2: "#040718" },
        { id: 3, name: "Campos de Bumpers", startY: 4500, endY: 7000, checkpointX: 400, checkpointY: 4562, color1: "#030107", color2: "#0c0418" },
        { id: 4, name: "Trepa de Enredaderas", startY: 7000, endY: 9500, checkpointX: 400, checkpointY: 7062, color1: "#010302", color2: "#040f0b" },
        { id: 5, name: "Valle de Pinchos", startY: 9500, endY: 11800, checkpointX: 400, checkpointY: 9562, color1: "#040101", color2: "#140404" },
        { id: 6, name: "El Cenit", startY: 11800, endY: 12000, checkpointX: 400, checkpointY: 11832, color1: "#000000", color2: "#050505" }
    ];

    function getCurrentStage(y) {
        for (let i = stages.length - 1; i >= 0; i--) {
            if (y >= stages[i].startY) return stages[i];
        }
        return stages[0];
    }

    // --- LEVEL CREATION ---
    
    function addPlatform(x1, y1, x2, y2, type = 'normal') {
        platforms.push({ x1, y1, x2, y2, type });
    }

    function addBox(x, y, w, h, type = 'normal') {
        // Bottom wall (facing up)
        addPlatform(x, y, x + w, y, type);
        // Top wall (facing down)
        addPlatform(x, y + h, x + w, y + h, type);
        // Left wall (facing right)
        addPlatform(x, y, x, y + h, type);
        // Right wall (facing left)
        addPlatform(x + w, y, x + w, y + h, type);
    }
    
    function addSpikes(x1, y1, x2, y2) {
        addPlatform(x1, y1, x2, y2, 'spike');
    }
    
    function addBumper(x, y, radius) {
        bumpers.push({ x, y, radius, baseRadius: radius, scale: 1.0 });
    }
    
    function addPortal(id, x, y, targetId, color = '#00f2fe') {
        portals.push({ id, x, y, targetId, color, cooldown: 0, radius: 22 });
    }

    function createLevel() {
        platforms = [];
        bumpers = [];
        portals = [];
        
        // --- OUTER BOUNDARIES ---
        // Left boundary
        addPlatform(0, 0, 0, MAP_HEIGHT, 'normal');
        // Right boundary
        addPlatform(MAP_WIDTH, 0, MAP_WIDTH, MAP_HEIGHT, 'normal');
        // Floor
        addPlatform(0, 0, MAP_WIDTH, 0, 'normal');
        // Ceiling
        addPlatform(0, MAP_HEIGHT, MAP_WIDTH, MAP_HEIGHT, 'normal');

        // --- STAGE 1: LAS RUINAS (0 - 2000) ---
        // Basic tutorial slopes and boxes
        addPlatform(100, 100, 300, 100, 'normal');
        addPlatform(300, 100, 500, 250, 'normal');
        addPlatform(500, 250, 700, 250, 'normal');
        
        // Gaps and ledges
        addPlatform(150, 400, 350, 400, 'normal');
        addPlatform(450, 450, 650, 450, 'normal');
        
        // Obstacle blocks
        addBox(300, 550, 200, 80, 'normal');
        addPlatform(100, 680, 280, 680, 'normal');
        addPlatform(520, 680, 700, 680, 'normal');
        
        // Vertical climb section
        addPlatform(0, 850, 250, 950, 'normal');
        addPlatform(550, 950, 800, 850, 'normal');
        addBox(350, 1050, 100, 100, 'normal');
        addPlatform(150, 1200, 300, 1200, 'normal');
        addPlatform(500, 1200, 650, 1200, 'normal');
        
        // High ruins bridge
        addPlatform(50, 1400, 250, 1400, 'normal');
        addPlatform(320, 1450, 480, 1450, 'normal');
        addPlatform(550, 1400, 750, 1400, 'normal');
        
        // Zigzag jump to Stage 2 (extended to walls, widened center platform to make climb easier)
        addPlatform(0, 1600, 250, 1700, 'normal');
        addPlatform(550, 1700, 800, 1600, 'normal');
        addPlatform(250, 1820, 550, 1820, 'normal');
        
        // --- STAGE 2: GLACIAR DESLIZANTE (2000 - 4500) ---
        // Checkpoint platform
        addPlatform(200, 2050, 600, 2050, 'normal');
        
        // Giant ice slide left to right with non-overlapping landing platforms
        addPlatform(0, 2150, 100, 2150, 'normal'); // Left landing platform 1 (with 70px gap to ice slide)
        addPlatform(170, 2150, 550, 2400, 'ice'); // Ice slide 1 (middle)
        addPlatform(620, 2400, 750, 2400, 'normal'); // Right landing platform 1 (with 70px gap to ice slide)
        
        // opposing ice slide right to left with non-overlapping landing platforms
        addPlatform(650, 2450, 800, 2450, 'normal'); // Right landing platform 2 (with 70px gap to ice slide)
        addPlatform(580, 2450, 250, 2700, 'ice'); // Ice slide 2 (middle)
        addPlatform(50, 2700, 180, 2700, 'normal'); // Left landing platform 2 (with 70px gap to ice slide)
        
        // Ledge to recover
        addPlatform(80, 2800, 220, 2800, 'normal');
        
        // Small normal blocks inside ice slides
        addBox(350, 2550, 100, 40, 'normal');
        
        // Vertical ice chimneys (bounce walls)
        addPlatform(500, 2900, 650, 2900, 'normal');
        addPlatform(150, 3050, 300, 3050, 'normal');
        addPlatform(0, 3200, 250, 3230, 'ice');
        addPlatform(550, 3230, 800, 3200, 'ice');
        
        // Funnel slide
        addPlatform(50, 3400, 120, 3400, 'normal'); // Left landing platform (with 30px gap to ice slide)
        addPlatform(150, 3400, 400, 3550, 'ice');
        addPlatform(650, 3400, 400, 3550, 'ice');
        addPlatform(680, 3400, 750, 3400, 'normal'); // Right landing platform (with 30px gap to ice slide)
        addPlatform(320, 3700, 480, 3700, 'normal'); // safe landing
        
        // Dangerous ice ramps
        addPlatform(50, 3850, 350, 3950, 'ice');
        addPlatform(450, 3950, 750, 3850, 'ice');
        addPlatform(100, 4150, 250, 4150, 'normal');
        addPlatform(550, 4150, 700, 4150, 'normal');
        addPlatform(300, 4350, 500, 4350, 'normal');
        
        // --- STAGE 3: CAMPOS DE BUMPERS (4500 - 7000) ---
        // Checkpoint
        addPlatform(150, 4550, 650, 4550, 'normal');
        
        // Bumpers to bounce upwards
        addBumper(400, 4750, 40);
        addPlatform(100, 4880, 250, 4880, 'normal');
        addPlatform(550, 4880, 700, 4880, 'normal');
        
        addBumper(200, 5050, 30);
        addBumper(600, 5050, 30);
        addPlatform(320, 5180, 480, 5180, 'boost'); // Widened boost platform
        
        // Bumper pinball wall
        addBumper(150, 5400, 35);
        addBumper(400, 5460, 25); // Smaller and slightly higher center bumper to allow clean paths
        addBumper(650, 5400, 35);
        addPlatform(250, 5600, 550, 5600, 'oneway');
        
        addPlatform(0, 5800, 80, 5800, 'normal'); // Left landing platform at wall
        addPlatform(80, 5800, 300, 5900, 'ice');
        addPlatform(720, 5800, 500, 5900, 'ice');
        addPlatform(720, 5800, 800, 5800, 'normal'); // Right landing platform at wall
        addBumper(400, 6050, 50); // Big center bumper
        addPlatform(100, 6200, 200, 6200, 'normal');
        addPlatform(600, 6200, 700, 6200, 'normal');
        
        // High bumpers
        addBumper(250, 6400, 30);
        addBumper(550, 6400, 30);
        addBumper(400, 6600, 35);
        addPlatform(300, 6800, 500, 6800, 'oneway');
        
        // --- STAGE 4: TREPA DE ENREDADERAS (7000 - 9500) ---
        // Checkpoint
        addPlatform(250, 7050, 550, 7050, 'oneway');
        
        // Vertical shaft with sticky green walls
        // Left sticky walls
        addPlatform(250, 7200, 250, 7450, 'sticky');
        addPlatform(200, 7600, 200, 7850, 'sticky');
        addPlatform(250, 8100, 250, 8350, 'sticky');
        
        // Right sticky walls
        addPlatform(550, 7350, 550, 7600, 'sticky');
        addPlatform(600, 7750, 600, 8000, 'sticky');
        addPlatform(550, 8250, 550, 8500, 'sticky');
        
        // Tiny intermediate normal platforms (safe spots)
        addPlatform(380, 7550, 420, 7550, 'normal');
        addPlatform(380, 7950, 420, 7950, 'normal');
        
        // Sticky ceilings
        addPlatform(100, 8600, 350, 8600, 'sticky');
        addPlatform(450, 8600, 700, 8600, 'sticky');
        addPlatform(350, 8800, 450, 8800, 'normal'); // safe spot
        
        // Long jumps
        addPlatform(100, 9000, 150, 9000, 'normal');
        addPlatform(650, 9000, 700, 9000, 'normal');
        addPlatform(300, 9200, 300, 9350, 'sticky');
        
        // Portals in Stage 4
        addPortal('P1A', 100, 8300, 'P1B', '#00f2fe');
        addPortal('P1B', 700, 8950, 'P1A', '#ff8c00');
        addPlatform(500, 9200, 500, 9350, 'sticky');
                
        
        
        // --- STAGE 5: VALLE DE PINCHOS (9500 - 11800) ---
        // Checkpoint
        addPlatform(300, 9550, 500, 9550, 'normal');
        
        // Small stepping platforms
        addPlatform(150, 9780, 230, 9780, 'normal');
        addPlatform(570, 9780, 650, 9780, 'normal');
        
        // Floating blocks with spike bottoms
        addBox(350, 9900, 100, 40, 'normal');
        addSpikes(350, 9900, 450, 9900); // spike under the box
        
        // Bounce bumpers right above spikes
        addBumper(200, 10100, 25);
        addSpikes(100, 10050, 300, 10050); // spike below bumper
        
        addBumper(600, 10100, 25);
        addSpikes(500, 10050, 700, 10050); // spike below bumper
        
        addPlatform(350, 10250, 450, 10250, 'normal'); // safe center
        
        // Ice slopes and spike walls
        addPlatform(50, 10450, 350, 10550, 'ice');
        addSpikes(350, 10550, 350, 10700); // Vertical spikes in center
        addPlatform(450, 10550, 750, 10450, 'ice');
        
        addPlatform(400, 10750, 400, 10900, 'sticky'); // sticky wall in center
        addSpikes(0, 10700, 250, 10700);
        addSpikes(550, 10700, 800, 10700);
        
        // Maze of spikes
        addPlatform(150, 11000, 300, 11000, 'normal');
        addSpikes(300, 11000, 500, 11000);
        addPlatform(500, 11000, 650, 11000, 'normal');
        
        addBox(200, 11200, 60, 60, 'normal');
        addSpikes(200, 11200, 260, 11200);
        addBox(540, 11200, 60, 60, 'normal');
        addSpikes(540, 11200, 600, 11200);
        
        addBumper(400, 11400, 30);
        addSpikes(350, 11470, 450, 11470); // spikes above bumper
        
        // Last difficult climb
        addPlatform(100, 11600, 250, 11600, 'normal');
        addPlatform(550, 11600, 700, 11600, 'boost');
        addPlatform(350, 11720, 450, 11720, 'normal');
        
        // Portals in Stage 5
        addPortal('P2A', 120, 10800, 'P2B', '#00f2fe');
        addPortal('P2B', 680, 11300, 'P2A', '#ff8c00');
        
        // --- STAGE 6: EL CENIT (11800 - 12000) ---
        // Checkpoint
        addPlatform(300, 11820, 500, 11820, 'normal');
        
        // The Final Pedestal
        // Rounded podium represented by lines
        addPlatform(330, 11950, 350, 11970, 'normal');
        addPlatform(350, 11970, 450, 11970, 'normal');
        addPlatform(450, 11970, 470, 11950, 'normal');
        addPlatform(300, 11950, 500, 11950, 'normal');
        
        // A couple of decorative background structures
        // (Just empty space, player must do a final launch to the podium)
    }

    // --- PHYSICS & COLLISION DETECTION ---
    
    // Find closest point on line segment A-B to point P
    function getClosestPointOnSegment(px, py, x1, y1, x2, y2) {
        const abx = x2 - x1;
        const aby = y2 - y1;
        const apx = px - x1;
        const apy = py - y1;
        
        const abLenSq = abx * abx + aby * aby;
        if (abLenSq === 0) return { x: x1, y: y1, t: 0 };
        
        // Project AP onto AB, clamp to segment
        let t = (apx * abx + apy * aby) / abLenSq;
        t = Math.max(0, Math.min(1, t));
        
        return {
            x: x1 + t * abx,
            y: y1 + t * aby,
            t: t
        };
    }

    function resolveCollisions(subStepDt = 1) {
        let collided = false;
        
        // 1. Boundary checking
        // Left border
        if (player.x - player.radius < 0) {
            player.x = player.radius;
            player.vx = -player.vx * 0.4;
            collided = true;
            if (settings.sound) audio.playBounce(Math.abs(player.vx) / 10);
        }
        // Right border
        if (player.x + player.radius > MAP_WIDTH) {
            player.x = MAP_WIDTH - player.radius;
            player.vx = -player.vx * 0.4;
            collided = true;
            if (settings.sound) audio.playBounce(Math.abs(player.vx) / 10);
        }
        // Bottom floor limit
        if (player.y - player.radius < 0) {
            player.y = player.radius;
            player.vy = -player.vy * 0.3;
            collided = true;
            if (Math.abs(player.vy) < 0.2) {
                player.vy = 0;
                player.vx *= 0.8;
                player.isGrounded = true;
            } else if (Math.abs(player.vy) > 3) {
                spawnShockwave(player.x, player.radius, 'rgba(255, 255, 255, 0.5)', 40);
            }
            if (settings.sound) audio.playBounce(Math.abs(player.vy) / 10);
        }
        // Top ceiling limit
        if (player.y + player.radius > MAP_HEIGHT) {
            player.y = MAP_HEIGHT - player.radius;
            player.vy = -player.vy * 0.3;
            collided = true;
        }

        // 2. Platform lines collision
        for (let i = 0; i < platforms.length; i++) {
            const p = platforms[i];
            
            // Fast bounding box check to optimize
            const minX = Math.min(p.x1, p.x2) - player.radius;
            const maxX = Math.max(p.x1, p.x2) + player.radius;
            const minY = Math.min(p.y1, p.y2) - player.radius;
            const maxY = Math.max(p.y1, p.y2) + player.radius;
            
            if (player.x < minX || player.x > maxX || player.y < minY || player.y > maxY) {
                continue;
            }

            const closest = getClosestPointOnSegment(player.x, player.y, p.x1, p.y1, p.x2, p.y2);
            
            if (p.type === 'oneway') {
                const y_old = player.y - player.vy * subStepDt;
                if (y_old < closest.y - 1) {
                    continue;
                }
            }
            
            const dx = player.x - closest.x;
            const dy = player.y - closest.y;
            const dist = Math.hypot(dx, dy);
            
            if (dist < player.radius && dist > 0) {
                collided = true;
                
                // Normal vector pointing from wall to ball
                const nx = dx / dist;
                const ny = dy / dist;
                
                // Penetration depth
                const pen = player.radius - dist;
                
                // If it is a spike platform -> DEATH!
                if (p.type === 'spike') {
                    console.log(`[Collision] Hit SPIKES platform at Y=${player.y.toFixed(1)}! Triggering death...`);
                    handleDeath();
                    return true;
                }

                // If sticky platform -> STICK!
                if (p.type === 'sticky') {
                    // Correct position
                    player.x += nx * pen;
                    player.y += ny * pen;
                    
                    player.vx = 0;
                    player.vy = 0;
                    player.isStuck = true;
                    player.isGrounded = true;
                    player.stuckNormal = { x: nx, y: ny };
                    
                    console.log(`[Collision] STUCK to wall at map: (${player.x.toFixed(1)}, ${player.y.toFixed(1)})`);
                    
                    if (settings.sound) audio.playSticky();
                    spawnBounceParticles(closest.x, closest.y, nx, ny, '#33cc66');
                    return true;
                }

                // If boost platform -> BOOST!
                if (p.type === 'boost') {
                    player.x += nx * pen;
                    player.y += ny * pen;
                    
                    const boostSpeed = 16;
                    player.vx = nx * boostSpeed;
                    player.vy = ny * boostSpeed;
                    player.isGrounded = false;
                    player.isStuck = false;
                    
                    console.log(`[Collision] BOOSTED by platform at Y=${player.y.toFixed(1)}`);
                    if (settings.sound) audio.playBoost();
                    spawnBoostParticles(closest.x, closest.y, nx, ny);
                    spawnShockwave(closest.x, closest.y, '#ffbb00', 45);
                    spawnFloatingText("¡TURBO!", closest.x, closest.y + 20, '#ffbb00');
                    return true;
                }

                // Move player out of collision
                player.x += nx * pen;
                player.y += ny * pen;
                
                // Restitution and friction coefficients
                let e = 0.4;  // normal bounciness
                let f = 0.15; // normal friction
                let particleColor = '#555566';
                
                if (p.type === 'ice') {
                    e = 0.55;  // icy bounce
                    f = 0.005; // icy slide
                    particleColor = '#33bbee';
                    if (Math.hypot(player.vx, player.vy) > 1.5) {
                        console.log(`[Collision] Slipped on ICE at Y=${player.y.toFixed(1)}`);
                    }
                }
                
                // Velocity relative to normal
                const vn = player.vx * nx + player.vy * ny;
                
                if (vn < 0) {
                    // Soft bounce absorption to prevent micro-bounce vibration jitter
                    const restitution = Math.abs(vn) < 0.6 ? 0 : e;
                    
                    // Impulse parameter
                    const j = -(1 + restitution) * vn;
                    player.vx += nx * j;
                    player.vy += ny * j;
                    
                    // Friction along tangent
                    const tx = -ny;
                    const ty = nx;
                    const vt = player.vx * tx + player.vy * ty;
                    
                    player.vx -= tx * vt * f;
                    player.vy -= ty * vt * f;
                    
                    // Sound & Particles
                    const speedRatio = Math.abs(vn) / 12;
                    if (settings.sound && speedRatio > 0.05) {
                        audio.playBounce(speedRatio);
                    }
                    if (speedRatio > 0.1) {
                        spawnBounceParticles(closest.x, closest.y, nx, ny, particleColor);
                        if (settings.shake && speedRatio > 0.4) {
                            screenShake = Math.min(12, speedRatio * 15);
                        }
                        if (speedRatio > 0.35) {
                            spawnShockwave(closest.x, closest.y, 'rgba(255, 255, 255, 0.4)', 30);
                        }
                    }
                }
                
                // Grounding threshold check:
                // If the collision normal points mostly UP (ny > 0.5) and speed is very small
                if (ny > 0.5) {
                    const speed = Math.hypot(player.vx, player.vy);
                    if (speed < MIN_SPEED_TO_MOVE) {
                        // On ice slopes, don't ground if it is too steep
                        if (p.type !== 'ice' || ny > 0.98) {
                            player.vx = 0;
                            player.vy = 0;
                            player.isGrounded = true;
                        }
                    }
                }
            }
        }
        
        // 3. Bumper circle collisions
        for (let i = 0; i < bumpers.length; i++) {
            const b = bumpers[i];
            const dx = player.x - b.x;
            const dy = player.y - b.y;
            const dist = Math.hypot(dx, dy);
            
            if (dist < player.radius + b.radius) {
                collided = true;
                
                // Collision normal
                const nx = dx / dist;
                const ny = dy / dist;
                
                // Push player out
                const pen = (player.radius + b.radius) - dist;
                player.x += nx * pen;
                player.y += ny * pen;
                
                // Bumper launches player with constant high velocity
                const launchSpeed = 13;
                player.vx = nx * launchSpeed;
                player.vy = ny * launchSpeed;
                
                player.isGrounded = false;
                player.isStuck = false;
                
                b.scale = 1.35;
                
                console.log(`[Collision] Propelled by BUMPER at (${b.x}, ${b.y}) to velocity (${player.vx.toFixed(2)}, ${player.vy.toFixed(2)})`);
                
                // Screen shake, audio, particles
                if (settings.sound) audio.playBumper();
                if (settings.shake) screenShake = 12;
                spawnBumperParticles(b.x, b.y, b.radius, nx, ny);
                spawnShockwave(b.x, b.y, '#ff007f', 60);
                spawnFloatingText("¡BOING!", b.x, b.y + 15, '#ff007f');
            }
        }
        
        return collided;
    }

    // --- GAME LOOP UPDATE ---
    
    function updatePhysics(dt = 1) {
        if (gameState !== 'playing') return;
        
        // If player is dead, don't run physics
        if (player.isDead) return;

        if (debugMode) {
            // Fly controls (WASD)
            let dx = 0;
            let dy = 0;
            if (debugKeys.w) dy += 1; // Map Y goes up
            if (debugKeys.s) dy -= 1;
            if (debugKeys.a) dx -= 1;
            if (debugKeys.d) dx += 1;
            
            if (dx !== 0 || dy !== 0) {
                const len = Math.hypot(dx, dy);
                const flySpeed = 12;
                player.vx = (dx / len) * flySpeed;
                player.vy = (dy / len) * flySpeed;
                player.isGrounded = false;
                player.isStuck = false;
                
                player.x += player.vx * dt;
                player.y += player.vy * dt;
                
                if (!shiftPressed) {
                    player.isTouchingPlatform = resolveCollisions();
                } else {
                    player.isTouchingPlatform = false;
                }
                return;
            } else {
                // Slow down when no keys are pressed
                player.vx *= Math.pow(0.82, dt);
                player.vy *= Math.pow(0.82, dt);
                if (Math.hypot(player.vx, player.vy) < 0.1) {
                    player.vx = 0;
                    player.vy = 0;
                }
                player.x += player.vx * dt;
                player.y += player.vy * dt;
                if (!shiftPressed) {
                    player.isTouchingPlatform = resolveCollisions();
                } else {
                    player.isTouchingPlatform = false;
                }
                return;
            }
        }

        // Sub-stepping for collision robustness (avoids clipping at high speed)
        const speed = Math.hypot(player.vx, player.vy);
        const totalDistance = speed * dt;
        const subSteps = Math.max(1, Math.ceil(totalDistance / 8));
        const subStepDt = dt / subSteps;
        
        const wasStuck = player.isStuck;
        const wasGrounded = player.isGrounded;
        
        player.isGrounded = false;
        if (!player.isAimingLaunch) {
            // player is only stuck if not launching
            player.isStuck = wasStuck;
        }

        let collidedThisFrame = false;

        for (let step = 0; step < subSteps; step++) {
            // Apply gravity if not resting
            if (!player.isGrounded && !player.isStuck) {
                player.vy += GRAVITY * subStepDt;
            }
            
            // Apply wind in Stage 6 (El Cenit)
            if (player.y >= 11800 && player.y < 11950 && !player.isGrounded && !player.isStuck) {
                player.vy += 0.08 * subStepDt;
                player.vx += Math.sin(player.y * 0.02) * 0.03 * subStepDt;
            }
            
            // Apply air resistance
            if (!player.isGrounded && !player.isStuck) {
                player.vx *= Math.pow(AIR_RESISTANCE, subStepDt);
                player.vy *= Math.pow(AIR_RESISTANCE, subStepDt);
            }
            
            // Update position
            if (!player.isGrounded && !player.isStuck) {
                player.x += player.vx * subStepDt;
                player.y += player.vy * subStepDt;
            }
            
            // Check portal collisions
            for (let i = 0; i < portals.length; i++) {
                const port = portals[i];
                if (port.cooldown > 0) continue;
                
                const dist = Math.hypot(player.x - port.x, player.y - port.y);
                if (dist < player.radius + port.radius) {
                    const target = portals.find(p => p.id === port.targetId);
                    if (target) {
                        console.log(`[Teleport] Warping through portal ${port.id} -> ${target.id}`);
                        player.x = target.x;
                        player.y = target.y;
                        
                        port.cooldown = 1.5;
                        target.cooldown = 1.5;
                        
                        spawnPortalParticles(port.x, port.y, port.color);
                        spawnPortalParticles(target.x, target.y, target.color);
                        spawnShockwave(port.x, port.y, port.color, 55);
                        spawnShockwave(target.x, target.y, target.color, 55);
                        
                        if (settings.sound) audio.playPortal();
                        if (settings.shake) screenShake = 15;
                        spawnFloatingText("¡PORTAL!", port.x, port.y + 20, port.color);
                        spawnFloatingText("¡WARP!", target.x, target.y + 20, target.color);
                        
                        camera.y = target.y + 100;
                        saveGameState();
                        break;
                    }
                }
            }
            
            // Resolve collisions
            if (resolveCollisions(subStepDt)) {
                collidedThisFrame = true;
            }
        }
        player.isTouchingPlatform = collidedThisFrame;
        
        // Update portal cooldowns
        portals.forEach(port => {
            if (port.cooldown > 0) {
                port.cooldown -= dt / 60;
            }
        });
        
        // Update bumper spring scale decay
        bumpers.forEach(b => {
            if (b.scale > 1.0) {
                b.scale += (1.0 - b.scale) * 0.12 * dt;
                if (b.scale < 1.01) b.scale = 1.0;
            }
        });

        // Spawn trail sparks at high speeds
        const playerSpeed = Math.hypot(player.vx, player.vy);
        if (playerSpeed > 7 && Math.random() < 0.25 * dt) {
            particles.push({
                x: player.x - (player.vx / playerSpeed) * player.radius,
                y: player.y - (player.vy / playerSpeed) * player.radius,
                vx: (Math.random() * 2 - 1) * 0.4 - player.vx * 0.08,
                vy: (Math.random() * 2 - 1) * 0.4 - player.vy * 0.08,
                size: 1.5 + Math.random() * 2,
                color: 'rgba(255, 255, 255, 0.65)',
                life: 0.8,
                decay: 0.05 + Math.random() * 0.04
            });
        }

        // Check stage progression
        const activeStage = getCurrentStage(player.y);
        if (activeStage.id > lastStageId) {
            lastStageId = activeStage.id;
            spawnFloatingText(`¡${activeStage.name.toUpperCase()}!`, player.x, player.y + 40, '#39ff14');
            spawnShockwave(player.x, player.y, '#39ff14', 80);
            if (settings.shake) screenShake = 10;
        }
        
        // Update player trail for visual aesthetics
        if (Math.hypot(player.vx, player.vy) > 0.5) {
            player.trail.push({ x: player.x, y: player.y });
            if (player.trail.length > 15) {
                player.trail.shift();
            }
        } else {
            if (player.trail.length > 0) {
                player.trail.shift();
            }
        }
        
        // Record max height reached
        if (player.y > player.maxHeight) {
            player.maxHeight = player.y;
            hudMaxHeight.textContent = `Máx: ${Math.floor(player.maxHeight / 10)}m`;
            
            // Save state when reaching new heights
            if (player.maxHeight - player.lastGroundedY > 500) {
                saveGameState();
            }
        }
        
        // Track height falls for rage quotes
        if (player.isGrounded || player.isStuck) {
            const verticalFall = player.lastGroundedY - player.y;
            // If we fell significantly (more than 450px) -> show rage quote!
            if (verticalFall > 450) {
                triggerRageQuote();
            }
            player.lastGroundedY = player.y;
        }
        
        // Check for Win condition (Y > 11950 and X near center)
        if (player.y >= 11950 && Math.abs(player.x - 400) < 60 && (player.isGrounded || Math.hypot(player.vx, player.vy) < 0.2)) {
            handleWin();
        }
    }

    function updateParticles(dt = 1) {
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.life -= p.decay * dt;
            
            if (p.type === 'ring') {
                p.size += (p.targetSize - p.size) * 0.15 * dt;
                p.lineWidth = Math.max(0.5, p.lineWidth * Math.pow(0.9, dt));
            } else {
                p.size = Math.max(0.1, p.size * Math.pow(0.96, dt));
            }
            
            if (p.life <= 0) {
                particles.splice(i, 1);
            }
        }
        
        // Update floating texts
        for (let i = floatingTexts.length - 1; i >= 0; i--) {
            const ft = floatingTexts[i];
            ft.y += ft.vy * dt;
            ft.life -= 0.025 * dt;
            if (ft.life <= 0) {
                floatingTexts.splice(i, 1);
            }
        }
        
        // Spawn wind particles in Stage 6: El Cenit
        if (gameState === 'playing' && player.y >= 11750 && player.y < 12000 && Math.random() < 0.15 * dt) {
            particles.push({
                x: Math.random() * MAP_WIDTH,
                y: player.y - 400 + Math.random() * 800,
                vx: (Math.random() * 2 - 1) * 0.4,
                vy: 1.5 + Math.random() * 2,
                size: 1 + Math.random() * 2,
                color: 'rgba(200, 240, 255, 0.25)',
                life: 1.0,
                decay: 0.01 + Math.random() * 0.015
            });
        }
    }

    // --- LAUNCH MECHANICS ---
    
    function getMouseMapPos(e) {
        const rect = canvas.getBoundingClientRect();
        const clientX = e.clientX - rect.left;
        const clientY = e.clientY - rect.top;
        
        // Convert screen pixel coordinates back to map coordinates:
        // cx = mx - camera.x + canvas.width/2
        // cy = canvas.height/2 - (my - camera.y)
        const mx = clientX - canvas.width / 2 + camera.x;
        const my = camera.y - (clientY - canvas.height / 2);
        
        return { x: mx, y: my };
    }

    function handleMouseDown(e) {
        if (gameState !== 'playing' || player.isDead) return;
        
        isMouseOver = true; // Ensure mouse state is active
        mouseMap = getMouseMapPos(e);
        
        console.log(`[Aim-Click] Click at map: (${mouseMap.x.toFixed(1)}, ${mouseMap.y.toFixed(1)}). Ball: (${player.x.toFixed(1)}, ${player.y.toFixed(1)}). Grounded: ${player.isGrounded}, Stuck: ${player.isStuck}, touchingPlatform: ${player.isTouchingPlatform}`);
        
        if (!canPlayerLaunch()) {
            console.log(`[Aim-Click] Click ignored: Ball is in mid-air (not grounded, stuck, or resting on a platform).`);
            return;
        }
        
        const dx = mouseMap.x - player.x;
        const dy = mouseMap.y - player.y;
        const dist = Math.hypot(dx, dy);
        
        if (dist < 15) {
            console.log(`[Aim-Click] Click ignored: distance ${dist.toFixed(1)} is less than 15px`);
            return;
        }
        
        // Launch ball towards mouse!
        const powerRatio = Math.min(1, dist / 220); // 220px is max aim distance
        const launchForce = powerRatio * 18;
        
        player.vx = (dx / dist) * launchForce;
        player.vy = (dy / dist) * launchForce;
        
        player.isGrounded = false;
        player.isStuck = false;
        
        console.log(`[Launch] Launching ball! Velocity: vx=${player.vx.toFixed(2)}, vy=${player.vy.toFixed(2)} (power ratio: ${powerRatio.toFixed(2)})`);
        
        // Increment shot count
        shotsCount++;
        hudShots.textContent = shotsCount;
        
        // Audio & visual effects
        if (settings.sound) audio.playLaunch(powerRatio);
        spawnLaunchParticles(player.x, player.y, player.vx, player.vy);
        spawnShockwave(player.x, player.y, 'rgba(0, 242, 254, 0.75)', 45);
        
        saveGameState();
    }

    function handleMouseMove(e) {
        isMouseOver = true; // Active on mouse movement
        mouseMap = getMouseMapPos(e);
    }

    function handleMouseUp() {
        // No action needed for click-to-shoot on PC release
    }

    // --- SOUND & VISUAL EFFECTS (PARTICLES, SHAKE) ---
    
    function spawnLaunchParticles(px, py, vx, vy) {
        // Puff of dust flying in opposite direction
        const count = 15;
        const speed = Math.hypot(vx, vy);
        const angle = Math.atan2(vy, vx) + Math.PI; // Opposite direction
        
        for (let i = 0; i < count; i++) {
            const spreadAngle = angle + (Math.random() * 0.8 - 0.4);
            const pSpeed = (0.2 + Math.random() * 0.8) * speed * 0.3;
            
            particles.push({
                x: px,
                y: py,
                vx: Math.cos(spreadAngle) * pSpeed,
                vy: Math.sin(spreadAngle) * pSpeed,
                size: 3 + Math.random() * 5,
                color: 'rgba(255, 255, 255, 0.4)',
                life: 1.0,
                decay: 0.03 + Math.random() * 0.04
            });
        }
    }

    function spawnBounceParticles(x, y, nx, ny, color) {
        const count = 6;
        for (let i = 0; i < count; i++) {
            const spreadAngle = Math.atan2(ny, nx) + (Math.random() * 1.2 - 0.6);
            const speed = 1 + Math.random() * 4;
            
            particles.push({
                x: x,
                y: y,
                vx: Math.cos(spreadAngle) * speed,
                vy: Math.sin(spreadAngle) * speed,
                size: 2 + Math.random() * 3,
                color: color,
                life: 1.0,
                decay: 0.04 + Math.random() * 0.05
            });
        }
    }
    
    function spawnBumperParticles(bx, by, radius, nx, ny) {
        // Expand ring particle
        const count = 24;
        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2;
            const pSpeed = 4;
            
            particles.push({
                x: bx + Math.cos(angle) * radius,
                y: by + Math.sin(angle) * radius,
                vx: Math.cos(angle) * pSpeed,
                vy: Math.sin(angle) * pSpeed,
                size: 2 + Math.random() * 3,
                color: 'rgba(255, 0, 127, 0.8)',
                life: 1.0,
                decay: 0.05
            });
        }
    }

    function spawnShockwave(x, y, color = 'rgba(255, 255, 255, 0.8)', maxSize = 40) {
        particles.push({
            type: 'ring',
            x: x,
            y: y,
            vx: 0,
            vy: 0,
            size: 2,
            targetSize: maxSize,
            color: color,
            life: 1.0,
            decay: 0.05,
            lineWidth: 3
        });
    }

    function spawnFloatingText(text, x, y, color = '#ffffff') {
        floatingTexts.push({
            text, x, y, vy: 1.2, life: 1.0, color
        });
    }

    function drawFloatingTexts() {
        ctx.save();
        ctx.font = "bold 14px 'Outfit', sans-serif";
        ctx.textAlign = "center";
        
        floatingTexts.forEach(ft => {
            const cx = ft.x - camera.x + canvas.width / 2;
            const cy = canvas.height / 2 - (ft.y - camera.y);
            
            ctx.fillStyle = ft.color;
            ctx.globalAlpha = ft.life;
            ctx.shadowColor = ft.color;
            ctx.shadowBlur = 8;
            ctx.fillText(ft.text, cx, cy);
        });
        
        ctx.restore();
    }

    function initStars() {
        stars = [];
        const count = 150;
        for (let i = 0; i < count; i++) {
            stars.push({
                x: Math.random() * MAP_WIDTH,
                y: Math.random() * MAP_HEIGHT,
                size: 0.5 + Math.random() * 2.0,
                twinkleSpeed: 0.01 + Math.random() * 0.03,
                phase: Math.random() * Math.PI * 2,
                color: Math.random() > 0.3 ? '#ffffff' : (Math.random() > 0.5 ? '#00f2fe' : '#ff007f')
            });
        }
    }

    function drawStars() {
        stars.forEach(s => {
            const screenX = (s.x - camera.x * 0.15 + canvas.width) % canvas.width;
            const screenY = (canvas.height / 2 - (s.y - camera.y * 0.15)) % canvas.height;
            const finalY = (screenY + canvas.height) % canvas.height;
            
            const alpha = 0.2 + Math.abs(Math.sin(performance.now() * s.twinkleSpeed + s.phase)) * 0.8;
            
            ctx.fillStyle = s.color;
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.arc(screenX, finalY, s.size, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.globalAlpha = 1.0;
    }

    function drawBackgroundPlanets() {
        backgroundPlanets.forEach(p => {
            const parallaxFactor = 0.15;
            const cx = p.x - camera.x * parallaxFactor + canvas.width / 2;
            const cy = canvas.height / 2 - (p.y - camera.y * parallaxFactor);
            
            if (cy < -200 || cy > canvas.height + 200) return;
            
            const grad = ctx.createRadialGradient(cx - p.radius * 0.3, cy - p.radius * 0.3, 0, cx, cy, p.radius);
            grad.addColorStop(0, p.color1);
            grad.addColorStop(1, p.color2);
            
            ctx.beginPath();
            ctx.arc(cx, cy, p.radius, 0, Math.PI * 2);
            ctx.fillStyle = grad;
            ctx.shadowColor = p.color1;
            ctx.shadowBlur = 20;
            ctx.fill();
            ctx.shadowBlur = 0;
            
            if (p.hasRing) {
                ctx.save();
                ctx.translate(cx, cy);
                ctx.rotate(-Math.PI / 6);
                ctx.beginPath();
                ctx.ellipse(0, 0, p.radius * 1.8, p.radius * 0.35, 0, 0, Math.PI * 2);
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
                ctx.lineWidth = 6;
                ctx.stroke();
                ctx.restore();
            }
        });
    }

    function drawNebulas() {
        nebulas.forEach(n => {
            const parallaxFactor = 0.1;
            const cx = n.x - camera.x * parallaxFactor + canvas.width / 2;
            const cy = canvas.height / 2 - (n.y - camera.y * parallaxFactor);
            
            if (cy < -n.radius || cy > canvas.height + n.radius) return;
            
            const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, n.radius);
            grad.addColorStop(0, n.color);
            grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            ctx.beginPath();
            ctx.arc(cx, cy, n.radius, 0, Math.PI * 2);
            ctx.fillStyle = grad;
            ctx.fill();
            ctx.restore();
        });
    }

    function spawnBoostParticles(x, y, nx, ny) {
        const count = 12;
        for (let i = 0; i < count; i++) {
            const spreadAngle = Math.atan2(ny, nx) + (Math.random() * 0.8 - 0.4);
            const speed = 4 + Math.random() * 6;
            
            particles.push({
                x: x,
                y: y,
                vx: Math.cos(spreadAngle) * speed,
                vy: Math.sin(spreadAngle) * speed,
                size: 2.5 + Math.random() * 3,
                color: '#ffdf00',
                life: 1.0,
                decay: 0.03 + Math.random() * 0.03
            });
        }
    }

    function spawnPortalParticles(px, py, color) {
        const count = 16;
        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2;
            const speed = 1.5 + Math.random() * 2.5;
            
            particles.push({
                x: px,
                y: py,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                size: 2 + Math.random() * 2.5,
                color: color,
                life: 1.0,
                decay: 0.03 + Math.random() * 0.02
            });
        }
    }

    function spawnDeathParticles(px, py) {
        const count = 40;
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 2 + Math.random() * 8;
            
            particles.push({
                x: px,
                y: py,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                size: 4 + Math.random() * 5,
                color: '#ff3333',
                life: 1.0,
                decay: 0.02 + Math.random() * 0.03
            });
        }
    }

    function triggerRageQuote() {
        if (quoteTimeout) clearTimeout(quoteTimeout);
        
        const randomQuote = rageQuotes[Math.floor(Math.random() * rageQuotes.length)];
        rageQuote.textContent = randomQuote;
        rageOverlay.classList.remove('hidden');
        rageQuote.classList.add('show');
        
        quoteTimeout = setTimeout(() => {
            rageQuote.classList.remove('show');
            setTimeout(() => {
                rageOverlay.classList.add('hidden');
            }, 500);
        }, 3000);
    }

    // --- GAME STATE ACTIONS: DEATH & WIN ---
    
    function handleDeath() {
        player.isDead = true;
        player.vx = 0;
        player.vy = 0;
        player.trail = [];
        
        if (settings.sound) audio.playDeath();
        if (settings.shake) screenShake = 20;
        
        spawnDeathParticles(player.x, player.y);
        
        // Find stage checkpoint
        const currentStage = getCurrentStage(player.y);
        const respawnX = currentStage.checkpointX;
        const respawnY = currentStage.checkpointY;
        
        console.log(`[Death] Hit SPIKES at Y=${player.y.toFixed(1)}. Respawn coordinates: (${respawnX}, ${respawnY}) in Stage: "${currentStage.name}"`);
        
        setTimeout(() => {
            player.x = respawnX;
            player.y = respawnY;
            player.vx = 0;
            player.vy = 0;
            player.isGrounded = true;
            player.isStuck = false;
            player.isDead = false;
            player.lastGroundedY = respawnY;
            
            // Pan camera to respawn height immediately
            camera.y = respawnY + 100;
            saveGameState();
        }, 800);
    }

    function handleWin() {
        gameState = 'win';
        if (settings.sound) audio.playWin();
        audio.stopAmbientMusic();
        
        // Stop timers
        clearInterval(timerInterval);
        clearInterval(saveInterval);
        
        // Check personal best
        let isNewPB = false;
        if (personalBestTime === null || elapsedTime < personalBestTime) {
            personalBestTime = elapsedTime;
            personalBestShots = shotsCount;
            localStorage.setItem('zenith_pb_time', personalBestTime);
            localStorage.setItem('zenith_pb_shots', personalBestShots);
            isNewPB = true;
        }
        
        console.log(`[Win] Completed in ${elapsedTime}s with ${shotsCount} shots! New PB: ${isNewPB}`);
        
        // Clear current active game save
        localStorage.removeItem('zenith_current_save');
        
        // Display stats
        winTime.textContent = formatTime(elapsedTime);
        winShots.textContent = shotsCount;
        
        if (isNewPB) {
            winRecordMsg.classList.remove('hidden');
        } else {
            winRecordMsg.classList.add('hidden');
        }
        
        // Show Win panel
        winScreen.classList.remove('hidden');
        hud.classList.add('hidden');
        progressContainer.classList.add('hidden');
    }

    // --- RENDER FUNCTIONS ---
    
    function drawGrid(stage) {
        // Parallax background grid
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
        ctx.lineWidth = 1;
        
        const gridSize = 80;
        const parallaxFactor = 0.35; // Grid moves slower than camera
        
        const startX = Math.floor((camera.x - canvas.width / 2) * parallaxFactor / gridSize) * gridSize;
        const endX = startX + canvas.width + gridSize;
        
        const startY = Math.floor((camera.y - canvas.height / 2) * parallaxFactor / gridSize) * gridSize;
        const endY = startY + canvas.height + gridSize;
        
        ctx.beginPath();
        for (let x = startX; x < endX; x += gridSize) {
            const cx = x / parallaxFactor - camera.x + canvas.width / 2;
            ctx.moveTo(cx, 0);
            ctx.lineTo(cx, canvas.height);
        }
        for (let y = startY; y < endY; y += gridSize) {
            const cy = canvas.height / 2 - (y / parallaxFactor - camera.y);
            ctx.moveTo(0, cy);
            ctx.lineTo(canvas.width, cy);
        }
        ctx.stroke();
    }

    function drawSpikesGeometry(p, cx1, cy1, cx2, cy2) {
        const dx = cx2 - cx1;
        const dy = cy2 - cy1;
        const len = Math.hypot(dx, dy);
        const toothSize = 14;
        const toothCount = Math.floor(len / toothSize);
        
        // Normal vector to line segment (pointing outward)
        // Normal of (dx, dy) is (-dy, dx)
        const nx = -dy / len;
        const ny = dx / len;
        
        ctx.fillStyle = '#ff3333';
        ctx.strokeStyle = '#ff3333';
        ctx.shadowColor = '#ff3333';
        ctx.shadowBlur = 10;
        
        ctx.beginPath();
        ctx.moveTo(cx1, cy1);
        
        for (let i = 0; i <= toothCount; i++) {
            const ratio = i / toothCount;
            const bx = cx1 + dx * ratio;
            const by = cy1 + dy * ratio;
            
            if (i > 0) {
                // Peak of the triangle
                const prevRatio = (i - 0.5) / toothCount;
                const px = cx1 + dx * prevRatio + nx * toothSize;
                const py = cy1 + dy * prevRatio + ny * toothSize;
                ctx.lineTo(px, py);
            }
            
            ctx.lineTo(bx, by);
        }
        ctx.fill();
        ctx.shadowBlur = 0; // reset
    }

    function drawPlatforms() {
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        
        platforms.forEach(p => {
            // Convert to canvas coordinates
            const cx1 = p.x1 - camera.x + canvas.width / 2;
            const cy1 = canvas.height / 2 - (p.y1 - camera.y);
            const cx2 = p.x2 - camera.x + canvas.width / 2;
            const cy2 = canvas.height / 2 - (p.y2 - camera.y);
            
            // Check if line is on screen
            const padding = 50;
            if (Math.min(cx1, cx2) > canvas.width + padding || Math.max(cx1, cx2) < -padding ||
                Math.min(cy1, cy2) > canvas.height + padding || Math.max(cy1, cy2) < -padding) {
                return;
            }
            
            // Choose color by platform type
            if (p.type === 'spike') {
                drawSpikesGeometry(p, cx1, cy1, cx2, cy2);
            } else {
                ctx.beginPath();
                ctx.moveTo(cx1, cy1);
                ctx.lineTo(cx2, cy2);
                
                if (p.type === 'ice') {
                    ctx.strokeStyle = '#00f2fe';
                    ctx.shadowColor = '#00f2fe';
                    ctx.shadowBlur = 8;
                } else if (p.type === 'sticky') {
                    ctx.strokeStyle = '#39ff14';
                    ctx.shadowColor = '#39ff14';
                    ctx.shadowBlur = 8;
                } else if (p.type === 'boost') {
                    ctx.strokeStyle = '#ffbb00';
                    ctx.shadowColor = '#ffbb00';
                    ctx.shadowBlur = 12;
                } else if (p.type === 'oneway') {
                    ctx.strokeStyle = '#d000ff';
                    ctx.shadowColor = '#d000ff';
                    ctx.shadowBlur = 8;
                } else {
                    ctx.strokeStyle = '#a49fbf';
                    ctx.shadowColor = 'transparent';
                    ctx.shadowBlur = 0;
                }
                
                if (p.type === 'boost') {
                    ctx.stroke();
                    
                    // Draw small chevrons along the line
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
                    ctx.lineWidth = 2;
                    const dx = cx2 - cx1;
                    const dy = cy2 - cy1;
                    const len = Math.hypot(dx, dy);
                    if (len > 0) {
                        const step = 20;
                        let nx = -dy / len;
                        let ny = dx / len;
                        if (ny > 0) {
                            nx = -nx;
                            ny = -ny;
                        }
                        
                        for (let d = 10; d < len; d += step) {
                            const rx = cx1 + (dx / len) * d;
                            const ry = cy1 + (dy / len) * d;
                            ctx.beginPath();
                            ctx.moveTo(rx - (dx/len)*5 + nx*2, ry - (dy/len)*5 + ny*2);
                            ctx.lineTo(rx + nx*8, ry + ny*8);
                            ctx.lineTo(rx + (dx/len)*5 + nx*2, ry + (dy/len)*5 + ny*2);
                            ctx.stroke();
                        }
                    }
                } else {
                    ctx.stroke();
                }
                ctx.shadowBlur = 0; // reset
            }
        });
    }

    function drawBumpers() {
        bumpers.forEach(b => {
            const cx = b.x - camera.x + canvas.width / 2;
            const cy = canvas.height / 2 - (b.y - camera.y);
            
            // Screen boundary check
            if (cx > canvas.width + b.radius || cx < -b.radius ||
                cy > canvas.height + b.radius || cy < -b.radius) {
                return;
            }
            
            // Draw outer neon ring
            const currentRadius = b.radius * (b.scale || 1.0);
            ctx.beginPath();
            ctx.arc(cx, cy, currentRadius, 0, Math.PI * 2);
            ctx.strokeStyle = '#ff007f';
            ctx.lineWidth = 4;
            ctx.shadowColor = '#ff007f';
            ctx.shadowBlur = 12;
            ctx.stroke();
            
            // Draw inner glowing core
            ctx.beginPath();
            ctx.arc(cx, cy, b.radius * 0.4, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 0, 127, 0.3)';
            ctx.fill();
            
            ctx.shadowBlur = 0; // reset
        });
    }

    function drawPortals() {
        portals.forEach(p => {
            const cx = p.x - camera.x + canvas.width / 2;
            const cy = canvas.height / 2 - (p.y - camera.y);
            
            if (cx > canvas.width + p.radius || cx < -p.radius ||
                cy > canvas.height + p.radius || cy < -p.radius) {
                return;
            }
            
            // Draw portal ring
            ctx.beginPath();
            ctx.arc(cx, cy, p.radius, 0, Math.PI * 2);
            ctx.strokeStyle = p.color;
            ctx.lineWidth = 4;
            ctx.shadowColor = p.color;
            ctx.shadowBlur = 15;
            ctx.stroke();
            
            // Draw spiral swirling lines or dashed inner ring
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate((performance.now() * 0.002) * (p.id.charCodeAt(0) % 2 === 0 ? 1 : -1));
            ctx.beginPath();
            ctx.arc(0, 0, p.radius * 0.6, 0, Math.PI * 2);
            ctx.strokeStyle = p.color;
            ctx.lineWidth = 2.5;
            ctx.setLineDash([6, 8]);
            ctx.stroke();
            ctx.restore();
            ctx.setLineDash([]);
            
            // Outer faint halo
            ctx.beginPath();
            ctx.arc(cx, cy, p.radius * 1.25, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
            ctx.lineWidth = 1;
            ctx.stroke();
            
            ctx.shadowBlur = 0; // reset
        });
    }

    function drawPlayer() {
        if (player.isDead) return;
        
        const cx = player.x - camera.x + canvas.width / 2;
        const cy = canvas.height / 2 - (player.y - camera.y);
        
        // 1. Draw glowing trail
        if (player.trail.length > 1) {
            ctx.beginPath();
            ctx.moveTo(
                player.trail[0].x - camera.x + canvas.width / 2,
                canvas.height / 2 - (player.trail[0].y - camera.y)
            );
            
            for (let i = 1; i < player.trail.length; i++) {
                const tx = player.trail[i].x - camera.x + canvas.width / 2;
                const ty = canvas.height / 2 - (player.trail[i].y - camera.y);
                ctx.lineTo(tx, ty);
            }
            
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
            ctx.lineWidth = player.radius * 1.5;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.stroke();
        }

        // 2. Draw Ball with squish & stretch based on velocity
        ctx.save();
        ctx.translate(cx, cy);
        
        const speed = Math.hypot(player.vx, player.vy);
        if (speed > 1 && !player.isGrounded) {
            const angle = Math.atan2(player.vy, player.vx);
            ctx.rotate(-angle); // Rotate to speed direction (reverse Y direction of screen)
            
            // Stretch along direction, squash perpendicular
            const stretch = 1 + Math.min(0.5, speed * 0.025);
            const squash = 1 / stretch;
            ctx.scale(stretch, squash);
        }
        
        // White glowing ball
        ctx.beginPath();
        ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 12;
        ctx.fill();
        
        ctx.restore();
        ctx.shadowBlur = 0; // reset
    }

    function drawParticles() {
        particles.forEach(p => {
            const cx = p.x - camera.x + canvas.width / 2;
            const cy = canvas.height / 2 - (p.y - camera.y);
            
            ctx.globalAlpha = p.life;
            if (p.type === 'ring') {
                ctx.beginPath();
                ctx.arc(cx, cy, p.size, 0, Math.PI * 2);
                ctx.strokeStyle = p.color;
                ctx.lineWidth = p.lineWidth || 2;
                ctx.stroke();
            } else {
                ctx.beginPath();
                ctx.arc(cx, cy, p.size, 0, Math.PI * 2);
                ctx.fillStyle = p.color;
                ctx.fill();
            }
        });
        ctx.globalAlpha = 1.0; // reset
    }

    // Realtime trajectory simulation with up to 2 bounces
    // Realtime trajectory simulation with up to 2 bounces
    function drawTrajectory() {
        if (player.isDead || gameState !== 'playing') return;
        if (!canPlayerLaunch()) return;
        if (!isMouseOver && !isTouchAiming) return;
        
        // Calculate aiming force from ball to mouse map coordinates
        const dx = mouseMap.x - player.x;
        const dy = mouseMap.y - player.y;
        const dist = Math.hypot(dx, dy);
        
        if (dist < 15) return;
        
        const powerRatio = Math.min(1, dist / 220); // 220px is max aim distance
        const launchForce = powerRatio * 18;
        
        // Direction vector of launch (towards mouse)
        const dirX = dx / dist;
        const dirY = dy / dist;
        
        // Starting simulation parameters
        let tx = player.x;
        let ty = player.y;
        let tvx = dirX * launchForce;
        let tvy = dirY * launchForce; // Map Y goes up, no minus needed
        
        const steps = 180;
        const simDt = 0.5; // step density
        
        // Create a copy of portals with simulated cooldowns to prevent infinite teleport loop in prediction
        let simPortals = portals.map(p => ({ ...p, simCooldown: 0 }));
        
        ctx.beginPath();
        
        let bounces = 0;
        const maxBouncesAllowed = 4;
        
        // Glowing trajectory line style
        ctx.strokeStyle = `rgba(0, 242, 254, ${0.3 + powerRatio * 0.5})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([4, 8]);
        
        // Starting dot
        const startCx = tx - camera.x + canvas.width / 2;
        const startCy = canvas.height / 2 - (ty - camera.y);
        ctx.moveTo(startCx, startCy);
        
        for (let i = 0; i < steps; i++) {
            tvy += GRAVITY * simDt;
            tvx *= Math.pow(AIR_RESISTANCE, simDt);
            tvy *= Math.pow(AIR_RESISTANCE, simDt);
            
            // Apply wind in Stage 6 (simulation)
            if (ty >= 11800 && ty < 11950) {
                tvy += 0.08 * simDt;
                tvx += Math.sin(ty * 0.02) * 0.03 * simDt;
            }

            tx += tvx * simDt;
            ty += tvy * simDt;
            
            // Check boundary hit
            if (tx - player.radius < 0) {
                tx = player.radius; tvx = -tvx * 0.4; bounces++;
            } else if (tx + player.radius > MAP_WIDTH) {
                tx = MAP_WIDTH - player.radius; tvx = -tvx * 0.4; bounces++;
            }
            if (ty - player.radius < 0) {
                ty = player.radius; tvy = -tvy * 0.3; bounces++;
            }
            
            // Check portal hit in simulation
            let portalTeleported = false;
            for (let j = 0; j < simPortals.length; j++) {
                const port = simPortals[j];
                if (port.simCooldown > 0) continue;
                
                const pDist = Math.hypot(tx - port.x, ty - port.y);
                if (pDist < player.radius + port.radius) {
                    const target = simPortals.find(p => p.id === port.targetId);
                    if (target) {
                        tx = target.x;
                        ty = target.y;
                        
                        ctx.stroke();
                        ctx.beginPath();
                        ctx.moveTo(tx - camera.x + canvas.width / 2, canvas.height / 2 - (ty - camera.y));
                        
                        // Set simulated cooldown for both portals to prevent instant return
                        port.simCooldown = 15;
                        target.simCooldown = 15;
                        
                        portalTeleported = true;
                        break;
                    }
                }
            }
            
            // Tick down simulated cooldowns
            simPortals.forEach(p => {
                if (p.simCooldown > 0) {
                    p.simCooldown -= simDt;
                }
            });
            
            if (portalTeleported) continue;
            
            // Check platform hit
            for (let j = 0; j < platforms.length; j++) {
                const p = platforms[j];
                // Skip spikes for bounce path, just stop line
                if (p.type === 'spike') {
                    const closest = getClosestPointOnSegment(tx, ty, p.x1, p.y1, p.x2, p.y2);
                    const cDist = Math.hypot(tx - closest.x, ty - closest.y);
                    if (cDist < player.radius) {
                        i = steps; // break trajectory
                        break;
                    }
                    continue;
                }
                
                const closest = getClosestPointOnSegment(tx, ty, p.x1, p.y1, p.x2, p.y2);
                
                if (p.type === 'oneway') {
                    const ty_old = ty - tvy * simDt;
                    if (ty_old < closest.y - 1) {
                        continue;
                    }
                }
                
                const cDist = Math.hypot(tx - closest.x, ty - closest.y);
                
                if (cDist < player.radius) {
                    const nx = (tx - closest.x) / cDist;
                    const ny = (ty - closest.y) / cDist;
                    
                    if (p.type === 'sticky') {
                        // Truncate here
                        tx = closest.x + nx * player.radius;
                        ty = closest.y + ny * player.radius;
                        i = steps; // break
                        break;
                    }
                    
                    if (p.type === 'boost') {
                        tx = closest.x + nx * player.radius;
                        ty = closest.y + ny * player.radius;
                        const boostSpeed = 16;
                        tvx = nx * boostSpeed;
                        tvy = ny * boostSpeed;
                        bounces++;
                        break;
                    }
                    
                    tx = closest.x + nx * player.radius;
                    ty = closest.y + ny * player.radius;
                    
                    let e = p.type === 'ice' ? 0.55 : 0.4;
                    const vn = tvx * nx + tvy * ny;
                    if (vn < 0) {
                        const impulse = -(1 + e) * vn;
                        tvx += nx * impulse;
                        tvy += ny * impulse;
                        bounces++;
                    }
                    break;
                }
            }
            
            // Check bumper hits
            for (let j = 0; j < bumpers.length; j++) {
                const b = bumpers[j];
                const bDist = Math.hypot(tx - b.x, ty - b.y);
                if (bDist < player.radius + b.radius) {
                    const nx = (tx - b.x) / bDist;
                    const ny = (ty - b.y) / bDist;
                    tx = b.x + nx * (player.radius + b.radius);
                    ty = b.y + ny * (player.radius + b.radius);
                    
                    tvx = nx * 13;
                    tvy = ny * 13;
                    bounces++;
                    break;
                }
            }
            
            if (bounces > maxBouncesAllowed) break;
            
            const cx = tx - camera.x + canvas.width / 2;
            const cy = canvas.height / 2 - (ty - camera.y);
            ctx.lineTo(cx, cy);
        }
        
        ctx.stroke();
        ctx.setLineDash([]); // reset
        
        // Draw aiming arrow (pull indicator)
        const arrowLen = Math.min(80, dist * 0.4);
        const endCx = startCx + dirX * arrowLen;
        const endCy = startCy - dirY * arrowLen; // Map Y goes up, screen Y goes down, so subtract
        
        // Arrow Line
        ctx.beginPath();
        ctx.moveTo(startCx, startCy);
        ctx.lineTo(endCx, endCy);
        ctx.strokeStyle = '#ff007f';
        ctx.lineWidth = 4;
        ctx.shadowColor = '#ff007f';
        ctx.shadowBlur = 8;
        ctx.stroke();
        
        // Arrow Head pointing along the launch direction
        const arrowAngle = Math.atan2(-dirY, dirX); // Convert map Y (up) to screen Y (down)
        ctx.beginPath();
        ctx.moveTo(endCx, endCy);
        ctx.lineTo(
            endCx - 10 * Math.cos(arrowAngle - Math.PI / 6),
            endCy - 10 * Math.sin(arrowAngle - Math.PI / 6)
        );
        ctx.lineTo(
            endCx - 10 * Math.cos(arrowAngle + Math.PI / 6),
            endCy - 10 * Math.sin(arrowAngle + Math.PI / 6)
        );
        ctx.closePath();
        ctx.fillStyle = '#ff007f';
        ctx.fill();
        ctx.shadowBlur = 0; // reset
    }

    function drawCrosshair() {
        if (player.isDead || gameState !== 'playing') return;
        if (!isMouseOver && !isTouchAiming) return;
        
        // Convert mouseMap (which is in map coordinates) to canvas coordinates
        const cx = mouseMap.x - camera.x + canvas.width / 2;
        const cy = canvas.height / 2 - (mouseMap.y - camera.y);
        
        ctx.strokeStyle = '#00f2fe';
        ctx.lineWidth = 2.5;
        ctx.shadowColor = '#00f2fe';
        ctx.shadowBlur = 8;
        
        ctx.beginPath();
        // Horizontal line of the +
        ctx.moveTo(cx - 10, cy);
        ctx.lineTo(cx + 10, cy);
        // Vertical line of the +
        ctx.moveTo(cx, cy - 10);
        ctx.lineTo(cx, cy + 10);
        ctx.stroke();
        
        ctx.shadowBlur = 0; // reset
    }

    // --- CAMERA, ENGINE, RENDER LOOP ---
    
    function updateCamera(dt = 1) {
        if ((isMouseOver || isTouchAiming) && (player.isGrounded || player.isStuck)) {
            // Lock camera in place while aiming to prevent drift
            return;
        }
        
        // Camera smooth interpolation (push target Y slightly higher to keep ball centered)
        let targetY = player.y + 120;
        
        // Restrict camera inside map height, allowing Y to go lower than screen center at the bottom floor
        const minCameraY = Math.min(canvas.height * 0.35, 220);
        const maxCameraY = MAP_HEIGHT - minCameraY;
        
        targetY = Math.max(minCameraY, Math.min(maxCameraY, targetY));
        
        camera.y += (targetY - camera.y) * (1 - Math.pow(0.92, dt));
        camera.x = MAP_WIDTH / 2; // Keep camera centered horizontally
    }

    function render(dt = 1) {
        ctx.save();
        
        // Apply screenshake
        if (screenShake > 0) {
            const dx = (Math.random() * 2 - 1) * screenShake;
            const dy = (Math.random() * 2 - 1) * screenShake;
            ctx.translate(dx, dy);
            screenShake *= Math.pow(0.9, dt);
            if (screenShake < 0.2) screenShake = 0;
        }

        // Get current color gradient for background based on player's current height
        const currentStage = getCurrentStage(player.y);
        const nextStageIndex = Math.min(stages.length - 1, stages.indexOf(currentStage) + 1);
        const nextStage = stages[nextStageIndex];
        
        // Interpolation ratio between stages
        let ratio = 0;
        if (currentStage !== nextStage) {
            ratio = (player.y - currentStage.startY) / (currentStage.endY - currentStage.startY);
            ratio = Math.max(0, Math.min(1, ratio));
        }
        
        // Interpolate background colors
        const bgGradient = ctx.createRadialGradient(canvas.width / 2, canvas.height / 2, 0, canvas.width / 2, canvas.height / 2, canvas.height);
        
        const color1 = interpolateColor(currentStage.color1, nextStage.color1, ratio);
        const color2 = interpolateColor(currentStage.color2, nextStage.color2, ratio);
        
        bgGradient.addColorStop(0, color2);
        bgGradient.addColorStop(1, color1);
        ctx.fillStyle = bgGradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Parallax space layers
        drawStars();
        drawBackgroundPlanets();
        drawNebulas();
        
        // Draw layers
        drawGrid(currentStage);
        drawPlatforms();
        drawBumpers();
        drawPortals();
        drawTrajectory();
        drawPlayer();
        drawParticles();
        drawCrosshair();
        drawFloatingTexts();
        
        if (debugMode) {
            ctx.save();
            ctx.font = "bold 16px 'Outfit', sans-serif";
            ctx.fillStyle = '#ff3333';
            ctx.shadowColor = '#ff3333';
            ctx.shadowBlur = 8;
            ctx.fillText("MODO DEBUG: WASD para volar | SHIFT para atravesar paredes", 20, 40);
            ctx.restore();
        }
        
        ctx.restore();
    }

    let lastTime = 0;
    function gameLoop(timestamp) {
        if (!timestamp) timestamp = performance.now();
        if (!lastTime) lastTime = timestamp;
        
        let elapsed = timestamp - lastTime;
        lastTime = timestamp;
        
        // Convert to frames (1 frame = 16.666 ms)
        let dt = elapsed / 16.666;
        
        // Clamp to avoid extreme lag spikes
        dt = Math.min(3.0, dt);
        
        updatePhysics(dt);
        updateParticles(dt);
        updateCamera(dt);
        render(dt);
        
        requestAnimationFrame(gameLoop);
    }

    // Helper to blend hex colors
    function interpolateColor(color1, color2, factor) {
        if (isNaN(factor)) factor = 0;
        const c1 = hexToRgb(color1);
        const c2 = hexToRgb(color2);
        
        const r = Math.round(c1.r + factor * (c2.r - c1.r));
        const g = Math.round(c1.g + factor * (c2.g - c1.g));
        const b = Math.round(c1.b + factor * (c2.b - c1.b));
        
        return `rgb(${r}, ${g}, ${b})`;
    }

    function hexToRgb(hex) {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16)
        } : { r: 0, g: 0, b: 0 };
    }

    // --- GAME LIFECYCLE & STATE ---
    
    function resetGameAttempt() {
        const currentStage = getCurrentStage(player.y);
        const respawnX = currentStage.checkpointX;
        const respawnY = currentStage.checkpointY;
        player.x = respawnX;
        player.y = respawnY;
        player.vx = 0;
        player.vy = 0;
        player.isGrounded = true;
        player.isStuck = false;
        player.lastGroundedY = respawnY;
        
        camera.y = respawnY + 100;
        saveGameState();
    }

    function startNewGame() {
        gameState = 'playing';
        shotsCount = 0;
        elapsedTime = 0;
        hudShots.textContent = shotsCount;
        hudTime.textContent = "00:00";
        
        player.x = 200;
        player.y = 112;
        player.vx = 0;
        player.vy = 0;
        player.isGrounded = true;
        player.isStuck = false;
        player.maxHeight = 112;
        player.lastGroundedY = 112;
        player.trail = [];
        lastStageId = 1;
        initStars();
        
        camera.y = 220;
        
        // Start timers
        clearInterval(timerInterval);
        timerInterval = setInterval(() => {
            elapsedTime++;
            hudTime.textContent = formatTime(elapsedTime);
        }, 1000);
        
        // Periodic auto-saves every 5 seconds
        clearInterval(saveInterval);
        saveInterval = setInterval(saveGameState, 5000);
        
        // Hide overlays
        mainMenu.classList.add('hidden');
        winScreen.classList.add('hidden');
        hud.classList.remove('hidden');
        progressContainer.classList.remove('hidden');
        
        // Initialize Audio context on button click
        audio.init();
        if (settings.music) {
            audio.startAmbientMusic();
        }
        
        // Check if there is saved game state to restore
        loadGameState();
    }

    function formatTime(totalSeconds) {
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = Math.floor(totalSeconds % 60);
        return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }

    function updateProgressTracker() {
        if (gameState !== 'playing') return;
        const progressPercent = Math.min(100, Math.max(0, (player.y / MAP_HEIGHT) * 100));
        progressBarFill.style.height = `${progressPercent}%`;
        progressIndicator.style.bottom = `${progressPercent}%`;
        
        hudHeight.textContent = `${Math.floor(player.y / 10)}m`;
    }

    setInterval(updateProgressTracker, 100);

    // --- LOCAL STORAGE STATE SAVES ---

    function saveGameState() {
        if (gameState !== 'playing' || player.isDead) return;
        
        const saveData = {
            x: player.x,
            y: player.y,
            maxHeight: player.maxHeight,
            lastGroundedY: player.lastGroundedY,
            shots: shotsCount,
            time: elapsedTime
        };
        localStorage.setItem('zenith_current_save', JSON.stringify(saveData));
    }

    function loadGameState() {
        const dataStr = localStorage.getItem('zenith_current_save');
        if (!dataStr) return;
        
        try {
            const data = JSON.parse(dataStr);
            
            // Check for NaN or corrupt data
            if (isNaN(data.x) || isNaN(data.y) || isNaN(data.shots) || isNaN(data.time)) {
                console.warn("[SaveState] Corrupt save state detected, discarding.");
                localStorage.removeItem('zenith_current_save');
                return;
            }
            
            player.x = data.x;
            player.y = data.y;
            player.maxHeight = data.maxHeight || data.y;
            player.lastGroundedY = data.lastGroundedY || data.y;
            lastStageId = getCurrentStage(player.y).id;
            shotsCount = data.shots;
            elapsedTime = data.time;
            
            player.vx = 0;
            player.vy = 0;
            player.isGrounded = true;
            player.isStuck = false;
            
            hudShots.textContent = shotsCount;
            hudTime.textContent = formatTime(elapsedTime);
            hudMaxHeight.textContent = `Máx: ${Math.floor(player.maxHeight / 10)}m`;
            
            camera.y = player.y + 100;
            console.log("Game state restored successfully.");
        } catch (e) {
            console.error("Failed to restore saved game state", e);
        }
    }

    function deleteSavedProgress() {
        localStorage.removeItem('zenith_current_save');
        localStorage.removeItem('zenith_pb_time');
        localStorage.removeItem('zenith_pb_shots');
        
        personalBestTime = null;
        personalBestShots = null;
        
        alert("¡Progreso borrado! Comenzarás desde el principio.");
        
        // Hide modals and return to main menu
        settingsModal.classList.add('hidden');
        hud.classList.add('hidden');
        progressContainer.classList.add('hidden');
        mainMenu.classList.remove('hidden');
        
        gameState = 'menu';
        audio.stopAmbientMusic();
        clearInterval(timerInterval);
        clearInterval(saveInterval);
    }

    // --- RESIZE CANVAS HANDLER ---
    
    function resizeCanvas() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    
    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    // --- DOM INTERACTIVES & AUDIO HANDLERS ---
    
    // UI click sounds helper
    function playClickSound() {
        if (!settings.sound || !audio.ctx) return;
        // Short soft high-pitch blip for menu clicks
        const now = audio.ctx.currentTime;
        const osc = audio.ctx.createOscillator();
        const gainNode = audio.ctx.createGain();
        osc.frequency.setValueAtTime(600, now);
        gainNode.gain.setValueAtTime(0.1, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.connect(gainNode);
        gainNode.connect(audio.sfxVolume);
        osc.start(now);
        osc.stop(now + 0.1);
    }

    // Settings listeners
    soundToggle.addEventListener('change', (e) => {
        settings.sound = e.target.checked;
        if (audio.ctx) audio.setSFXEnabled(settings.sound);
    });

    musicToggle.addEventListener('change', (e) => {
        settings.music = e.target.checked;
        if (audio.ctx) audio.setMusicEnabled(settings.music);
    });

    shakeToggle.addEventListener('change', (e) => {
        settings.shake = e.target.checked;
    });

    deleteProgressBtn.addEventListener('click', () => {
        if (confirm("¿Seguro que quieres borrar todo tu progreso e historial?")) {
            deleteSavedProgress();
        }
    });

    // Menu Controls
    startBtn.addEventListener('click', () => {
        startNewGame();
    });

    menuSettingsBtn.addEventListener('click', () => {
        settingsModal.classList.remove('hidden');
        playClickSound();
    });
    
    hudSettingsBtn.addEventListener('click', () => {
        settingsModal.classList.remove('hidden');
        playClickSound();
    });

    closeSettings.addEventListener('click', () => {
        settingsModal.classList.add('hidden');
        playClickSound();
    });

    howToBtn.addEventListener('click', () => {
        howToModal.classList.remove('hidden');
        playClickSound();
    });

    closeHowTo.addEventListener('click', () => {
        howToModal.classList.add('hidden');
        playClickSound();
    });

    hudResetBtn.addEventListener('click', () => {
        if (confirm("¿Deseas reiniciar desde el punto de control de tu sección actual? Perderás el progreso de la sección actual.")) {
            resetGameAttempt();
            playClickSound();
        }
    });

    restartBtn.addEventListener('click', () => {
        winScreen.classList.add('hidden');
        startNewGame();
    });

    // Close modals on overlay click
    window.addEventListener('click', (e) => {
        if (e.target === settingsModal) {
            settingsModal.classList.add('hidden');
        }
        if (e.target === howToModal) {
            howToModal.classList.add('hidden');
        }
    });

    // Keyboard handlers for debug flying mode (WASD + God mode G toggle)
    window.addEventListener('keydown', (e) => {
        if (e.key === 'g' || e.key === 'G') {
            debugMode = !debugMode;
            console.log(`[Debug] God mode toggled: ${debugMode}`);
            for (let k in debugKeys) debugKeys[k] = false;
            shiftPressed = false;
            spawnFloatingText(debugMode ? "DEBUG: ACTIVADO" : "DEBUG: DESACTIVADO", player.x, player.y + 40, debugMode ? '#39ff14' : '#ff3333');
        }
        
        const key = e.key.toLowerCase();
        if (key in debugKeys) {
            debugKeys[key] = true;
        }
        if (e.key === 'Shift') {
            shiftPressed = true;
        }
    });

    window.addEventListener('keyup', (e) => {
        const key = e.key.toLowerCase();
        if (key in debugKeys) {
            debugKeys[key] = false;
        }
        if (e.key === 'Shift') {
            shiftPressed = false;
        }
    });

    // Canvas Mouse Handlers (PC: Hover to aim, click to shoot)
    canvas.addEventListener('mouseenter', () => { isMouseOver = true; });
    canvas.addEventListener('mouseleave', () => { isMouseOver = false; });
    canvas.addEventListener('mousemove', handleMouseMove);
    canvas.addEventListener('mousedown', handleMouseDown);
    
    // Touch Handlers for Mobile support (Touch & drag to aim, release to launch)
    canvas.addEventListener('touchstart', (e) => {
        if (gameState !== 'playing' || player.isDead) return;
        if (!canPlayerLaunch()) return;
        if (e.touches.length > 0) {
            isTouchAiming = true;
            mouseMap = getMouseMapPos(e.touches[0]);
        }
        e.preventDefault();
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
        if (isTouchAiming && e.touches.length > 0) {
            mouseMap = getMouseMapPos(e.touches[0]);
        }
        e.preventDefault();
    }, { passive: false });

    canvas.addEventListener('touchend', (e) => {
        if (isTouchAiming) {
            isTouchAiming = false;
            
            const dx = mouseMap.x - player.x;
            const dy = mouseMap.y - player.y;
            const dist = Math.hypot(dx, dy);
            
            if (dist >= 15) {
                const powerRatio = Math.min(1, dist / 220);
                const launchForce = powerRatio * 18;
                
                player.vx = (dx / dist) * launchForce;
                player.vy = (dy / dist) * launchForce;
                
                player.isGrounded = false;
                player.isStuck = false;
                
                shotsCount++;
                hudShots.textContent = shotsCount;
                
                if (settings.sound) audio.playLaunch(powerRatio);
                spawnLaunchParticles(player.x, player.y, player.vx, player.vy);
                spawnShockwave(player.x, player.y, 'rgba(0, 242, 254, 0.75)', 45);
                
                saveGameState();
            }
        }
        e.preventDefault();
    }, { passive: false });

    // Initialize level and start loop
    createLevel();
    initStars();
    gameLoop();
});

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const videoElement = document.getElementById('videoElement');

const handCountElement = document.getElementById('handCount');
const leftHandElement = document.getElementById('leftHand');
const rightHandElement = document.getElementById('rightHand');
const aiConfidenceElement = document.getElementById('aiConfidence');
const aiClassElement = document.getElementById('aiClass');
const metalLayer = document.getElementById('metal-layer');

// --- KNN CLASSIFIER SETUP ---
const classifier = knnClassifier.create();
let net;
// Indicateur pour savoir si on a assez de données pour prédire
let isModelTrained = false;

// --- EPILEPSY SAFETY STATE ---
let isEpilepticSafe = false;

// --- CONFIGURATION TRANSITION ---
const TRANSITION_DURATION = 3000;

// Custom cursor setup
const customCursor = document.getElementById('custom-cursor');
const cursorCtx = customCursor.getContext('2d');

let canGrabMouse = false;

function drawCustomCursor(isDown = false, isGrabbable = false) {
    cursorCtx.clearRect(0, 0, 50, 50);

    const size = isDown ? 35 : 30;
    const color = isGrabbable ? '#00ff88' : '#ff6600';

    cursorCtx.globalAlpha = 0.3;
    cursorCtx.beginPath();

    if (isGrabbable) {
        cursorCtx.rect(0, 0, size * 0.8, size * 0.8);
    } else {
        cursorCtx.moveTo(0, 0);
        cursorCtx.lineTo(0, size);
        cursorCtx.lineTo(size * 0.7, size * 0.7);
    }

    cursorCtx.closePath();
    const gradient = cursorCtx.createRadialGradient(0, 0, 0, 0, 0, size);
    gradient.addColorStop(0, `${color}80`);
    gradient.addColorStop(1, `${color}20`);
    cursorCtx.fillStyle = gradient;
    cursorCtx.fill();
    cursorCtx.globalAlpha = 1.0;

    if (isGrabbable) {
        if (isDown) {
            cursorCtx.fillStyle = color;
            cursorCtx.shadowColor = color;
            cursorCtx.shadowBlur = 15;
            cursorCtx.fillRect(2, 2, size * 0.8, size * 0.8);
            cursorCtx.fillStyle = '#000';
            cursorCtx.fillRect(size * 0.3 + 2, size * 0.3 + 2, size * 0.2, size * 0.2);
            cursorCtx.shadowBlur = 0;
        } else {
            cursorCtx.strokeStyle = color;
            cursorCtx.lineWidth = 2;
            cursorCtx.shadowColor = color;
            cursorCtx.shadowBlur = 10;
            cursorCtx.strokeRect(2, 2, size * 0.8, size * 0.8);
            cursorCtx.beginPath();
            cursorCtx.moveTo(size * 0.4 + 2, size * 0.2 + 2);
            cursorCtx.lineTo(size * 0.4 + 2, size * 0.6 + 2);
            cursorCtx.moveTo(size * 0.2 + 2, size * 0.4 + 2);
            cursorCtx.lineTo(size * 0.6 + 2, size * 0.4 + 2);
            cursorCtx.stroke();
            cursorCtx.shadowBlur = 0;
        }
    } else {
        cursorCtx.strokeStyle = color;
        cursorCtx.lineWidth = 2;
        cursorCtx.shadowColor = color;
        cursorCtx.shadowBlur = 10;
        cursorCtx.beginPath();
        cursorCtx.moveTo(0, 0);
        cursorCtx.lineTo(0, size);
        cursorCtx.lineTo(size * 0.7, size * 0.7);
        cursorCtx.closePath();
        cursorCtx.stroke();
        cursorCtx.shadowBlur = 0;
    }
}

function updateCustomCursorPosition(x, y) {
    customCursor.style.left = x + 'px';
    customCursor.style.top = y + 'px';
}

drawCustomCursor();

document.addEventListener('mousemove', (e) => {
    updateCustomCursorPosition(e.clientX, e.clientY);
    drawCustomCursor(mouseState.isDown, canGrabMouse);
});

document.addEventListener('mousedown', () => {
    drawCustomCursor(true, canGrabMouse);
});

document.addEventListener('mouseup', () => {
    drawCustomCursor(false, canGrabMouse);
});

let hands = {
    left: null,
    right: null
};

let hoverState = {
    left: { hovering: false, startTime: 0, progress: 0, buttonIndex: -1 },
    right: { hovering: false, startTime: 0, progress: 0, buttonIndex: -1 }
};

let closeButtonHoverState = {
    left: { hovering: false, startTime: 0, progress: 0, buttonIndex: -1 },
    right: { hovering: false, startTime: 0, progress: 0, buttonIndex: -1 }
};

let dragState = {
    left: { dragging: false, tabIndex: -1, offsetX: 0, offsetY: 0 },
    right: { dragging: false, tabIndex: -1, offsetX: 0, offsetY: 0 }
};

let mouseState = {
    x: 0,
    y: 0,
    isDown: false,
    hovering: false,
    startTime: 0,
    progress: 0,
    buttonIndex: -1,
    dragging: false,
    tabIndex: -1,
    offsetX: 0,
    offsetY: 0
};

let isTouchDevice = false;

const CIRCLE_RADIUS = 50;
const INDEX_CIRCLE_RADIUS = 25;
const HOVER_DURATION = 2000;

let tabs = [
    { id: 'neural', title: 'NEURAL NET', icon: '◉', open: true, animProgress: 1, x: 0, y: 0, scale: 1, bouncing: false, bounceFrame: 0 },
    { id: 'compute', title: 'COMPUTE', icon: '▣', open: false, animProgress: 0, x: 0, y: 0, scale: 1, bouncing: false, bounceFrame: 0 },
    { id: 'training', title: 'TRAINING', icon: '◈', open: false, animProgress: 0, x: 0, y: 0, scale: 1, bouncing: false, bounceFrame: 0 },
    { id: 'systems', title: 'SYSTEMS', icon: '▦', open: false, animProgress: 0, x: 0, y: 0, scale: 1, bouncing: false, bounceFrame: 0 },
    { id: 'protocols', title: 'PROTOCOLS', icon: '◬', open: false, animProgress: 0, x: 0, y: 0, scale: 1, bouncing: false, bounceFrame: 0 }
];

let taskbarButtons = [];
let closeButtons = [];

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    calculateTaskbarButtons();
}

function calculateTaskbarButtons() {
    const taskbarHeight = 100;
    const isMobile = canvas.width < 768;
    const buttonWidth = isMobile ? Math.min(100, (canvas.width - 40) / tabs.length - 10) : 150;
    const buttonHeight = isMobile ? 50 : 60;
    const spacing = isMobile ? 10 : 20;
    const totalWidth = tabs.length * buttonWidth + (tabs.length - 1) * spacing;
    const startX = (canvas.width - totalWidth) / 2;
    const buttonY = 25;

    taskbarButtons = tabs.map((tab, index) => ({
        ...tab,
        x: startX + index * (buttonWidth + spacing),
        y: buttonY,
        width: buttonWidth,
        height: buttonHeight
    }));
}

resizeCanvas();
window.addEventListener('resize', resizeCanvas);

const hands_detector = new Hands({
    locateFile: (file) => {
        return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
    }
});

hands_detector.setOptions({
    maxNumHands: 2,
    modelComplexity: 1,
    minDetectionConfidence: 0.7,
    minTrackingConfidence: 0.7
});

// --- LOGIQUE HYBRIDE : GÉOMÉTRIE + KNN ---
let currentLandmarksForTraining = null;

hands_detector.onResults(async (results) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawInterface();

    hands.left = null;
    hands.right = null;
    currentLandmarksForTraining = null;

    // --- KNN PREDICTION LOOP ---
    let aiGestureLabel = "Neutral";

    // Check Debug Switches (Removed UI, keeping logic for consistency)
    const debugDuck = false;
    const debugMetal = false;

    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        currentLandmarksForTraining = results.multiHandLandmarks[0];

        if (isModelTrained) {
            const landmarks = results.multiHandLandmarks[0];
            const tensorInput = flatLandmarksToTensor(landmarks);

            try {
                const result = await classifier.predictClass(tensorInput);
                aiGestureLabel = result.label;
                const conf = result.confidences[result.label];

                aiClassElement.textContent = aiGestureLabel;
                aiConfidenceElement.textContent = Math.round(conf * 100);
            } catch (e) {
                console.warn("KNN prediction error", e);
            }
        }
    } else {
        // Même si pas de main, le debug peut être actif
        aiClassElement.textContent = "NONE";
        aiConfidenceElement.textContent = "--";
    }

    // --- DETECTION GEOMETRIQUE GLOBALE ---
    let isGeomMetal = false;
    if (results.multiHandLandmarks) {
        for (const landmarks of results.multiHandLandmarks) {
            if (detectMetal(landmarks)) {
                isGeomMetal = true;
                break;
            }
        }
    }

    // --- GESTION DES EFFETS GLOBAUX (Metal / Duck) ---
    // On active si l'IA le détecte OU si le debug est coché OU si la géométrie le détecte
    const isMetalActive = (aiGestureLabel === "Metal" || debugMetal || isGeomMetal);
    const isDuckActive = (aiGestureLabel === "Middle" || debugDuck);

    // Effet METAL
    if (isMetalActive) {
        metalLayer.classList.add('active');
        // Gestion Mode Épileptique
        if (isEpilepticSafe) {
            metalLayer.classList.add('static');
        } else {
            metalLayer.classList.remove('static');
        }
    } else {
        metalLayer.classList.remove('active');
    }

    // Effet DUCK (On délègue l'affichage à updateMiddleFingerAlert plus bas)

    if (results.multiHandLandmarks && results.multiHandedness) {
        handCountElement.textContent = results.multiHandLandmarks.length;

        for (let i = 0; i < results.multiHandLandmarks.length; i++) {
            const landmarks = results.multiHandLandmarks[i];
            const handedness = results.multiHandedness[i];
            const isLeft = handedness.label === 'Right';

            const wrist = landmarks[0];
            const middleBase = landmarks[9];
            const palmX = (wrist.x + middleBase.x) / 2;
            const palmY = (wrist.y + middleBase.y) / 2;
            const x = canvas.width - (palmX * canvas.width);
            const y = palmY * canvas.height;

            const indexTip = landmarks[8];
            const indexX = canvas.width - (indexTip.x * canvas.width);
            const indexY = indexTip.y * canvas.height;

            const thumbTip = landmarks[4];
            const thumbX = canvas.width - (thumbTip.x * canvas.width);
            const thumbY = thumbTip.y * canvas.height;

            // --- FUSION DES DÉCISIONS (HYBRIDE) ---

            const geomFist = detectFist(landmarks);
            const geomMiddle = detectMiddleFinger(landmarks);
            const geomPinch = detectPinch(landmarks);

            let isFist = geomFist;
            let isMiddleFinger = geomMiddle;
            let isPinching = geomPinch;

            if (isModelTrained) {
                if (aiGestureLabel === "Middle") {
                    isMiddleFinger = true;
                } else if (aiGestureLabel === "Neutral" || aiGestureLabel === "Fist") {
                    isMiddleFinger = false;
                }

                if (aiGestureLabel === "Fist") {
                    isPinching = true;
                }
            }

            // Force Middle Finger if Debug is ON
            if (debugDuck) isMiddleFinger = true;

            const handSide = isLeft ? 'left' : 'right';
            const pinchX = indexX;
            const pinchY = indexY;

            let isHoveringButton = false;
            let hoveredButtonIndex = -1;
            let isHoveringCloseButton = false;
            let hoveredCloseButtonIndex = -1;

            if (!isPinching) {
                const isIndexPointing = detectIndexPointing(landmarks);
                if (isIndexPointing || (!isFist && !isMiddleFinger)) {
                    for (let i = 0; i < closeButtons.length; i++) {
                        if (isPointInCloseButton(indexX, indexY, i)) {
                            isHoveringCloseButton = true;
                            hoveredCloseButtonIndex = i;
                            break;
                        }
                    }

                    if (!isHoveringCloseButton) {
                        for (let i = 0; i < taskbarButtons.length; i++) {
                            if (isPointInTaskbarButton(indexX, indexY, i)) {
                                isHoveringButton = true;
                                hoveredButtonIndex = i;
                                break;
                            }
                        }
                    }
                }
            }

            let isHoveringHeader = false;
            if (!isPinching && !isHoveringCloseButton) {
                isHoveringHeader = isPointInTabHeader(indexX, indexY);
            }

            if (isPinching) {
                handleDrag(handSide, pinchX, pinchY);
            } else {
                if (dragState[handSide].dragging) {
                    releaseDrag(handSide);
                }
            }

            if (isHoveringCloseButton && !isPinching) {
                updateCloseButtonHoverState(handSide, true, hoveredCloseButtonIndex);
                updateHoverState(handSide, false, -1);
            } else {
                updateCloseButtonHoverState(handSide, false, -1);
                updateHoverState(handSide, isHoveringButton, hoveredButtonIndex);
            }

            if (isLeft) {
                hands.left = { x, y, indexX, indexY, thumbX, thumbY, pinchX, pinchY, isFist, isMiddleFinger, isPinching };
            } else {
                hands.right = { x, y, indexX, indexY, thumbX, thumbY, pinchX, pinchY, isFist, isMiddleFinger, isPinching };
            }

            const color = isLeft ? '#00d4ff' : '#00ff88';

            if (isPinching) {
                drawPinchCircle(pinchX, pinchY, color, hoverState[handSide]);
            } else {
                const isHoveringClose = closeButtonHoverState[handSide].hovering;
                const progress = isHoveringClose ? closeButtonHoverState[handSide].progress : hoverState[handSide].progress;
                drawIndexCircle(indexX, indexY, color, { progress }, isHoveringHeader);
            }
        }

        leftHandElement.textContent = hands.left
            ? `ACTIVE [${Math.round(hands.left.x)}, ${Math.round(hands.left.y)}]`
            : 'OFFLINE';
        rightHandElement.textContent = hands.right
            ? `ACTIVE [${Math.round(hands.right.x)}, ${Math.round(hands.right.y)}]`
            : 'OFFLINE';

        updateMiddleFingerAlert(isDuckActive);
    } else {
        updateMiddleFingerAlert(isDuckActive);

        handCountElement.textContent = '0';
        leftHandElement.textContent = 'OFFLINE';
        rightHandElement.textContent = 'OFFLINE';

        hoverState.left.hovering = false;
        hoverState.left.progress = 0;
        hoverState.right.hovering = false;
        hoverState.right.progress = 0;
    }

    handleMouseInteraction();
});

function flatLandmarksToTensor(landmarks) {
    const values = [];
    for(let lm of landmarks){
        values.push(lm.x, lm.y, lm.z);
    }
    return tf.tensor(values);
}

// --- TRAINING UI LOGIC REMOVED ---
const debugDuck = { checked: false };
const debugMetal = { checked: false };

// Setup Epilepsy Toggles logic
const introEpilepsyCheck = document.getElementById('intro-epilepsy-check');

function setEpilepsySafe(value) {
    isEpilepticSafe = value;
    // Sync checkboxes
    if(introEpilepsyCheck) introEpilepsyCheck.checked = value;
}

if(introEpilepsyCheck) {
    introEpilepsyCheck.addEventListener('change', (e) => setEpilepsySafe(e.target.checked));
}


// --- RESTE DU CODE EXISTANT ---

function handleMouseInteraction() {
    let isOverCloseButton = false;
    for (let i = 0; i < closeButtons.length; i++) {
        if (isPointInCloseButton(mouseState.x, mouseState.y, i)) {
            isOverCloseButton = true;
            break;
        }
    }

    canGrabMouse = !isOverCloseButton && isPointInTabHeader(mouseState.x, mouseState.y);

    if (isTouchDevice) {
        if (mouseState.isDown) {
            if (!mouseState.dragging) {
                if (!isOverCloseButton) {
                    for (let i = 0; i < tabs.length; i++) {
                        if (!tabs[i].open) continue;

                        const isMobile = canvas.width < 768;
                        const tabWidth = isMobile ? Math.min(400, canvas.width - 40) : 500;
                        const tabHeight = 40;

                        if (mouseState.x >= tabs[i].x && mouseState.x <= tabs[i].x + tabWidth &&
                            mouseState.y >= tabs[i].y && mouseState.y <= tabs[i].y + tabHeight) {

                            mouseState.dragging = true;
                            mouseState.tabIndex = i;
                            mouseState.offsetX = mouseState.x - tabs[i].x;
                            mouseState.offsetY = mouseState.y - tabs[i].y;
                            tabs[i].scale = 1.05;
                            break;
                        }
                    }
                }
            } else {
                const tabIndex = mouseState.tabIndex;
                if (tabIndex !== -1 && tabs[tabIndex].open) {
                    tabs[tabIndex].x = mouseState.x - mouseState.offsetX;
                    tabs[tabIndex].y = mouseState.y - mouseState.offsetY;
                }
            }
        }
        return;
    }

    if (mouseState.isDown) {
        if (!mouseState.dragging) {
            if (!isOverCloseButton) {
                for (let i = 0; i < tabs.length; i++) {
                    if (!tabs[i].open) continue;

                    const tabWidth = 500;
                    const tabHeight = 40;

                    if (mouseState.x >= tabs[i].x && mouseState.x <= tabs[i].x + tabWidth &&
                        mouseState.y >= tabs[i].y && mouseState.y <= tabs[i].y + tabHeight) {

                        mouseState.dragging = true;
                        mouseState.tabIndex = i;
                        mouseState.offsetX = mouseState.x - tabs[i].x;
                        mouseState.offsetY = mouseState.y - tabs[i].y;
                        tabs[i].scale = 1.05;
                        break;
                    }
                }
            }
        } else {
            const tabIndex = mouseState.tabIndex;
            if (tabIndex !== -1 && tabs[tabIndex].open) {
                tabs[tabIndex].x = mouseState.x - mouseState.offsetX;
                tabs[tabIndex].y = mouseState.y - mouseState.offsetY;
            }
        }
    }

    mouseState.hovering = false;
    mouseState.progress = 0;
    mouseState.buttonIndex = -1;
}

function isPointInTabHeader(x, y) {
    const isMobile = canvas.width < 768;
    const tabWidth = isMobile ? Math.min(400, canvas.width - 40) : 500;
    const headerHeight = 40;

    for (let i = 0; i < tabs.length; i++) {
        if (!tabs[i].open) continue;
        if (tabs[i].animProgress < 0.5) continue;

        if (x >= tabs[i].x && x <= tabs[i].x + tabWidth &&
            y >= tabs[i].y && y <= tabs[i].y + headerHeight) {
            return true;
        }
    }
    return false;
}

function updateMouseHoverState(isHovering, buttonIndex, isCloseButton) {
    const currentTime = Date.now();

    if (isHovering && buttonIndex !== -1) {
        if (!mouseState.hovering || mouseState.buttonIndex !== buttonIndex) {
            mouseState.hovering = true;
            mouseState.buttonIndex = buttonIndex;
            mouseState.startTime = currentTime;
            mouseState.progress = 0;
        } else {
            const elapsed = currentTime - mouseState.startTime;
            mouseState.progress = Math.min(elapsed / HOVER_DURATION, 1);

            if (mouseState.progress >= 1) {
                if (isCloseButton) {
                    handleCloseButtonClick(buttonIndex);
                } else {
                    handleTabClick(buttonIndex);
                }
                mouseState.hovering = false;
                mouseState.progress = 0;
                mouseState.buttonIndex = -1;
            }
        }
    } else {
        mouseState.hovering = false;
        mouseState.progress = 0;
        mouseState.buttonIndex = -1;
    }
}

function updateMiddleFingerAlert(forceDebug = false) {
    const leftMiddle = hands.left?.isMiddleFinger || false;
    const rightMiddle = hands.right?.isMiddleFinger || false;
    const alertElement = document.getElementById('middleFingerAlert');

    if (leftMiddle || rightMiddle || forceDebug) {
        alertElement.textContent = "[ DUCK YOU ]";
        alertElement.style.display = 'block';
    } else {
        alertElement.style.display = 'none';
    }
}

function detectFist(landmarks) {
    const fingerTips = [landmarks[8], landmarks[12], landmarks[16], landmarks[20]];
    const fingerBases = [landmarks[5], landmarks[9], landmarks[13], landmarks[17]];
    let closedFingers = 0;
    for (let i = 0; i < 4; i++) {
        const tipToBase = Math.sqrt(Math.pow(fingerTips[i].x - fingerBases[i].x, 2) + Math.pow(fingerTips[i].y - fingerBases[i].y, 2));
        if (tipToBase < 0.1) closedFingers++;
    }
    return closedFingers >= 3;
}

function drawCircle(x, y, radius, color, alpha = 1.0) {
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.globalAlpha = 1.0;
}

function isPointInTaskbarButton(x, y, index) {
    const button = taskbarButtons[index];
    const margin = INDEX_CIRCLE_RADIUS;
    return x >= button.x - margin && x <= button.x + button.width + margin && y >= button.y - margin && y <= button.y + button.height + margin;
}

function isPointInCloseButton(x, y, index) {
    if (index >= closeButtons.length) return false;
    const button = closeButtons[index];
    const margin = INDEX_CIRCLE_RADIUS;
    return x >= button.x - margin && x <= button.x + button.size + margin && y >= button.y - margin && y <= button.y + button.size + margin;
}

function updateHoverState(handSide, isHovering, buttonIndex) {
    const state = hoverState[handSide];
    const currentTime = Date.now();
    if (isHovering && buttonIndex !== -1) {
        if (!state.hovering || state.buttonIndex !== buttonIndex) {
            state.hovering = true;
            state.buttonIndex = buttonIndex;
            state.startTime = currentTime;
            state.progress = 0;
        } else {
            const elapsed = currentTime - state.startTime;
            state.progress = Math.min(elapsed / HOVER_DURATION, 1);
            if (state.progress >= 1) {
                handleTabClick(buttonIndex);
                state.hovering = false;
                state.progress = 0;
                state.buttonIndex = -1;
            }
        }
    } else {
        state.hovering = false;
        state.progress = 0;
        state.buttonIndex = -1;
    }
}

function handleTabClick(index) {
    tabs[index].open = !tabs[index].open;
    calculateTaskbarButtons();
}

function updateCloseButtonHoverState(handSide, isHovering, buttonIndex) {
    const state = closeButtonHoverState[handSide];
    const currentTime = Date.now();
    if (isHovering && buttonIndex !== -1) {
        if (!state.hovering || state.buttonIndex !== buttonIndex) {
            state.hovering = true;
            state.buttonIndex = buttonIndex;
            state.startTime = currentTime;
            state.progress = 0;
        } else {
            const elapsed = currentTime - state.startTime;
            state.progress = Math.min(elapsed / HOVER_DURATION, 1);
            if (state.progress >= 1) {
                handleCloseButtonClick(buttonIndex);
                state.hovering = false;
                state.progress = 0;
                state.buttonIndex = -1;
            }
        }
    } else {
        state.hovering = false;
        state.progress = 0;
        state.buttonIndex = -1;
    }
}

function handleCloseButtonClick(closeButtonIndex) {
    if (closeButtonIndex < closeButtons.length) {
        const tabIndex = closeButtons[closeButtonIndex].tabIndex;
        tabs[tabIndex].open = false;
        calculateTaskbarButtons();
    }
}

function handleDrag(handSide, pinchX, pinchY) {
    const state = dragState[handSide];
    if (!state.dragging) {
        let isOnCloseButton = false;
        for (let i = 0; i < closeButtons.length; i++) {
            if (isPointInCloseButton(pinchX, pinchY, i)) {
                isOnCloseButton = true;
                break;
            }
        }

        if (!isOnCloseButton) {
            for (let i = 0; i < tabs.length; i++) {
                if (!tabs[i].open) continue;
                const tabWidth = 500;
                const tabHeight = 40;
                if (pinchX >= tabs[i].x && pinchX <= tabs[i].x + tabWidth && pinchY >= tabs[i].y && pinchY <= tabs[i].y + tabHeight) {
                    state.dragging = true;
                    state.tabIndex = i;
                    state.offsetX = pinchX - tabs[i].x;
                    state.offsetY = pinchY - tabs[i].y;
                    tabs[i].scale = 1.05;
                    break;
                }
            }
        }
    } else {
        const tabIndex = state.tabIndex;
        if (tabIndex !== -1 && tabs[tabIndex].open) {
            tabs[tabIndex].x = pinchX - state.offsetX;
            tabs[tabIndex].y = pinchY - state.offsetY;
        }
    }
}

function releaseDrag(handSide) {
    const state = dragState[handSide];
    if (state.dragging && state.tabIndex !== -1) {
        tabs[state.tabIndex].bouncing = true;
        tabs[state.tabIndex].bounceFrame = 0;
        state.dragging = false;
        state.tabIndex = -1;
    }
}

function updateBounceAnimations() {
    tabs.forEach(tab => {
        const target = tab.open ? 1 : 0;
        tab.animProgress += (target - tab.animProgress) * 0.1;

        if (Math.abs(target - tab.animProgress) < 0.001) tab.animProgress = target;

        if (tab.bouncing) {
            tab.bounceFrame++;
            const maxFrames = 20;
            const progress = tab.bounceFrame / maxFrames;
            if (progress < 0.5) {
                tab.scale = 1.05 - (progress * 2) * 0.1;
            } else {
                const bounceProgress = (progress - 0.5) * 2;
                tab.scale = 0.95 + bounceProgress * 0.05;
            }
            if (tab.bounceFrame >= maxFrames) {
                tab.bouncing = false;
                tab.scale = 1.0;
            }
        }
    });
}

function drawInterface() {
    updateBounceAnimations();
    drawTabs();
    drawTaskbar();
}

function drawTabs() {
    const isMobile = canvas.width < 768;
    const padding = isMobile ? 20 : 40;
    const tabWidth = isMobile ? Math.min(400, canvas.width - 2 * padding) : 500;
    const tabHeight = isMobile ? Math.min(500, canvas.height - 150) : 600;
    let offsetX = padding;
    let offsetY = 130;
    let count = 0;

    closeButtons = [];

    tabs.forEach((tab, index) => {
        if (tab.animProgress < 0.01) return;

        let x, y;
        if (tab.x === 0 && tab.y === 0) {
            x = offsetX + count * 30;
            y = offsetY + count * 30;
            tab.x = x;
            tab.y = y;
        } else {
            x = tab.x;
            y = tab.y;
        }

        const animScale = tab.animProgress;
        const combinedScale = tab.scale * animScale;

        const centerX = x + tabWidth / 2;
        const centerY = y + tabHeight / 2;

        ctx.save();

        ctx.globalAlpha = tab.animProgress;

        ctx.translate(centerX, centerY);
        ctx.scale(combinedScale, combinedScale);
        ctx.translate(-centerX, -centerY);

        const gradient = ctx.createLinearGradient(x, y, x + tabWidth, y + tabHeight);
        gradient.addColorStop(0, 'rgba(10, 22, 40, 0.92)');
        gradient.addColorStop(1, 'rgba(0, 15, 30, 0.95)');
        ctx.fillStyle = gradient;
        ctx.fillRect(x, y, tabWidth, tabHeight);

        ctx.shadowColor = 'rgba(0, 212, 255, 0.5)';
        ctx.shadowBlur = 15;
        ctx.strokeStyle = '#00d4ff';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, tabWidth, tabHeight);
        ctx.shadowBlur = 0;

        const headerGradient = ctx.createLinearGradient(x, y, x, y + 40);
        headerGradient.addColorStop(0, 'rgba(0, 212, 255, 0.2)');
        headerGradient.addColorStop(1, 'rgba(0, 212, 255, 0.05)');
        ctx.fillStyle = headerGradient;
        ctx.fillRect(x, y, tabWidth, 40);

        ctx.strokeStyle = '#00d4ff';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, tabWidth, 40);

        ctx.fillStyle = '#00d4ff';
        ctx.font = 'bold 14px Orbitron, monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0, 212, 255, 0.8)';
        ctx.shadowBlur = 5;
        ctx.fillText(`${tab.icon} ${tab.title}`, x + 15, y + 20);
        ctx.shadowBlur = 0;

        const closeButtonX = x + (tabWidth - 45);
        const closeButtonY = y + 8;
        const closeButtonSize = 30;

        closeButtons.push({
            x: closeButtonX,
            y: closeButtonY,
            size: closeButtonSize,
            tabIndex: index
        });

        drawCloseButton(closeButtonX, closeButtonY, closeButtonSize, closeButtons.length - 1);

        drawTabContent(tab.id, x, y + 50, tabWidth, tabHeight - 50);

        ctx.restore();

        count++;
    });
}

function drawCloseButton(x, y, size, closeButtonIndex) {
    const isHovered = (closeButtonHoverState.left.buttonIndex === closeButtonIndex ||
        closeButtonHoverState.right.buttonIndex === closeButtonIndex);

    if (isHovered) {
        ctx.fillStyle = 'rgba(0, 212, 255, 0.2)';
        ctx.fillRect(x, y, size, size);
    }

    ctx.shadowColor = isHovered ? 'rgba(0, 212, 255, 0.8)' : 'rgba(0, 212, 255, 0.3)';
    ctx.shadowBlur = isHovered ? 10 : 0;
    ctx.strokeStyle = isHovered ? '#00d4ff' : 'rgba(0, 212, 255, 0.5)';
    ctx.lineWidth = isHovered ? 2 : 1;
    ctx.strokeRect(x, y, size, size);

    const margin = size * 0.25;
    ctx.strokeStyle = isHovered ? '#00d4ff' : 'rgba(0, 212, 255, 0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + margin, y + margin);
    ctx.lineTo(x + size - margin, y + size - margin);
    ctx.moveTo(x + size - margin, y + margin);
    ctx.lineTo(x + margin, y + size - margin);
    ctx.stroke();
    ctx.shadowBlur = 0;
}

function drawTabContent(tabId, x, y, width, height) {
    ctx.save();
    ctx.translate(x, y);

    switch(tabId) {
        case 'neural': drawNeuralNetContent(width, height); break;
        case 'compute': drawComputeContent(width, height); break;
        case 'training': drawTrainingContent(width, height); break;
        case 'systems': drawSystemsContent(width, height); break;
        case 'protocols': drawProtocolsContent(width, height); break;
    }

    ctx.restore();
}

function drawNeuralNetContent(width, height) {
    const isMobile = width < 450;
    const padding = isMobile ? 10 : 20;
    const fontSize = isMobile ? 14 : 18;
    ctx.fillStyle = '#00d4ff';
    ctx.font = `bold ${fontSize}px Orbitron, monospace`;
    ctx.textAlign = 'left';
    ctx.shadowColor = 'rgba(0, 212, 255, 0.8)';
    ctx.shadowBlur = 5;
    ctx.fillText('[ NEURAL NETWORK STATUS ]', padding, 30);
    ctx.shadowBlur = 0;
    const time = Date.now() / 1000;
    const neuralActivity = 85 + Math.sin(time * 2) * 10;
    const processingPower = 92 + Math.cos(time * 1.5) * 5;
    const cardWidth = (width - padding * 3) / 2;
    const cardHeight = isMobile ? 70 : 90;
    drawMetricCard(padding, 60, cardWidth, cardHeight, 'NEURAL ACTIVITY', `${neuralActivity.toFixed(1)}%`, '#00d4ff');
    drawMetricCard(padding * 2 + cardWidth, 60, cardWidth, cardHeight, 'PROCESSING', `${processingPower.toFixed(1)}%`, '#00ff88');
    const startY = isMobile ? 140 : 180;
    ctx.fillStyle = '#00d4ff';
    ctx.font = `bold ${isMobile ? 10 : 12}px Orbitron, monospace`;
    ctx.fillText('[ LAYER DISTRIBUTION ]', padding, startY);
    const layers = [
        { name: 'INPUT', neurons: 784, color: '#00d4ff' },
        { name: 'HIDDEN-1', neurons: 512, color: '#0088ff' },
        { name: 'HIDDEN-2', neurons: 256, color: '#0066ff' },
        { name: 'OUTPUT', neurons: 10, color: '#0044ff' }
    ];
    let yPos = startY + 20;
    const layerHeight = isMobile ? 40 : 50;
    const layerSpacing = isMobile ? 48 : 60;
    layers.forEach(layer => {
        ctx.fillStyle = 'rgba(0, 212, 255, 0.05)';
        ctx.fillRect(padding, yPos, width - padding * 2, layerHeight);
        ctx.strokeStyle = layer.color;
        ctx.lineWidth = 1;
        ctx.strokeRect(padding, yPos, width - padding * 2, layerHeight);
        ctx.fillStyle = layer.color;
        ctx.font = `bold ${isMobile ? 9 : 11}px Orbitron, monospace`;
        ctx.fillText(layer.name, padding + 15, yPos + (isMobile ? 15 : 20));
        ctx.font = `${isMobile ? 8 : 10}px Orbitron, monospace`;
        ctx.fillStyle = '#00d4ff';
        ctx.fillText(`${layer.neurons} NEURONS`, padding + 15, yPos + (isMobile ? 30 : 38));
        const barStartX = isMobile ? width * 0.45 : 200;
        const barMaxWidth = width - barStartX - padding;
        const barWidth = (barMaxWidth * layer.neurons) / 784;
        const gradient = ctx.createLinearGradient(barStartX, yPos, barStartX + barWidth, yPos);
        gradient.addColorStop(0, 'rgba(0, 212, 255, 0.6)');
        gradient.addColorStop(1, 'rgba(0, 212, 255, 0.1)');
        ctx.fillStyle = gradient;
        ctx.fillRect(barStartX, yPos + (layerHeight - 20) / 2, barWidth, 20);
        yPos += layerSpacing;
    });
    if (!isMobile) {
        drawNeuralConnections(width, height, time);
    }
}

function drawComputeContent(width, height) {
    const isMobile = width < 450;
    const padding = isMobile ? 10 : 20;
    const fontSize = isMobile ? 14 : 18;
    ctx.fillStyle = '#00d4ff';
    ctx.font = `bold ${fontSize}px Orbitron, monospace`;
    ctx.textAlign = 'left';
    ctx.shadowColor = 'rgba(0, 212, 255, 0.8)';
    ctx.shadowBlur = 5;
    ctx.fillText('[ COMPUTE RESOURCES ]', padding, 30);
    ctx.shadowBlur = 0;
    const time = Date.now() / 1000;
    const cpuUsage = 78 + Math.sin(time * 3) * 15;
    const gpuUsage = 95 + Math.cos(time * 2.5) * 4;
    const memUsage = 62 + Math.sin(time * 1.8) * 8;
    const vramUsage = 88 + Math.cos(time * 2.2) * 10;
    const cardWidth = (width - padding * 3) / 2;
    const cardHeight = isMobile ? 70 : 90;
    drawMetricCard(padding, 60, cardWidth, cardHeight, 'CPU USAGE', `${cpuUsage.toFixed(1)}%`, '#00d4ff');
    drawMetricCard(padding * 2 + cardWidth, 60, cardWidth, cardHeight, 'GPU USAGE', `${gpuUsage.toFixed(1)}%`, '#ff00ff');
    const row2Y = isMobile ? 145 : 170;
    drawMetricCard(padding, row2Y, cardWidth, cardHeight, 'RAM', `${memUsage.toFixed(1)}%`, '#00ff88');
    drawMetricCard(padding * 2 + cardWidth, row2Y, cardWidth, cardHeight, 'VRAM', `${vramUsage.toFixed(1)}%`, '#ffaa00');
    const startY = isMobile ? 230 : 290;
    const chartHeight = isMobile ? 150 : 200;
    const chartBottom = isMobile ? height - 50 : 500;
    ctx.fillStyle = '#00d4ff';
    ctx.font = `bold ${isMobile ? 10 : 12}px Orbitron, monospace`;
    ctx.fillText('[ GPU CORES ACTIVITY ]', padding, startY);
    const cores = isMobile ? 4 : 8;
    const coreWidth = (width - padding * 2) / cores;
    for (let i = 0; i < cores; i++) {
        const activity = 50 + Math.sin(time * 3 + i * 0.5) * 40;
        const coreHeight = (activity / 100) * chartHeight;
        const x = padding + i * coreWidth + 5;
        const y = chartBottom - coreHeight;
        const gradient = ctx.createLinearGradient(x, y, x, chartBottom);
        gradient.addColorStop(0, 'rgba(255, 0, 255, 0.8)');
        gradient.addColorStop(1, 'rgba(0, 212, 255, 0.2)');
        ctx.fillStyle = gradient;
        ctx.fillRect(x, y, coreWidth - 10, coreHeight);
        ctx.strokeStyle = '#ff00ff';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, coreWidth - 10, coreHeight);
        ctx.fillStyle = '#00d4ff';
        ctx.font = `${isMobile ? 7 : 9}px Orbitron, monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(`C${i}`, x + (coreWidth - 10) / 2, chartBottom + 15);
    }
}

function drawTrainingContent(width, height) {
    const isMobile = width < 450;
    const padding = isMobile ? 10 : 20;
    const fontSize = isMobile ? 14 : 18;
    ctx.fillStyle = '#00d4ff';
    ctx.font = `bold ${fontSize}px Orbitron, monospace`;
    ctx.textAlign = 'left';
    ctx.shadowColor = 'rgba(0, 212, 255, 0.8)';
    ctx.shadowBlur = 5;
    ctx.fillText('[ AI TRAINING MODULE ]', padding, 30);
    ctx.shadowBlur = 0;
    const time = Date.now() / 1000;
    const accuracy = 94.2 + Math.sin(time * 0.5) * 2;
    const epoch = Math.floor((time % 100) / 2) + 1;
    const loss = (0.12 - epoch * 0.001).toFixed(4);
    const cardWidth = (width - padding * 3) / 2;
    const cardHeight = isMobile ? 70 : 90;
    drawMetricCard(padding, 60, cardWidth, cardHeight, 'ACCURACY', `${accuracy.toFixed(2)}%`, '#00ff88');
    drawMetricCard(padding * 2 + cardWidth, 60, cardWidth, cardHeight, 'EPOCH', `${epoch}/50`, '#00d4ff');
    const startY = isMobile ? 145 : 180;
    ctx.fillStyle = '#00d4ff';
    ctx.font = `bold ${isMobile ? 10 : 12}px Orbitron, monospace`;
    ctx.fillText('[ TRAINING METRICS ]', padding, startY);
    const metrics = [
        { name: 'LEARNING RATE', value: '0.0001', status: 'OPTIMAL' },
        { name: 'BATCH SIZE', value: '128', status: 'ACTIVE' },
        { name: 'VALIDATION LOSS', value: loss, status: 'DECREASING' },
        { name: 'GRADIENT NORM', value: '0.0234', status: 'STABLE' }
    ];
    let yPos = startY + 20;
    const metricHeight = isMobile ? 45 : 55;
    const metricSpacing = isMobile ? 53 : 63;
    metrics.forEach(metric => {
        ctx.fillStyle = 'rgba(0, 212, 255, 0.05)';
        ctx.fillRect(padding, yPos, width - padding * 2, metricHeight);
        ctx.strokeStyle = '#00d4ff';
        ctx.lineWidth = 1;
        ctx.strokeRect(padding, yPos, width - padding * 2, metricHeight);
        ctx.fillStyle = '#00d4ff';
        ctx.font = `bold ${isMobile ? 9 : 11}px Orbitron, monospace`;
        ctx.textAlign = 'left';
        ctx.fillText(metric.name, padding + 15, yPos + (isMobile ? 14 : 18));
        ctx.font = `bold ${isMobile ? 12 : 14}px Orbitron, monospace`;
        ctx.fillText(metric.value, padding + 15, yPos + (isMobile ? 32 : 38));
        ctx.fillStyle = '#00ff88';
        ctx.font = `${isMobile ? 8 : 9}px Orbitron, monospace`;
        ctx.textAlign = 'right';
        ctx.fillText(`[ ${metric.status} ]`, width - padding - 15, yPos + (isMobile ? 26 : 32));
        ctx.textAlign = 'left';
        yPos += metricSpacing;
    });
}

function drawSystemsContent(width, height) {
    const isMobile = width < 450;
    const padding = isMobile ? 10 : 20;
    const fontSize = isMobile ? 14 : 18;
    ctx.fillStyle = '#00d4ff';
    ctx.font = `bold ${fontSize}px Orbitron, monospace`;
    ctx.textAlign = 'left';
    ctx.shadowColor = 'rgba(0, 212, 255, 0.8)';
    ctx.shadowBlur = 5;
    ctx.fillText('[ SYSTEM DIAGNOSTICS ]', padding, 30);
    ctx.shadowBlur = 0;
    const time = Date.now() / 1000;
    const temperature = 45 + Math.sin(time * 0.8) * 5;
    const power = 850 + Math.cos(time * 1.2) * 50;
    const cardWidth = (width - padding * 3) / 2;
    const cardHeight = isMobile ? 70 : 90;
    drawMetricCard(padding, 60, cardWidth, cardHeight, 'TEMP', `${temperature.toFixed(1)}°C`, '#ffaa00');
    drawMetricCard(padding * 2 + cardWidth, 60, cardWidth, cardHeight, 'POWER', `${power.toFixed(0)}W`, '#00d4ff');
    const startY = isMobile ? 145 : 180;
    ctx.fillStyle = '#00d4ff';
    ctx.font = `bold ${isMobile ? 10 : 12}px Orbitron, monospace`;
    ctx.fillText('[ SUBSYSTEMS STATUS ]', padding, startY);
    const systems = [
        { icon: '▦', name: 'QUANTUM CORES', status: 'ONLINE', color: '#00ff88' },
        { icon: '◈', name: 'NEURAL ENGINE', status: 'ACTIVE', color: '#00d4ff' },
        { icon: '▣', name: 'MEMORY BANKS', status: 'OPTIMAL', color: '#00ff88' },
        { icon: '◬', name: 'SECURITY GRID', status: 'SECURED', color: '#00ff88' },
        { icon: '◉', name: 'POWER CORE', status: 'STABLE', color: '#ffaa00' }
    ];
    let yPos = startY + 20;
    const systemHeight = isMobile ? 50 : 60;
    const systemSpacing = isMobile ? 58 : 68;
    systems.forEach(system => {
        ctx.fillStyle = 'rgba(0, 212, 255, 0.05)';
        ctx.fillRect(padding, yPos, width - padding * 2, systemHeight);
        ctx.strokeStyle = system.color;
        ctx.lineWidth = 1;
        ctx.strokeRect(padding, yPos, width - padding * 2, systemHeight);
        ctx.fillStyle = system.color;
        ctx.font = `bold ${isMobile ? 14 : 18}px Orbitron, monospace`;
        ctx.fillText(system.icon, padding + 15, yPos + (isMobile ? 30 : 35));
        ctx.fillStyle = '#00d4ff';
        ctx.font = `bold ${isMobile ? 9 : 11}px Orbitron, monospace`;
        ctx.fillText(system.name, padding + (isMobile ? 40 : 45), yPos + (isMobile ? 20 : 26));
        ctx.fillStyle = system.color;
        ctx.font = `${isMobile ? 8 : 10}px Orbitron, monospace`;
        ctx.fillText(`[ ${system.status} ]`, padding + (isMobile ? 40 : 45), yPos + (isMobile ? 36 : 44));
        yPos += systemSpacing;
    });
}

function drawProtocolsContent(width, height) {
    const isMobile = width < 450;
    const padding = isMobile ? 10 : 20;
    const fontSize = isMobile ? 14 : 18;
    ctx.fillStyle = '#00d4ff';
    ctx.font = `bold ${fontSize}px Orbitron, monospace`;
    ctx.textAlign = 'left';
    ctx.shadowColor = 'rgba(0, 212, 255, 0.8)';
    ctx.shadowBlur = 5;
    ctx.fillText('[ SECURITY PROTOCOLS ]', padding, 30);
    ctx.shadowBlur = 0;
    const time = Date.now() / 1000;
    const threats = Math.floor(Math.sin(time * 0.3) * 2) + 3;
    const blocked = Math.floor((time % 1000) / 10);
    const cardWidth = (width - padding * 3) / 2;
    const cardHeight = isMobile ? 70 : 90;
    drawMetricCard(padding, 60, cardWidth, cardHeight, 'THREATS', `${threats}`, '#ff3333');
    drawMetricCard(padding * 2 + cardWidth, 60, cardWidth, cardHeight, 'BLOCKED', `${blocked}`, '#00ff88');
    const startY = isMobile ? 145 : 180;
    ctx.fillStyle = '#00d4ff';
    ctx.font = `bold ${isMobile ? 10 : 12}px Orbitron, monospace`;
    ctx.fillText('[ ACTIVE PROTOCOLS ]', padding, startY);
    const protocols = [
        { name: 'FIREWALL', level: 95, color: '#00ff88' },
        { name: 'ENCRYPTION', level: 100, color: '#00d4ff' },
        { name: 'INTRUSION DETECT', level: 88, color: '#00ff88' },
        { name: 'DATA INTEGRITY', level: 92, color: '#00d4ff' },
        { name: 'QUANTUM SHIELD', level: 78, color: '#ffaa00' }
    ];
    let yPos = startY + 20;
    const protocolHeight = isMobile ? 50 : 60;
    const protocolSpacing = isMobile ? 58 : 68;
    protocols.forEach(protocol => {
        ctx.fillStyle = 'rgba(0, 212, 255, 0.05)';
        ctx.fillRect(padding, yPos, width - padding * 2, protocolHeight);
        ctx.strokeStyle = protocol.color;
        ctx.lineWidth = 1;
        ctx.strokeRect(padding, yPos, width - padding * 2, protocolHeight);
        ctx.fillStyle = '#00d4ff';
        ctx.font = `bold ${isMobile ? 9 : 11}px Orbitron, monospace`;
        ctx.fillText(protocol.name, padding + 15, yPos + (isMobile ? 18 : 22));
        ctx.fillStyle = protocol.color;
        ctx.font = `bold ${isMobile ? 12 : 16}px Orbitron, monospace`;
        ctx.fillText(`${protocol.level}%`, padding + 15, yPos + (isMobile ? 38 : 45));
        const barStartX = isMobile ? width * 0.5 : 180;
        const barMaxWidth = width - barStartX - padding;
        const barWidth = (barMaxWidth * protocol.level) / 100;
        const gradient = ctx.createLinearGradient(barStartX, yPos, barStartX + barWidth, yPos);
        gradient.addColorStop(0, `${protocol.color}80`);
        gradient.addColorStop(1, `${protocol.color}20`);
        ctx.fillStyle = gradient;
        ctx.fillRect(barStartX, yPos + (protocolHeight - 15) / 2, barWidth, 15);
        ctx.strokeStyle = protocol.color;
        ctx.lineWidth = 1;
        ctx.strokeRect(barStartX, yPos + (protocolHeight - 15) / 2, barMaxWidth, 15);
        yPos += protocolSpacing;
    });
}

function drawMetricCard(x, y, width, height, label, value, color) {
    const isMobile = width < 150;
    const gradient = ctx.createLinearGradient(x, y, x + width, y + height);
    gradient.addColorStop(0, `${color}15`);
    gradient.addColorStop(1, `${color}05`);
    ctx.fillStyle = gradient;
    ctx.fillRect(x, y, width, height);
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, width, height);
    ctx.shadowBlur = 0;
    ctx.fillStyle = color;
    ctx.font = `${isMobile ? 8 : 10}px Orbitron, monospace`;
    ctx.textAlign = 'left';
    ctx.fillText(`[ ${label} ]`, x + (isMobile ? 8 : 15), y + (isMobile ? 18 : 25));
    ctx.font = `bold ${isMobile ? 18 : 24}px Orbitron, monospace`;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.fillText(value, x + (isMobile ? 8 : 15), y + (isMobile ? 48 : 58));
    ctx.shadowBlur = 0;
    const pulse = Math.sin(Date.now() / 500) * 0.3 + 0.7;
    ctx.fillStyle = `${color}${Math.floor(pulse * 255).toString(16).padStart(2, '0')}`;
    ctx.fillRect(x + 5, y + height - 5, 3, 3);
}

function drawNeuralConnections(width, height, time) {
    ctx.strokeStyle = 'rgba(0, 212, 255, 0.3)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
        const x1 = 50 + Math.sin(time + i) * 30;
        const y1 = 450 + i * 20;
        const x2 = width - 50 + Math.cos(time + i * 0.5) * 30;
        const y2 = 450 + i * 20;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.bezierCurveTo(x1 + (x2 - x1) * 0.3, y1 - 20, x1 + (x2 - x1) * 0.7, y2 + 20, x2, y2);
        ctx.stroke();
        const pulse = (Math.sin(time * 2 + i) + 1) / 2;
        ctx.fillStyle = `rgba(0, 212, 255, ${pulse})`;
        ctx.beginPath();
        ctx.arc(x1, y1, 3, 0, 2 * Math.PI);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x2, y2, 3, 0, 2 * Math.PI);
        ctx.fill();
    }
}

function drawTaskbar() {
    const taskbarHeight = 100;
    const taskbarY = 0;

    const gradient = ctx.createLinearGradient(0, taskbarY, 0, taskbarHeight);
    gradient.addColorStop(0, 'rgba(0, 212, 255, 0.1)');
    gradient.addColorStop(1, 'rgba(0, 10, 30, 0.95)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, taskbarY, canvas.width, taskbarHeight);

    ctx.strokeStyle = '#00d4ff';
    ctx.shadowColor = 'rgba(0, 212, 255, 0.5)';
    ctx.shadowBlur = 10;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, taskbarHeight);
    ctx.lineTo(canvas.width, taskbarHeight);
    ctx.stroke();
    ctx.shadowBlur = 0;

    taskbarButtons.forEach((button, index) => {
        const isActive = button.open;
        const isHovered = (hoverState.left.buttonIndex === index || hoverState.right.buttonIndex === index);

        if (isActive) {
            const btnGradient = ctx.createLinearGradient(button.x, button.y, button.x, button.y + button.height);
            btnGradient.addColorStop(0, 'rgba(0, 212, 255, 0.3)');
            btnGradient.addColorStop(1, 'rgba(0, 212, 255, 0.1)');
            ctx.fillStyle = btnGradient;
        } else if (isHovered) {
            ctx.fillStyle = 'rgba(0, 212, 255, 0.15)';
        } else {
            ctx.fillStyle = 'rgba(0, 212, 255, 0.05)';
        }
        ctx.fillRect(button.x, button.y, button.width, button.height);

        ctx.shadowColor = isActive ? 'rgba(0, 212, 255, 0.8)' : 'rgba(0, 212, 255, 0.3)';
        ctx.shadowBlur = isActive ? 10 : 0;
        ctx.strokeStyle = isActive ? '#00d4ff' : 'rgba(0, 212, 255, 0.5)';
        ctx.lineWidth = isActive ? 2 : 1;
        ctx.strokeRect(button.x, button.y, button.width, button.height);
        ctx.shadowBlur = 0;

        const isMobile = canvas.width < 768;
        ctx.font = isMobile ? '16px Orbitron, monospace' : '20px Orbitron, monospace';
        ctx.fillStyle = '#00d4ff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0, 212, 255, 0.8)';
        ctx.shadowBlur = 5;
        ctx.fillText(button.icon, button.x + button.width / 2, button.y + (isMobile ? 15 : 18));
        ctx.shadowBlur = 0;

        ctx.font = isMobile ? 'bold 7px Orbitron, monospace' : 'bold 9px Orbitron, monospace';
        ctx.fillText(button.title, button.x + button.width / 2, button.y + (isMobile ? 38 : 45));

        if (isHovered) {
            const progress = index === hoverState.left.buttonIndex ? hoverState.left.progress : hoverState.right.progress;
            if (progress > 0) {
                const progressWidth = button.width * progress;
                const progGradient = ctx.createLinearGradient(button.x, 0, button.x + progressWidth, 0);
                progGradient.addColorStop(0, '#00d4ff');
                progGradient.addColorStop(1, '#00ff88');
                ctx.fillStyle = progGradient;
                ctx.shadowColor = 'rgba(0, 212, 255, 0.8)';
                ctx.shadowBlur = 5;
                ctx.fillRect(button.x, button.y + button.height - 3, progressWidth, 3);
                ctx.shadowBlur = 0;
            }
        }
    });
}

function detectPinch(landmarks) {
    const thumbTip = landmarks[4];
    const thumbBase = landmarks[2];
    const indexTip = landmarks[8];
    const indexBase = landmarks[5];
    const distance = Math.sqrt(Math.pow(thumbTip.x - indexTip.x, 2) + Math.pow(thumbTip.y - indexTip.y, 2));
    const thumbExtended = Math.sqrt(Math.pow(thumbTip.x - thumbBase.x, 2) + Math.pow(thumbTip.y - thumbBase.y, 2)) > 0.08;
    const indexExtended = (indexBase.y - indexTip.y) > 0.04;
    return distance < 0.06 && thumbExtended && indexExtended;
}

function detectIndexPointing(landmarks) {
    const indexTip = landmarks[8];
    const indexBase = landmarks[5];
    const indexExtended = (indexBase.y - indexTip.y) > 0.05;
    const middleClosed = (landmarks[9].y - landmarks[12].y) < 0.05;
    const ringClosed = (landmarks[13].y - landmarks[16].y) < 0.05;
    const pinkyClosed = (landmarks[17].y - landmarks[20].y) < 0.05;
    return indexExtended && middleClosed && ringClosed && pinkyClosed;
}

function detectMiddleFinger(landmarks) {
    const middleTip = landmarks[12];
    const middleBase = landmarks[9];
    const middleExtended = (middleBase.y - middleTip.y) > 0.08;
    const indexClosed = (landmarks[5].y - landmarks[8].y) < 0.05;
    const ringClosed = (landmarks[13].y - landmarks[16].y) < 0.05;
    const pinkyClosed = (landmarks[17].y - landmarks[20].y) < 0.05;
    return middleExtended && indexClosed && ringClosed && pinkyClosed;
}

function detectMetal(landmarks) {
    const wrist = landmarks[0];
    
    // Fonction utilitaire pour la distance euclidienne 3D
    const getDist = (p1, p2) => {
        return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2) + Math.pow(p1.z - p2.z, 2));
    };

    // Pointes
    const indexTip = landmarks[8];
    const middleTip = landmarks[12];
    const ringTip = landmarks[16];
    const pinkyTip = landmarks[20];
    
    // Articulations intermédiaires (PIP)
    const indexPip = landmarks[6];
    const pinkyPip = landmarks[18];
    
    // Bases des doigts (MCP)
    const indexBase = landmarks[5];
    const middleBase = landmarks[9];
    const ringBase = landmarks[13];
    const pinkyBase = landmarks[17];

    // 1. STRICTEMENT TENDUS : La pointe doit être nettement plus loin du poignet que l'articulation du milieu
    // On utilise un ratio de 1.2 pour s'assurer que le doigt est bien droit
    const isIndexStraight = getDist(indexTip, wrist) > getDist(indexPip, wrist) * 1.15;
    const isPinkyStraight = getDist(pinkyTip, wrist) > getDist(pinkyPip, wrist) * 1.15;

    // 2. STRICTEMENT PLIÉS : La pointe doit être plus proche du poignet que la base du doigt
    const isMiddleClosed = getDist(middleTip, wrist) < getDist(middleBase, wrist);
    const isRingClosed = getDist(ringTip, wrist) < getDist(ringBase, wrist);
    
    // 3. ÉCARTEMENT : L'index et le petit doigt doivent être bien séparés (forme de V)
    const isSpread = getDist(indexTip, pinkyTip) > getDist(indexBase, pinkyBase) * 1.3;

    // 4. ALIGNEMENT (Optionnel mais aide) : L'index et le petit doigt ne doivent pas être pliés vers la paume
    // (Déjà couvert par le ratio de distance au poignet)

    return isIndexStraight && isPinkyStraight && isMiddleClosed && isRingClosed && isSpread;
}

function drawIndexCircle(x, y, color, hoverState, isHoveringHeader = false) {
    const radius = INDEX_CIRCLE_RADIUS;

    ctx.globalAlpha = 0.2;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, `${color}80`);
    gradient.addColorStop(1, `${color}20`);
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.globalAlpha = 1.0;

    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();

    if (isHoveringHeader) {
        const s = radius * 0.8;
        ctx.rect(x - s, y - s, s * 2, s * 2);
        ctx.stroke();

        ctx.font = '10px Orbitron, monospace';
        ctx.fillStyle = color;
        ctx.fillText("GRAB", x + radius + 5, y);
    } else {
        ctx.arc(x, y, radius, 0, 2 * Math.PI);
        ctx.stroke();
    }

    ctx.shadowBlur = 0;

    if (hoverState.progress > 0) {
        ctx.strokeStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 15;
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        const startAngle = -Math.PI / 2;
        const endAngle = startAngle + (2 * Math.PI * hoverState.progress);
        ctx.beginPath();
        ctx.arc(x, y, radius + 5, startAngle, endAngle);
        ctx.stroke();
        ctx.shadowBlur = 0;
    }
}

function drawPinchCircle(x, y, color, hoverState) {
    const size = INDEX_CIRCLE_RADIUS * 0.8;

    ctx.globalAlpha = 0.4;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, size * 1.5);
    gradient.addColorStop(0, `${color}CC`);
    gradient.addColorStop(1, `${color}00`);
    ctx.fillStyle = gradient;

    ctx.beginPath();
    ctx.rect(x - size, y - size, size * 2, size * 2);
    ctx.fill();
    ctx.globalAlpha = 1.0;

    ctx.shadowColor = color;
    ctx.shadowBlur = 20;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;

    ctx.beginPath();
    ctx.rect(x - size, y - size, size * 2, size * 2);
    ctx.stroke();

    ctx.fillStyle = '#fff';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.rect(x - 3, y - 3, 6, 6);
    ctx.fill();
    ctx.shadowBlur = 0;

    if (hoverState.progress > 0) {
        ctx.strokeStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 20;
        ctx.lineWidth = 4;
        const pSize = size + 5;
        ctx.beginPath();
        ctx.rect(x - pSize, y - pSize, pSize * 2, pSize * 2);
        ctx.stroke();
    }
}

canvas.addEventListener('mousemove', (e) => {
    if (isTouchDevice) return;
    const rect = canvas.getBoundingClientRect();
    mouseState.x = e.clientX - rect.left;
    mouseState.y = e.clientY - rect.top;
});
canvas.addEventListener('mousedown', (e) => {
    if (isTouchDevice) return;
    mouseState.isDown = true;
});
canvas.addEventListener('mouseup', (e) => {
    if (isTouchDevice) return;
    mouseState.isDown = false;

    if (!mouseState.dragging) {
        let clicked = false;
        for (let i = 0; i < closeButtons.length; i++) {
            if (isPointInCloseButton(mouseState.x, mouseState.y, i)) {
                handleCloseButtonClick(i);
                clicked = true;
                break;
            }
        }

        if (!clicked) {
            for (let i = 0; i < taskbarButtons.length; i++) {
                if (isPointInTaskbarButton(mouseState.x, mouseState.y, i)) {
                    handleTabClick(i);
                    break;
                }
            }
        }
    } else {
        const tabIndex = mouseState.tabIndex;
        if (tabIndex !== -1 && tabs[tabIndex].open) {
            tabs[tabIndex].bouncing = true;
            tabs[tabIndex].bounceFrame = 0;
        }
        mouseState.dragging = false;
        mouseState.tabIndex = -1;
    }
});
canvas.addEventListener('touchstart', (e) => {
    isTouchDevice = true;
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches[0];
    mouseState.x = touch.clientX - rect.left;
    mouseState.y = touch.clientY - rect.top;
    mouseState.isDown = true;
    let clicked = false;
    for (let i = 0; i < closeButtons.length; i++) {
        if (isPointInCloseButton(mouseState.x, mouseState.y, i)) {
            handleCloseButtonClick(i);
            clicked = true;
            break;
        }
    }
    if (!clicked) {
        for (let i = 0; i < taskbarButtons.length; i++) {
            if (isPointInTaskbarButton(mouseState.x, mouseState.y, i)) {
                handleTabClick(i);
                clicked = true;
                break;
            }
        }
    }
});
canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches[0];
    mouseState.x = touch.clientX - rect.left;
    mouseState.y = touch.clientY - rect.top;
});
canvas.addEventListener('touchend', (e) => {
    e.preventDefault();
    mouseState.isDown = false;
    if (mouseState.dragging) {
        const tabIndex = mouseState.tabIndex;
        if (tabIndex !== -1 && tabs[tabIndex].open) {
            tabs[tabIndex].bouncing = true;
            tabs[tabIndex].bounceFrame = 0;
        }
        mouseState.dragging = false;
        mouseState.tabIndex = -1;
    }
});

// --- INTRO ET TUTORIEL ---
const introLayer = document.getElementById('intro-layer');
const transitionLayer = document.getElementById('transition-layer');
const immersiveLoader = document.getElementById('immersive-loader');
const tutorialModal = document.getElementById('tutorial-modal');
const percentageEl = document.querySelector('#immersive-loader .percentage');
const btnNext = document.getElementById('btn-next');
const btnStart = document.getElementById('btn-start');
const tutoImage = document.getElementById('tuto-image');
const tutoTitle = document.getElementById('tuto-title');
const tutoDesc = document.getElementById('tuto-desc');
const dots = document.querySelectorAll('.dot');

let cameraInitialized = false;

const tutorialSteps = [
    {
        title: "ACTIVATION CAMÉRA",
        desc: "Initialisation du flux optique en cours. Veuillez autoriser l'accès à la caméra dans votre navigateur pour calibrer les capteurs.",
        img: "tuto/tuto_step_1-zoom.png"
    },
    {
        title: "SUIVI DES MAINS",
        desc: "Pointez et levez votre index simplement pour déplacer le curseur à l'écran. Le système détecte votre squelette en temps réel.",
        img: ""
    },
    {
        title: "INTERACTION",
        desc: "Pour cliquer, maintenez votre curseur au-dessus d'un élément (bouton ou croix) pendant 2 secondes. La jauge circulaire confirmera l'action.",
        img: ""
    },
    {
        title: "MANIPULATION AI",
        desc: "Pincez le pouce et l'index pour saisir les fenêtres et les déplacer. Votre interface neuronale est désormais prête pour l'initialisation.",
        img: ""
    }
];

let currentStep = 0;

function startLoadingSequence() {
    let progress = 0;
    const interval = setInterval(() => {
        progress += Math.floor(Math.random() * 5) + 1;
        if (progress > 100) progress = 100;
        percentageEl.textContent = `${progress}%`;

        if (progress === 100) {
            clearInterval(interval);
            setTimeout(showTutorial, 500);
        }
    }, 50);
}

function showTutorial() {
    immersiveLoader.classList.add('hidden');
    tutorialModal.classList.remove('hidden');
    setTimeout(() => {
        tutorialModal.classList.add('visible');
    }, 50);
    updateTutorialContent();
    initializeCameraSystem();
}

function updateTutorialContent() {
    const step = tutorialSteps[currentStep];

    tutoTitle.textContent = step.title;
    tutoDesc.textContent = step.desc;

    if (step.img && step.img !== "") {
        tutoImage.src = step.img;
    } else {
        tutoImage.src = "https://placehold.co/300x200/001420/00d4ff?text=VISUAL+DATA+MISSING";
    }

    dots.forEach((dot, index) => {
        dot.classList.toggle('active', index === currentStep);
    });

    if (currentStep === tutorialSteps.length - 1) {
        btnNext.classList.add('hidden');
        btnStart.classList.remove('hidden');
    } else {
        btnNext.classList.remove('hidden');
        btnStart.classList.add('hidden');
        
        // Disable btnNext on first step if camera not initialized
        if (currentStep === 0) {
            btnNext.disabled = !cameraInitialized;
        } else {
            btnNext.disabled = false;
        }
    }
}

async function initializeCameraSystem() {
    if (cameraInitialized) return;

    try {
        const camera = new Camera(videoElement, {
            onFrame: async () => {
                await hands_detector.send({ image: videoElement });
            },
            width: 1280,
            height: 720
        });

        await camera.start();
        cameraInitialized = true;
        console.log('H.A.N.D.S. Vision Systems Pre-loaded');
        
        // Enable next button if we are on the first step
        if (currentStep === 0) {
            btnNext.disabled = false;
        }
    } catch (error) {
        console.error('Camera Access Denied', error);
        alert("Erreur critique : L'accès caméra est requis. Veuillez recharger la page et autoriser l'accès.");
    }
}

btnNext.addEventListener('click', () => {
    if (!cameraInitialized && currentStep === 0) return;
    
    if (currentStep < tutorialSteps.length - 1) {
        currentStep++;
        updateTutorialContent();
    }
});

btnStart.addEventListener('click', async () => {
    if (!cameraInitialized) {
        initializeCameraSystem();
    }

    introLayer.style.opacity = '0';
    setTimeout(() => {
        introLayer.style.display = 'none';
    }, 500);

    transitionLayer.classList.add('active');
    transitionLayer.classList.remove('fade-out');

    setTimeout(() => {
        transitionLayer.classList.add('fade-out');
        setTimeout(() => {
            transitionLayer.classList.remove('active');
            transitionLayer.style.display = 'none';
        }, 800);

    }, TRANSITION_DURATION);
});

window.addEventListener('load', startLoadingSequence);
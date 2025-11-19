const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const videoElement = document.getElementById('videoElement');
const loadingElement = document.getElementById('loading');

const handCountElement = document.getElementById('handCount');
const leftHandElement = document.getElementById('leftHand');
const rightHandElement = document.getElementById('rightHand');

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

const CIRCLE_RADIUS = 50;
const INDEX_CIRCLE_RADIUS = 25;
const HOVER_DURATION = 3000;

let tabs = [
    { id: 'neural', title: 'NEURAL NET', icon: '◉', open: true, x: 0, y: 0, scale: 1, bouncing: false, bounceFrame: 0 },
    { id: 'compute', title: 'COMPUTE', icon: '▣', open: false, x: 0, y: 0, scale: 1, bouncing: false, bounceFrame: 0 },
    { id: 'training', title: 'TRAINING', icon: '◈', open: false, x: 0, y: 0, scale: 1, bouncing: false, bounceFrame: 0 },
    { id: 'systems', title: 'SYSTEMS', icon: '▦', open: false, x: 0, y: 0, scale: 1, bouncing: false, bounceFrame: 0 },
    { id: 'protocols', title: 'PROTOCOLS', icon: '◬', open: false, x: 0, y: 0, scale: 1, bouncing: false, bounceFrame: 0 }
];

let taskbarButtons = [];
let closeButtons = [];

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    calculateTaskbarButtons();
}

function calculateTaskbarButtons() {
    const taskbarHeight = 80;
    const buttonWidth = 150;
    const buttonHeight = 60;
    const spacing = 20;
    const totalWidth = tabs.length * buttonWidth + (tabs.length - 1) * spacing;
    const startX = (canvas.width - totalWidth) / 2;
    const buttonY = 10;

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

hands_detector.onResults(onResults);

function onResults(results) {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawInterface();

    hands.left = null;
    hands.right = null;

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

            const isFist = detectFist(landmarks);
            const isMiddleFinger = detectMiddleFinger(landmarks);
            const isPinching = detectPinch(landmarks);
            const handSide = isLeft ? 'left' : 'right';
            const pinchX = indexX;
            const pinchY = indexY;

            let isHoveringButton = false;
            let hoveredButtonIndex = -1;
            let isHoveringCloseButton = false;
            let hoveredCloseButtonIndex = -1;

            if (!isPinching) {
                const isIndexPointing = detectIndexPointing(landmarks);
                if (isIndexPointing) {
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

                drawIndexCircle(indexX, indexY, color, { progress });
            }
        }

        leftHandElement.textContent = hands.left
            ? `ACTIVE [${Math.round(hands.left.x)}, ${Math.round(hands.left.y)}]`
            : 'OFFLINE';
        rightHandElement.textContent = hands.right
            ? `ACTIVE [${Math.round(hands.right.x)}, ${Math.round(hands.right.y)}]`
            : 'OFFLINE';

        updateMiddleFingerAlert();
    } else {
        handCountElement.textContent = '0';
        leftHandElement.textContent = 'OFFLINE';
        rightHandElement.textContent = 'OFFLINE';

        hoverState.left.hovering = false;
        hoverState.left.progress = 0;
        hoverState.right.hovering = false;
        hoverState.right.progress = 0;

        updateMiddleFingerAlert();
    }
}

function updateMiddleFingerAlert() {
    const leftMiddle = hands.left?.isMiddleFinger || false;
    const rightMiddle = hands.right?.isMiddleFinger || false;
    const alertElement = document.getElementById('middleFingerAlert');

    if (leftMiddle || rightMiddle) {
        alertElement.textContent = "[ GESTURE DETECTED ]";
        alertElement.style.display = 'block';
    } else {
        alertElement.style.display = 'none';
    }
}

function detectFist(landmarks) {
    const palmBase = landmarks[0];

    const fingerTips = [
        landmarks[8],
        landmarks[12],
        landmarks[16],
        landmarks[20]
    ];

    const fingerBases = [
        landmarks[5],
        landmarks[9],
        landmarks[13],
        landmarks[17]
    ];

    let closedFingers = 0;
    for (let i = 0; i < 4; i++) {
        const tipToBase = Math.sqrt(
            Math.pow(fingerTips[i].x - fingerBases[i].x, 2) +
            Math.pow(fingerTips[i].y - fingerBases[i].y, 2)
        );

        if (tipToBase < 0.1) {
            closedFingers++;
        }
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
    return x >= button.x - margin &&
           x <= button.x + button.width + margin &&
           y >= button.y - margin &&
           y <= button.y + button.height + margin;
}

function isPointInCloseButton(x, y, index) {
    if (index >= closeButtons.length) return false;
    const button = closeButtons[index];
    const margin = INDEX_CIRCLE_RADIUS;
    return x >= button.x - margin &&
           x <= button.x + button.size + margin &&
           y >= button.y - margin &&
           y <= button.y + button.size + margin;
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
        for (let i = 0; i < tabs.length; i++) {
            if (!tabs[i].open) continue;

            const tabWidth = 500;
            const tabHeight = 40;

            if (pinchX >= tabs[i].x && pinchX <= tabs[i].x + tabWidth &&
                pinchY >= tabs[i].y && pinchY <= tabs[i].y + tabHeight) {

                state.dragging = true;
                state.tabIndex = i;
                state.offsetX = pinchX - tabs[i].x;
                state.offsetY = pinchY - tabs[i].y;
                tabs[i].scale = 1.05;
                break;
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
    const padding = 40;
    const tabWidth = 500;
    const tabHeight = 600;
    let offsetX = padding;
    let offsetY = 120;
    let count = 0;

    closeButtons = [];

    tabs.forEach((tab, index) => {
        if (!tab.open) return;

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

        const scale = tab.scale;
        const scaledWidth = tabWidth * scale;
        const scaledHeight = tabHeight * scale;
        const scaleOffsetX = (tabWidth - scaledWidth) / 2;
        const scaleOffsetY = (tabHeight - scaledHeight) / 2;

        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);

        const gradient = ctx.createLinearGradient(0, 0, tabWidth, tabHeight);
        gradient.addColorStop(0, 'rgba(0, 212, 255, 0.05)');
        gradient.addColorStop(1, 'rgba(0, 100, 150, 0.05)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, tabWidth, tabHeight);

        ctx.shadowColor = 'rgba(0, 212, 255, 0.5)';
        ctx.shadowBlur = 15;
        ctx.strokeStyle = '#00d4ff';
        ctx.lineWidth = 2;
        ctx.strokeRect(0, 0, tabWidth, tabHeight);
        ctx.shadowBlur = 0;

        const headerGradient = ctx.createLinearGradient(0, 0, 0, 40);
        headerGradient.addColorStop(0, 'rgba(0, 212, 255, 0.2)');
        headerGradient.addColorStop(1, 'rgba(0, 212, 255, 0.05)');
        ctx.fillStyle = headerGradient;
        ctx.fillRect(0, 0, tabWidth, 40);

        ctx.strokeStyle = '#00d4ff';
        ctx.lineWidth = 1;
        ctx.strokeRect(0, 0, tabWidth, 40);

        ctx.fillStyle = '#00d4ff';
        ctx.font = 'bold 14px Orbitron, monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0, 212, 255, 0.8)';
        ctx.shadowBlur = 5;
        ctx.fillText(`${tab.icon} ${tab.title}`, 15, 20);
        ctx.shadowBlur = 0;

        ctx.restore();

        const closeButtonX = x + (tabWidth - 45) * scale;
        const closeButtonY = y + 8 * scale;
        const closeButtonSize = 30 * scale;

        closeButtons.push({
            x: closeButtonX,
            y: closeButtonY,
            size: closeButtonSize,
            tabIndex: index
        });

        drawCloseButton(closeButtonX, closeButtonY, closeButtonSize, closeButtons.length - 1);

        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        drawTabContent(tab.id, 0, 50, tabWidth, tabHeight - 50);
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
        case 'neural':
            drawNeuralNetContent(width, height);
            break;
        case 'compute':
            drawComputeContent(width, height);
            break;
        case 'training':
            drawTrainingContent(width, height);
            break;
        case 'systems':
            drawSystemsContent(width, height);
            break;
        case 'protocols':
            drawProtocolsContent(width, height);
            break;
    }

    ctx.restore();
}

function drawNeuralNetContent(width, height) {
    ctx.fillStyle = '#00d4ff';
    ctx.font = 'bold 18px Orbitron, monospace';
    ctx.textAlign = 'left';
    ctx.shadowColor = 'rgba(0, 212, 255, 0.8)';
    ctx.shadowBlur = 5;
    ctx.fillText('[ NEURAL NETWORK STATUS ]', 20, 30);
    ctx.shadowBlur = 0;

    const time = Date.now() / 1000;
    const neuralActivity = 85 + Math.sin(time * 2) * 10;
    const processingPower = 92 + Math.cos(time * 1.5) * 5;

    drawMetricCard(20, 60, 220, 90, 'NEURAL ACTIVITY', `${neuralActivity.toFixed(1)}%`, '#00d4ff');
    drawMetricCard(260, 60, 220, 90, 'PROCESSING', `${processingPower.toFixed(1)}%`, '#00ff88');

    ctx.fillStyle = '#00d4ff';
    ctx.font = 'bold 12px Orbitron, monospace';
    ctx.fillText('[ LAYER DISTRIBUTION ]', 20, 180);

    const layers = [
        { name: 'INPUT', neurons: 784, color: '#00d4ff' },
        { name: 'HIDDEN-1', neurons: 512, color: '#0088ff' },
        { name: 'HIDDEN-2', neurons: 256, color: '#0066ff' },
        { name: 'OUTPUT', neurons: 10, color: '#0044ff' }
    ];

    let yPos = 200;
    layers.forEach(layer => {
        ctx.fillStyle = 'rgba(0, 212, 255, 0.05)';
        ctx.fillRect(20, yPos, width - 40, 50);
        ctx.strokeStyle = layer.color;
        ctx.lineWidth = 1;
        ctx.strokeRect(20, yPos, width - 40, 50);

        ctx.fillStyle = layer.color;
        ctx.font = 'bold 11px Orbitron, monospace';
        ctx.fillText(layer.name, 35, yPos + 20);

        ctx.font = '10px Orbitron, monospace';
        ctx.fillStyle = '#00d4ff';
        ctx.fillText(`${layer.neurons} NEURONS`, 35, yPos + 38);

        const barWidth = ((width - 100) * layer.neurons) / 784;
        const gradient = ctx.createLinearGradient(200, yPos, 200 + barWidth, yPos);
        gradient.addColorStop(0, 'rgba(0, 212, 255, 0.6)');
        gradient.addColorStop(1, 'rgba(0, 212, 255, 0.1)');
        ctx.fillStyle = gradient;
        ctx.fillRect(200, yPos + 15, barWidth, 20);

        yPos += 60;
    });

    drawNeuralConnections(width, height, time);
}

function drawComputeContent(width, height) {
    ctx.fillStyle = '#00d4ff';
    ctx.font = 'bold 18px Orbitron, monospace';
    ctx.shadowColor = 'rgba(0, 212, 255, 0.8)';
    ctx.shadowBlur = 5;
    ctx.fillText('[ COMPUTE RESOURCES ]', 20, 30);
    ctx.shadowBlur = 0;

    const time = Date.now() / 1000;
    const cpuUsage = 78 + Math.sin(time * 3) * 15;
    const gpuUsage = 95 + Math.cos(time * 2.5) * 4;
    const memUsage = 62 + Math.sin(time * 1.8) * 8;
    const vramUsage = 88 + Math.cos(time * 2.2) * 10;

    drawMetricCard(20, 60, 220, 90, 'CPU USAGE', `${cpuUsage.toFixed(1)}%`, '#00d4ff');
    drawMetricCard(260, 60, 220, 90, 'GPU USAGE', `${gpuUsage.toFixed(1)}%`, '#ff00ff');

    drawMetricCard(20, 170, 220, 90, 'RAM', `${memUsage.toFixed(1)}%`, '#00ff88');
    drawMetricCard(260, 170, 220, 90, 'VRAM', `${vramUsage.toFixed(1)}%`, '#ffaa00');

    ctx.fillStyle = '#00d4ff';
    ctx.font = 'bold 12px Orbitron, monospace';
    ctx.fillText('[ GPU CORES ACTIVITY ]', 20, 290);

    const cores = 8;
    const coreWidth = (width - 60) / cores;
    for (let i = 0; i < cores; i++) {
        const activity = 50 + Math.sin(time * 3 + i * 0.5) * 40;
        const coreHeight = (activity / 100) * 200;
        const x = 20 + i * coreWidth + 5;
        const y = 500 - coreHeight;

        const gradient = ctx.createLinearGradient(x, y, x, 500);
        gradient.addColorStop(0, 'rgba(255, 0, 255, 0.8)');
        gradient.addColorStop(1, 'rgba(0, 212, 255, 0.2)');
        ctx.fillStyle = gradient;
        ctx.fillRect(x, y, coreWidth - 10, coreHeight);

        ctx.strokeStyle = '#ff00ff';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, coreWidth - 10, coreHeight);

        ctx.fillStyle = '#00d4ff';
        ctx.font = '9px Orbitron, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`C${i}`, x + (coreWidth - 10) / 2, 520);
    }
}

function drawTrainingContent(width, height) {
    ctx.fillStyle = '#00d4ff';
    ctx.font = 'bold 18px Orbitron, monospace';
    ctx.shadowColor = 'rgba(0, 212, 255, 0.8)';
    ctx.shadowBlur = 5;
    ctx.fillText('[ AI TRAINING MODULE ]', 20, 30);
    ctx.shadowBlur = 0;

    const time = Date.now() / 1000;
    const accuracy = 94.2 + Math.sin(time * 0.5) * 2;
    const epoch = Math.floor((time % 100) / 2) + 1;
    const loss = (0.12 - epoch * 0.001).toFixed(4);

    drawMetricCard(20, 60, 220, 90, 'ACCURACY', `${accuracy.toFixed(2)}%`, '#00ff88');
    drawMetricCard(260, 60, 220, 90, 'EPOCH', `${epoch}/50`, '#00d4ff');

    ctx.fillStyle = '#00d4ff';
    ctx.font = 'bold 12px Orbitron, monospace';
    ctx.fillText('[ TRAINING METRICS ]', 20, 180);

    const metrics = [
        { name: 'LEARNING RATE', value: '0.0001', status: 'OPTIMAL' },
        { name: 'BATCH SIZE', value: '128', status: 'ACTIVE' },
        { name: 'VALIDATION LOSS', value: loss, status: 'DECREASING' },
        { name: 'GRADIENT NORM', value: '0.0234', status: 'STABLE' }
    ];

    let yPos = 200;
    metrics.forEach(metric => {
        ctx.fillStyle = 'rgba(0, 212, 255, 0.05)';
        ctx.fillRect(20, yPos, width - 40, 60);
        ctx.strokeStyle = '#00d4ff';
        ctx.lineWidth = 1;
        ctx.strokeRect(20, yPos, width - 40, 60);

        ctx.fillStyle = '#00d4ff';
        ctx.font = 'bold 11px Orbitron, monospace';
        ctx.fillText(metric.name, 35, yPos + 20);

        ctx.font = 'bold 14px Orbitron, monospace';
        ctx.fillText(metric.value, 35, yPos + 42);

        ctx.fillStyle = '#00ff88';
        ctx.font = '9px Orbitron, monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`[ ${metric.status} ]`, width - 55, yPos + 35);
        ctx.textAlign = 'left';

        yPos += 70;
    });
}

function drawSystemsContent(width, height) {
    ctx.fillStyle = '#00d4ff';
    ctx.font = 'bold 18px Orbitron, monospace';
    ctx.shadowColor = 'rgba(0, 212, 255, 0.8)';
    ctx.shadowBlur = 5;
    ctx.fillText('[ SYSTEM DIAGNOSTICS ]', 20, 30);
    ctx.shadowBlur = 0;

    const time = Date.now() / 1000;
    const temperature = 45 + Math.sin(time * 0.8) * 5;
    const power = 850 + Math.cos(time * 1.2) * 50;

    drawMetricCard(20, 60, 220, 90, 'TEMP', `${temperature.toFixed(1)}°C`, '#ffaa00');
    drawMetricCard(260, 60, 220, 90, 'POWER', `${power.toFixed(0)}W`, '#00d4ff');

    ctx.fillStyle = '#00d4ff';
    ctx.font = 'bold 12px Orbitron, monospace';
    ctx.fillText('[ SUBSYSTEMS STATUS ]', 20, 180);

    const systems = [
        { icon: '▦', name: 'QUANTUM CORES', status: 'ONLINE', color: '#00ff88' },
        { icon: '◈', name: 'NEURAL ENGINE', status: 'ACTIVE', color: '#00d4ff' },
        { icon: '▣', name: 'MEMORY BANKS', status: 'OPTIMAL', color: '#00ff88' },
        { icon: '◬', name: 'SECURITY GRID', status: 'SECURED', color: '#00ff88' },
        { icon: '◉', name: 'POWER CORE', status: 'STABLE', color: '#ffaa00' }
    ];

    let yPos = 200;
    systems.forEach(system => {
        ctx.fillStyle = 'rgba(0, 212, 255, 0.05)';
        ctx.fillRect(20, yPos, width - 40, 70);
        ctx.strokeStyle = system.color;
        ctx.lineWidth = 1;
        ctx.strokeRect(20, yPos, width - 40, 70);

        ctx.fillStyle = system.color;
        ctx.font = 'bold 20px Orbitron, monospace';
        ctx.fillText(system.icon, 35, yPos + 40);

        ctx.fillStyle = '#00d4ff';
        ctx.font = 'bold 11px Orbitron, monospace';
        ctx.fillText(system.name, 70, yPos + 30);

        ctx.fillStyle = system.color;
        ctx.font = '10px Orbitron, monospace';
        ctx.fillText(`[ ${system.status} ]`, 70, yPos + 48);

        yPos += 80;
    });
}

function drawProtocolsContent(width, height) {
    ctx.fillStyle = '#00d4ff';
    ctx.font = 'bold 18px Orbitron, monospace';
    ctx.shadowColor = 'rgba(0, 212, 255, 0.8)';
    ctx.shadowBlur = 5;
    ctx.fillText('[ SECURITY PROTOCOLS ]', 20, 30);
    ctx.shadowBlur = 0;

    const time = Date.now() / 1000;
    const threats = Math.floor(Math.sin(time * 0.3) * 2) + 3;
    const blocked = Math.floor((time % 1000) / 10);

    drawMetricCard(20, 60, 220, 90, 'THREATS', `${threats}`, '#ff3333');
    drawMetricCard(260, 60, 220, 90, 'BLOCKED', `${blocked}`, '#00ff88');

    ctx.fillStyle = '#00d4ff';
    ctx.font = 'bold 12px Orbitron, monospace';
    ctx.fillText('[ ACTIVE PROTOCOLS ]', 20, 180);

    const protocols = [
        { name: 'FIREWALL', level: 95, color: '#00ff88' },
        { name: 'ENCRYPTION', level: 100, color: '#00d4ff' },
        { name: 'INTRUSION DETECT', level: 88, color: '#00ff88' },
        { name: 'DATA INTEGRITY', level: 92, color: '#00d4ff' },
        { name: 'QUANTUM SHIELD', level: 78, color: '#ffaa00' }
    ];

    let yPos = 200;
    protocols.forEach(protocol => {
        ctx.fillStyle = 'rgba(0, 212, 255, 0.05)';
        ctx.fillRect(20, yPos, width - 40, 70);
        ctx.strokeStyle = protocol.color;
        ctx.lineWidth = 1;
        ctx.strokeRect(20, yPos, width - 40, 70);

        ctx.fillStyle = '#00d4ff';
        ctx.font = 'bold 11px Orbitron, monospace';
        ctx.fillText(protocol.name, 35, yPos + 25);

        ctx.fillStyle = protocol.color;
        ctx.font = 'bold 16px Orbitron, monospace';
        ctx.fillText(`${protocol.level}%`, 35, yPos + 50);

        const barWidth = ((width - 120) * protocol.level) / 100;
        const gradient = ctx.createLinearGradient(180, yPos, 180 + barWidth, yPos);
        gradient.addColorStop(0, `${protocol.color}80`);
        gradient.addColorStop(1, `${protocol.color}20`);
        ctx.fillStyle = gradient;
        ctx.fillRect(180, yPos + 30, barWidth, 15);

        ctx.strokeStyle = protocol.color;
        ctx.lineWidth = 1;
        ctx.strokeRect(180, yPos + 30, width - 220, 15);

        yPos += 80;
    });
}

function drawMetricCard(x, y, width, height, label, value, color) {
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
    ctx.font = '10px Orbitron, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`[ ${label} ]`, x + 15, y + 25);

    ctx.font = 'bold 24px Orbitron, monospace';
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.fillText(value, x + 15, y + 58);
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
        ctx.bezierCurveTo(
            x1 + (x2 - x1) * 0.3, y1 - 20,
            x1 + (x2 - x1) * 0.7, y2 + 20,
            x2, y2
        );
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
    const taskbarHeight = 80;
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

        ctx.font = '20px Orbitron, monospace';
        ctx.fillStyle = '#00d4ff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0, 212, 255, 0.8)';
        ctx.shadowBlur = 5;
        ctx.fillText(button.icon, button.x + button.width / 2, button.y + 18);
        ctx.shadowBlur = 0;

        ctx.font = 'bold 9px Orbitron, monospace';
        ctx.fillText(button.title, button.x + button.width / 2, button.y + 45);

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

    const distance = Math.sqrt(
        Math.pow(thumbTip.x - indexTip.x, 2) +
        Math.pow(thumbTip.y - indexTip.y, 2)
    );

    const thumbExtended = Math.sqrt(
        Math.pow(thumbTip.x - thumbBase.x, 2) +
        Math.pow(thumbTip.y - thumbBase.y, 2)
    ) > 0.08;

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

function drawIndexCircle(x, y, color, hoverState) {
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
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.stroke();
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
    const radius = INDEX_CIRCLE_RADIUS * 1.3;

    ctx.globalAlpha = 0.3;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, `${color}AA`);
    gradient.addColorStop(1, `${color}20`);
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.globalAlpha = 1.0;

    ctx.shadowColor = color;
    ctx.shadowBlur = 15;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, radius - 3, 0, 2 * Math.PI);
    ctx.stroke();

    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.globalAlpha = 1.0;
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, 2 * Math.PI);
    ctx.fill();
    ctx.shadowBlur = 0;

    if (hoverState.progress > 0) {
        ctx.strokeStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 20;
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        const startAngle = -Math.PI / 2;
        const endAngle = startAngle + (2 * Math.PI * hoverState.progress);
        ctx.beginPath();
        ctx.arc(x, y, radius + 6, startAngle, endAngle);
        ctx.stroke();
        ctx.shadowBlur = 0;
    }
}

function drawHandLandmarks(landmarks, color) {
    const connections = [
        [0, 1], [1, 2], [2, 3], [3, 4],
        [0, 5], [5, 6], [6, 7], [7, 8],
        [0, 9], [9, 10], [10, 11], [11, 12],
        [0, 13], [13, 14], [14, 15], [15, 16],
        [0, 17], [17, 18], [18, 19], [19, 20],
        [5, 9], [9, 13], [13, 17]
    ];

    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.5;

    for (const [start, end] of connections) {
        const startPoint = landmarks[start];
        const endPoint = landmarks[end];

        ctx.beginPath();
        ctx.moveTo(canvas.width - (startPoint.x * canvas.width), startPoint.y * canvas.height);
        ctx.lineTo(canvas.width - (endPoint.x * canvas.width), endPoint.y * canvas.height);
        ctx.stroke();
    }

    ctx.globalAlpha = 1.0;

    for (const landmark of landmarks) {
        const x = canvas.width - (landmark.x * canvas.width);
        const y = landmark.y * canvas.height;

        ctx.beginPath();
        ctx.arc(x, y, 3, 0, 2 * Math.PI);
        ctx.fillStyle = color;
        ctx.fill();
    }
}

const camera = new Camera(videoElement, {
    onFrame: async () => {
        await hands_detector.send({ image: videoElement });
    },
    width: 1280,
    height: 720
});

camera.start()
    .then(() => {
        loadingElement.style.display = 'none';
        console.log('Caméra démarrée avec succès');
    })
    .catch((error) => {
        loadingElement.textContent = 'Erreur : Impossible d\'accéder à la caméra';
        console.error('Erreur caméra:', error);
    });

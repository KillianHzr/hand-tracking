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
    { id: 'dashboard', title: 'Dashboard', icon: '📊', open: true, x: 0, y: 0, scale: 1, bouncing: false, bounceFrame: 0 },
    { id: 'analytics', title: 'Analytics', icon: '📈', open: false, x: 0, y: 0, scale: 1, bouncing: false, bounceFrame: 0 },
    { id: 'reports', title: 'Reports', icon: '📄', open: false, x: 0, y: 0, scale: 1, bouncing: false, bounceFrame: 0 },
    { id: 'settings', title: 'Settings', icon: '⚙️', open: false, x: 0, y: 0, scale: 1, bouncing: false, bounceFrame: 0 },
    { id: 'profile', title: 'Profile', icon: '👤', open: false, x: 0, y: 0, scale: 1, bouncing: false, bounceFrame: 0 }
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

            const color = isLeft ? '#00ff00' : '#ff0000';

            if (isPinching) {
                drawPinchCircle(pinchX, pinchY, color, hoverState[handSide]);
            } else {
                const isHoveringClose = closeButtonHoverState[handSide].hovering;
                const closeProgress = isHoveringClose ? closeButtonHoverState[handSide].progress : 0;

                if (isHoveringClose && closeProgress > 0) {
                    drawIndexCircleWithCloseProgress(indexX, indexY, color, closeProgress);
                } else {
                    drawIndexCircle(indexX, indexY, color, hoverState[handSide]);
                }
            }
        }

        leftHandElement.textContent = hands.left
            ? `X: ${Math.round(hands.left.x)}, Y: ${Math.round(hands.left.y)}`
            : 'Non détectée';
        rightHandElement.textContent = hands.right
            ? `X: ${Math.round(hands.right.x)}, Y: ${Math.round(hands.right.y)}`
            : 'Non détectée';

        updateMiddleFingerAlert();
    } else {
        handCountElement.textContent = '0';
        leftHandElement.textContent = 'Non détectée';
        rightHandElement.textContent = 'Non détectée';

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
        alertElement.textContent = "Bah voyons...";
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
    return x >= button.x &&
           x <= button.x + button.width &&
           y >= button.y &&
           y <= button.y + button.height;
}

function isPointInCloseButton(x, y, index) {
    if (index >= closeButtons.length) return false;
    const button = closeButtons[index];
    return x >= button.x &&
           x <= button.x + button.size &&
           y >= button.y &&
           y <= button.y + button.size;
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

        ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.fillRect(0, 0, tabWidth, tabHeight);

        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.strokeRect(0, 0, tabWidth, tabHeight);

        ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.fillRect(0, 0, tabWidth, 40);
        ctx.strokeRect(0, 0, tabWidth, 40);

        ctx.fillStyle = '#fff';
        ctx.font = 'bold 18px Arial';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${tab.icon} ${tab.title}`, 15, 20);

        ctx.restore();

        const closeButtonX = x + (tabWidth - 35) * scale;
        const closeButtonY = y + 10 * scale;
        const closeButtonSize = 20 * scale;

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
        ctx.fillStyle = 'rgba(255, 0, 0, 0.3)';
        ctx.fillRect(x, y, size, size);
    }

    ctx.strokeStyle = isHovered ? '#ff0000' : 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = isHovered ? 2 : 1;
    ctx.strokeRect(x, y, size, size);

    ctx.strokeStyle = isHovered ? '#ff0000' : '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 5, y + 5);
    ctx.lineTo(x + size - 5, y + size - 5);
    ctx.moveTo(x + size - 5, y + 5);
    ctx.lineTo(x + 5, y + size - 5);
    ctx.stroke();
}

function drawTabContent(tabId, x, y, width, height) {
    ctx.save();
    ctx.translate(x, y);

    switch(tabId) {
        case 'dashboard':
            drawDashboardContent(width, height);
            break;
        case 'analytics':
            drawAnalyticsContent(width, height);
            break;
        case 'reports':
            drawReportsContent(width, height);
            break;
        case 'settings':
            drawSettingsContent(width, height);
            break;
        case 'profile':
            drawProfileContent(width, height);
            break;
    }

    ctx.restore();
}

function drawDashboardContent(width, height) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px Arial';
    ctx.textAlign = 'left';
    ctx.fillText('Overview', 20, 30);
    const cardWidth = (width - 60) / 2;
    const cardHeight = 80;

    ctx.fillStyle = 'rgba(0, 200, 100, 0.2)';
    ctx.fillRect(20, 60, cardWidth, cardHeight);
    ctx.strokeStyle = 'rgba(0, 200, 100, 0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(20, 60, cardWidth, cardHeight);
    ctx.fillStyle = '#00c864';
    ctx.font = 'bold 32px Arial';
    ctx.fillText('2,543', 35, 100);
    ctx.font = '14px Arial';
    ctx.fillStyle = '#aaa';
    ctx.fillText('Total Users', 35, 125);

    ctx.fillStyle = 'rgba(100, 150, 255, 0.2)';
    ctx.fillRect(cardWidth + 40, 60, cardWidth, cardHeight);
    ctx.strokeStyle = 'rgba(100, 150, 255, 0.5)';
    ctx.strokeRect(cardWidth + 40, 60, cardWidth, cardHeight);
    ctx.fillStyle = '#6496ff';
    ctx.font = 'bold 32px Arial';
    ctx.fillText('$45.2K', cardWidth + 55, 100);
    ctx.font = '14px Arial';
    ctx.fillStyle = '#aaa';
    ctx.fillText('Revenue', cardWidth + 55, 125);

    const centerX1 = 120;
    const centerY1 = 280;
    const radius = 80;

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px Arial';
    ctx.fillText('Distribution', 20, 180);

    drawPieSlice(centerX1, centerY1, radius, 0, 0.4, '#ff6b6b');
    drawPieSlice(centerX1, centerY1, radius, 0.4, 0.7, '#4ecdc4');
    drawPieSlice(centerX1, centerY1, radius, 0.7, 1, '#45b7d1');

    const centerX2 = 360;
    const centerY2 = 280;

    drawPieSlice(centerX2, centerY2, radius, 0, 0.3, '#ffd93d');
    drawPieSlice(centerX2, centerY2, radius, 0.3, 0.8, '#6bcf7f');
    drawPieSlice(centerX2, centerY2, radius, 0.8, 1, '#ff6b9d');

    const legendY = 420;
    ctx.font = '12px Arial';
    ctx.fillStyle = '#ff6b6b';
    ctx.fillRect(20, legendY, 15, 15);
    ctx.fillStyle = '#fff';
    ctx.fillText('Category A (40%)', 40, legendY + 12);

    ctx.fillStyle = '#4ecdc4';
    ctx.fillRect(20, legendY + 25, 15, 15);
    ctx.fillStyle = '#fff';
    ctx.fillText('Category B (30%)', 40, legendY + 37);

    ctx.fillStyle = '#45b7d1';
    ctx.fillRect(20, legendY + 50, 15, 15);
    ctx.fillStyle = '#fff';
    ctx.fillText('Category C (30%)', 40, legendY + 62);
}

function drawPieSlice(x, y, radius, startPercent, endPercent, color) {
    const startAngle = startPercent * 2 * Math.PI - Math.PI / 2;
    const endAngle = endPercent * 2 * Math.PI - Math.PI / 2;

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, radius, startAngle, endAngle);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
    ctx.stroke();
}

function drawAnalyticsContent(width, height) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px Arial';
    ctx.fillText('Analytics', 20, 30);

    const barData = [65, 85, 45, 90, 70, 55, 80];
    const barWidth = 40;
    const barSpacing = 20;
    const maxHeight = 250;
    const startX = 40;
    const startY = 350;

    ctx.font = '12px Arial';
    ctx.fillStyle = '#aaa';
    ctx.fillText('Weekly Performance', 20, 80);

    barData.forEach((value, index) => {
        const barHeight = (value / 100) * maxHeight;
        const x = startX + index * (barWidth + barSpacing);
        const y = startY - barHeight;

        const gradient = ctx.createLinearGradient(0, y, 0, startY);
        gradient.addColorStop(0, '#00d4ff');
        gradient.addColorStop(1, '#0066ff');
        ctx.fillStyle = gradient;
        ctx.fillRect(x, y, barWidth, barHeight);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, barWidth, barHeight);

        ctx.fillStyle = '#fff';
        ctx.font = 'bold 12px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(value + '%', x + barWidth / 2, y - 5);

        ctx.fillStyle = '#888';
        ctx.font = '10px Arial';
        ctx.fillText(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][index], x + barWidth / 2, startY + 20);
    });

    ctx.strokeStyle = '#ff4757';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const lineData = [30, 45, 35, 60, 55, 70, 65];
    const lineStartY = 450;
    lineData.forEach((value, index) => {
        const x = startX + index * (barWidth + barSpacing) + barWidth / 2;
        const y = lineStartY - value;
        if (index === 0) {
            ctx.moveTo(x, y);
        } else {
            ctx.lineTo(x, y);
        }
    });
    ctx.stroke();

    lineData.forEach((value, index) => {
        const x = startX + index * (barWidth + barSpacing) + barWidth / 2;
        const y = lineStartY - value;
        ctx.fillStyle = '#ff4757';
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, 2 * Math.PI);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
    });
}

function drawReportsContent(width, height) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px Arial';
    ctx.fillText('Monthly Report', 20, 30);

    ctx.font = '14px Arial';
    ctx.fillStyle = '#888';
    ctx.fillText('November 2025', 20, 60);

    let yPos = 100;

    const sections = [
        { title: 'Executive Summary', content: 'Performance metrics show significant growth across all sectors.' },
        { title: 'Key Findings', content: 'User engagement increased by 45% compared to last month.' },
        { title: 'Revenue Analysis', content: 'Total revenue reached $45.2K with a 12% increase.' },
        { title: 'Recommendations', content: 'Continue current strategies and expand to new markets.' }
    ];

    sections.forEach((section, index) => {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.fillRect(20, yPos, width - 40, 100);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = 1;
        ctx.strokeRect(20, yPos, width - 40, 100);

        ctx.fillStyle = '#fff';
        ctx.font = 'bold 16px Arial';
        ctx.fillText(section.title, 35, yPos + 30);

        ctx.font = '14px Arial';
        ctx.fillStyle = '#aaa';
        wrapText(section.content, 35, yPos + 55, width - 70, 20);

        yPos += 120;
    });
}

function wrapText(text, x, y, maxWidth, lineHeight) {
    const words = text.split(' ');
    let line = '';
    let currentY = y;

    words.forEach((word) => {
        const testLine = line + word + ' ';
        const metrics = ctx.measureText(testLine);
        if (metrics.width > maxWidth && line !== '') {
            ctx.fillText(line, x, currentY);
            line = word + ' ';
            currentY += lineHeight;
        } else {
            line = testLine;
        }
    });
    ctx.fillText(line, x, currentY);
}

function drawSettingsContent(width, height) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px Arial';
    ctx.fillText('Settings', 20, 30);

    const settings = [
        { icon: '👤', name: 'Account', value: 'Manage your account' },
        { icon: '🔔', name: 'Notifications', value: 'Enabled' },
        { icon: '🎨', name: 'Appearance', value: 'Dark Mode' },
        { icon: '🔒', name: 'Privacy', value: 'High Security' },
        { icon: '🌐', name: 'Language', value: 'English' }
    ];

    let yPos = 80;
    settings.forEach((setting) => {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.fillRect(20, yPos, width - 40, 70);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.strokeRect(20, yPos, width - 40, 70);

        ctx.font = '32px Arial';
        ctx.fillText(setting.icon, 35, yPos + 45);

        ctx.fillStyle = '#fff';
        ctx.font = 'bold 16px Arial';
        ctx.fillText(setting.name, 90, yPos + 30);

        ctx.font = '14px Arial';
        ctx.fillStyle = '#888';
        ctx.fillText(setting.value, 90, yPos + 50);

        yPos += 85;
    });
}

function drawProfileContent(width, height) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px Arial';
    ctx.fillText('User Profile', 20, 30);

    const avatarX = width / 2;
    const avatarY = 120;
    const avatarRadius = 60;

    ctx.fillStyle = 'rgba(100, 150, 255, 0.3)';
    ctx.beginPath();
    ctx.arc(avatarX, avatarY, avatarRadius, 0, 2 * Math.PI);
    ctx.fill();
    ctx.strokeStyle = '#6496ff';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.font = '48px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('👤', avatarX, avatarY + 15);

    ctx.font = 'bold 20px Arial';
    ctx.fillStyle = '#fff';
    ctx.fillText('John Doe', avatarX, avatarY + 90);

    ctx.font = '14px Arial';
    ctx.fillStyle = '#888';
    ctx.fillText('john.doe@example.com', avatarX, avatarY + 115);

    const stats = [
        { label: 'Projects', value: '24' },
        { label: 'Tasks', value: '156' },
        { label: 'Hours', value: '482' }
    ];

    let statX = 60;
    const statY = 280;
    const statBoxWidth = (width - 120) / 3;

    stats.forEach((stat) => {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.fillRect(statX, statY, statBoxWidth - 20, 80);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.strokeRect(statX, statY, statBoxWidth - 20, 80);

        ctx.fillStyle = '#fff';
        ctx.font = 'bold 28px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(stat.value, statX + (statBoxWidth - 20) / 2, statY + 35);

        ctx.font = '12px Arial';
        ctx.fillStyle = '#888';
        ctx.fillText(stat.label, statX + (statBoxWidth - 20) / 2, statY + 60);

        statX += statBoxWidth;
    });

    ctx.textAlign = 'left';
}

function drawTaskbar() {
    const taskbarHeight = 80;
    const taskbarY = 0;

    ctx.fillStyle = 'rgba(20, 20, 20, 0.95)';
    ctx.fillRect(0, taskbarY, canvas.width, taskbarHeight);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, taskbarHeight);
    ctx.lineTo(canvas.width, taskbarHeight);
    ctx.stroke();

    taskbarButtons.forEach((button, index) => {
        const isActive = button.open;
        const isHovered = (hoverState.left.buttonIndex === index || hoverState.right.buttonIndex === index);

        if (isActive) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
        } else if (isHovered) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        } else {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
        }
        ctx.fillRect(button.x, button.y, button.width, button.height);

        ctx.strokeStyle = isActive ? '#fff' : 'rgba(255, 255, 255, 0.3)';
        ctx.lineWidth = 2;
        ctx.strokeRect(button.x, button.y, button.width, button.height);

        ctx.font = '24px Arial';
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(button.icon, button.x + button.width / 2, button.y + 20);

        ctx.font = '12px Arial';
        ctx.fillText(button.title, button.x + button.width / 2, button.y + 45);

        if (isHovered) {
            const progress = index === hoverState.left.buttonIndex ? hoverState.left.progress : hoverState.right.progress;
            if (progress > 0) {
                const progressWidth = button.width * progress;
                ctx.fillStyle = '#00d4ff';
                ctx.fillRect(button.x, button.y + button.height - 3, progressWidth, 3);
            }
        }
    });
}

function detectPinch(landmarks) {
    const thumbTip = landmarks[4];
    const indexTip = landmarks[8];

    const distance = Math.sqrt(
        Math.pow(thumbTip.x - indexTip.x, 2) +
        Math.pow(thumbTip.y - indexTip.y, 2)
    );

    return distance < 0.08;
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

    ctx.globalAlpha = 0.4;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.globalAlpha = 1.0;

    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.stroke();

    if (hoverState.progress > 0) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        const startAngle = -Math.PI / 2;
        const endAngle = startAngle + (2 * Math.PI * hoverState.progress);
        ctx.beginPath();
        ctx.arc(x, y, radius + 5, startAngle, endAngle);
        ctx.stroke();
    }
}

function drawIndexCircleWithCloseProgress(x, y, color, closeProgress) {
    const radius = INDEX_CIRCLE_RADIUS;

    ctx.globalAlpha = 0.4;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.globalAlpha = 1.0;

    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.stroke();

    if (closeProgress > 0) {
        ctx.strokeStyle = '#ff0000';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        const startAngle = -Math.PI / 2;
        const endAngle = startAngle + (2 * Math.PI * closeProgress);
        ctx.beginPath();
        ctx.arc(x, y, radius + 5, startAngle, endAngle);
        ctx.stroke();
    }
}

function drawPinchCircle(x, y, color, hoverState) {
    const radius = INDEX_CIRCLE_RADIUS * 1.3;

    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.globalAlpha = 1.0;

    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, radius - 3, 0, 2 * Math.PI);
    ctx.stroke();

    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.stroke();

    ctx.globalAlpha = 0.8;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, 2 * Math.PI);
    ctx.fill();
    ctx.globalAlpha = 1.0;

    if (hoverState.progress > 0) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        const startAngle = -Math.PI / 2;
        const endAngle = startAngle + (2 * Math.PI * hoverState.progress);
        ctx.beginPath();
        ctx.arc(x, y, radius + 6, startAngle, endAngle);
        ctx.stroke();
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

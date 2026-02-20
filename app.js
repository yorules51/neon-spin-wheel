const canvas = document.getElementById('wheel');
const ctx = canvas.getContext('2d');
const winnerDisplay = document.getElementById('winnerDisplay');
const removeWinnerToggle = document.getElementById('removeWinnerToggle');
const manualEntrySection = document.getElementById('manualEntrySection');
const manualInput = document.getElementById('manualInput');
const addManualBtn = document.getElementById('addManualBtn');
const csvUpload = document.getElementById('csvUpload');
const roomTimerEl = document.getElementById('roomTimer');
const startTimerBtn = document.getElementById('startTimerBtn');
const timePills = document.querySelectorAll('.time-pill');

let participants = []; // { id, name, connection }
let lastWinnerId = null;
let isSpinning = false;
let rotation = 0;
let spinSpeed = 0;
let timerSeconds = 60; // Default join time
let isJoiningOpen = false;
let drumFade = null;
let lastTickIndex = -1;

function playDrums(id = 'bgMusic') {
    const bg = document.getElementById(id);
    if (!bg) return;

    // If ALREADY playing the same track, just ensure volume is up
    if (!bg.paused && bg.volume > 0.1) {
        bg.volume = 0.5;
        return;
    }

    // Stop and reset other channel (even if it's the same URL, we treat them as separate channels)
    const otherId = id === 'bgMusic' ? 'sessionMusic' : 'bgMusic';
    const other = document.getElementById(otherId);
    if (other && other !== bg) {
        other.pause();
        other.currentTime = 0;
    }

    clearInterval(drumFade);
    bg.volume = 0;
    bg.play().catch(() => { });

    drumFade = setInterval(() => {
        if (bg.volume < 0.7) {
            bg.volume = Math.min(0.7, bg.volume + 0.1);
        } else {
            clearInterval(drumFade);
        }
    }, 50);
}

function stopDrums() {
    clearInterval(drumFade);
    ['bgMusic', 'sessionMusic'].forEach(id => {
        const bg = document.getElementById(id);
        if (bg) {
            bg.pause();
            bg.currentTime = 0;
            bg.volume = 0;
        }
    });
}

// Generate unique Room ID
let roomId = 'SPIN-' + Math.random().toString(36).substring(2, 8).toUpperCase();
let peer = new Peer(roomId);

function initPeer() {
    peer.on('open', (id) => {
        console.log('Room ID:', id);
        generateQRCode(id);
    });

    peer.on('connection', (conn) => {
        conn.on('data', (data) => {
            if (data.type === 'JOIN') {
                if (!isJoiningOpen) {
                    conn.send({ type: 'ERROR', message: 'Joining is closed' });
                    return;
                }
                if (participants.some(p => p.name.toLowerCase() === data.name.toLowerCase())) {
                    conn.send({ type: 'ERROR', message: 'Name already taken' });
                    return;
                }
                participants.push({ id: conn.peer, name: data.name, conn: conn });
                updateUserList();
                document.getElementById('joinSound').play().catch(() => { });

                // NOTIFY USER ON THEIR DEVICE HE JOINED
                conn.send({ type: 'JOIN_SUCCESS', name: data.name });

                drawWheel();
            }
        });
    });
}

initPeer();

function generateQRCode(id) {
    const url = new URL(window.location.href);
    url.pathname = url.pathname.replace('index.html', '') + 'join.html';
    url.searchParams.set('room', id);
    const joinUrl = url.toString();
    console.log('Generating QR for:', joinUrl);

    // Update Text Link Display
    const joinLinkContainer = document.getElementById('joinLinkContainer');
    const joinLinkText = document.getElementById('joinLinkText');
    const copyLinkBtn = document.getElementById('copyLinkBtn');

    if (joinLinkText && joinLinkContainer) {
        joinLinkText.textContent = joinUrl;
        joinLinkText.href = joinUrl;
        joinLinkContainer.style.display = 'block';

        copyLinkBtn.onclick = () => {
            navigator.clipboard.writeText(joinUrl);
            copyLinkBtn.textContent = 'COPIED!';
            setTimeout(() => copyLinkBtn.textContent = 'COPY LINK', 2000);
        };
    }

    const qrContainer = document.getElementById('qrcode');

    QRCode.toDataURL(joinUrl, {
        width: 250,
        margin: 2,
        color: {
            dark: "#0f0c29",
            light: "#ffffff"
        }
    }, function (err, url) {
        if (err) {
            console.error('QR Error:', err);
            qrContainer.innerHTML = '<p style="color:red">QR Error</p>';
            return;
        }
        qrContainer.innerHTML = `<img src="${url}" alt="Join QR Code" style="border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.2);">`;
    });
}

function updateUserList() {
    const userListEl = document.getElementById('userList');
    const userCountEl = document.getElementById('userCount');
    userListEl.innerHTML = '';
    participants.forEach(p => {
        const li = document.createElement('li');
        li.textContent = p.name;
        userListEl.appendChild(li);
    });
    userCountEl.textContent = participants.length;
}

// Timer Pill Logic
timePills.forEach(pill => {
    pill.addEventListener('click', () => {
        if (!isJoiningOpen) {
            // Unlock ALL audio channels
            ['tickSound', 'winSound', 'joinSound', 'bgMusic', 'sessionMusic'].forEach(id => {
                const a = document.getElementById(id);
                if (a) {
                    a.play().then(() => { a.pause(); a.currentTime = 0; }).catch(() => { });
                }
            });

            timePills.forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            playDrums('bgMusic');

            timerSeconds = parseInt(pill.getAttribute('data-value'));

            if (timerSeconds === 0) {
                roomTimerEl.textContent = "ADD SELECTION";
                manualEntrySection.style.display = 'block';
            } else {
                const m = Math.floor(timerSeconds / 60);
                const s = timerSeconds % 60;
                roomTimerEl.textContent = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
                manualEntrySection.style.display = 'none';
            }
        }
    });
});

startTimerBtn.addEventListener('click', () => {
    if (isJoiningOpen && timerSeconds === 0) {
        // Handle CLOSE JOINING in No Limit mode
        isJoiningOpen = false;
        roomTimerEl.textContent = "CLOSED";
        document.getElementById('qrOverlay').style.display = 'none';
        startTimerBtn.style.display = 'none';
        return;
    }

    isJoiningOpen = true;
    startTimerBtn.disabled = true;
    timePills.forEach(p => p.style.pointerEvents = 'none');

    // Switch to Intense Session Drums
    playDrums('sessionMusic');

    if (timerSeconds > 0) {
        let secondsLeft = timerSeconds;
        const interval = setInterval(() => {
            secondsLeft--;
            const m = Math.floor(secondsLeft / 60);
            const s = secondsLeft % 60;
            roomTimerEl.textContent = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;

            if (secondsLeft <= 0) {
                clearInterval(interval);
                isJoiningOpen = false;
                roomTimerEl.textContent = "CLOSED";
                document.getElementById('qrOverlay').style.display = 'none';
            }
        }, 1000);
    } else {
        // NO LIMIT / ADD SELECTION MODE: Stay open until manual close
        roomTimerEl.textContent = "OPEN SESSION";
        startTimerBtn.textContent = "CLOSE JOINING";
        startTimerBtn.disabled = false;
    }
});

// Manual Input Logic
addManualBtn.addEventListener('click', () => {
    const name = manualInput.value.trim();
    if (name) {
        participants.push({ id: 'manual-' + Date.now(), name: name, conn: { send: () => { } } });
        manualInput.value = '';
        updateUserList();
        drawWheel();
    }
});

// CSV Upload Logic
csvUpload.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
        const text = event.target.result;
        const names = text.split(/\r?\n/).map(n => n.trim()).filter(n => n !== "");
        names.forEach(name => {
            participants.push({ id: 'csv-' + Math.random(), name: name, conn: { send: () => { } } });
        });
        updateUserList();
        drawWheel();
    };
    reader.readAsText(file);
});

// Wheel Drawing
function drawWheel() {
    const n = participants.length || 1;
    const arc = (Math.PI * 2) / n;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Gradient Background for wheel
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius = canvas.width / 2 - 20;

    const sectorColors = ['#ff00ff', '#00ffff', '#39ff14', '#ffff00', '#ff0000', '#7a00ff'];

    for (let i = 0; i < n; i++) {
        const angle = rotation + i * arc;
        ctx.beginPath();
        ctx.fillStyle = sectorColors[i % sectorColors.length];
        ctx.moveTo(centerX, centerY);
        ctx.arc(centerX, centerY, radius, angle, angle + arc);
        ctx.fill();
        ctx.strokeStyle = '#ffffff22';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Labels
        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.rotate(angle + arc / 2);
        ctx.textAlign = "right";
        ctx.fillStyle = "#fff";
        ctx.font = "bold 24px Inter";
        const label = participants[i] ? participants[i].name : "Waiting...";
        ctx.fillText(label, radius - 30, 10);
        ctx.restore();
    }

    // Inner Circle for aesthetics
    ctx.beginPath();
    ctx.arc(centerX, centerY, 40, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
}

// Initial draw
drawWheel();

// Spin Logic - Now triggered by clicking the canvas
canvas.addEventListener('click', () => {
    if (isSpinning || participants.length < 1 || isJoiningOpen) return;

    // AUTO SHUFFLE before each spin for fairness/surprise
    shuffleParticipants(false); // don't play sound during auto-shuffle

    isSpinning = true;

    // Fade out whatever is playing
    stopDrums();

    // Initial velocity - higher for faster spin
    spinSpeed = 0.8 + Math.random() * 0.4;
    animateSpin();
});

function animateSpin() {
    if (spinSpeed > 0.001) {
        rotation += spinSpeed;
        spinSpeed *= 0.985; // Slower friction for agonizing anticipation
        drawWheel();
        requestAnimationFrame(animateSpin);

        // Better Tick Sound logic: Tick when passing a sector line
        const n = participants.length || 1;
        const arc = (Math.PI * 2) / n;
        // Pointer is at 1.5 PI (Top). Calculate current sector index under pointer
        const currentTickIndex = Math.floor((1.5 * Math.PI - (rotation % (Math.PI * 2)) + (Math.PI * 10)) / arc) % n;

        if (currentTickIndex !== lastTickIndex) {
            const tick = document.getElementById('tickSound');
            tick.currentTime = 0;
            tick.volume = 0.8;
            // Fixed playbackRate to prevent "zapping"
            tick.playbackRate = 1.0;
            tick.play().catch(() => { });
            lastTickIndex = currentTickIndex;
        }
    } else {
        isSpinning = false;
        lastTickIndex = -1; // Reset for next spin
        determineWinner();
    }
}

function determineWinner() {
    const n = participants.length;
    const arc = (Math.PI * 2) / n;
    // Normalized rotation (0 to 2PI)
    const normalized = (rotation % (Math.PI * 2));
    // Pointer is at the top (1.5 PI)
    // The sector under the pointer is: (1.5 PI - rotation)
    let winnerIndex = Math.floor((1.5 * Math.PI - (rotation % (Math.PI * 2)) + (Math.PI * 10)) / arc) % n;

    const winner = participants[winnerIndex];
    showWinner(winner);
}

function showWinner(winner) {
    winnerDisplay.textContent = winner.name;
    winnerOverlay.style.display = 'flex';

    const winSnd = document.getElementById('winSound');
    winSnd.currentTime = 0;
    winSnd.volume = 1.0;
    winSnd.play().catch(e => console.log("Win sound blocked", e));

    // Update History
    const historyList = document.getElementById('historyList');

    // Remove highlight from previous winners
    const previousWinners = historyList.querySelectorAll('.latest-winner');
    previousWinners.forEach(el => el.classList.remove('latest-winner'));

    const li = document.createElement('li');
    li.textContent = `🏆 ${winner.name}`;
    li.classList.add('latest-winner');
    historyList.prepend(li); // Most recent at top

    // Celebrity Confetti
    confetti({
        particleCount: 200,
        spread: 100,
        origin: { y: 0.6 }
    });

    // Notify the winner on their device
    winner.conn.send({ type: 'WIN' });

    // Store last winner for removal later if needed
    lastWinnerId = winner.id;
}

function closeWinner() {
    winnerOverlay.style.display = 'none';

    // Check if we should remove the winner from the wheel
    if (removeWinnerToggle && removeWinnerToggle.checked && lastWinnerId) {
        participants = participants.filter(p => p.id !== lastWinnerId);
        updateUserList();
        drawWheel();
        lastWinnerId = null;
    }

    // Resume intense drums if still in session, or lobby drums if reset
    playDrums('sessionMusic');
}

function resetWheel() {
    // Disconnect old session
    if (peer) peer.destroy();

    participants = [];
    updateUserList();
    rotation = 0;
    isJoiningOpen = false;

    // Re-init Peer with NEW ID
    roomId = 'SPIN-' + Math.random().toString(36).substring(2, 8).toUpperCase();
    peer = new Peer(roomId);
    initPeer();

    // Restart lobby background music
    playDrums('bgMusic');

    // Show QR overlay and Reset Button
    const qrOverlay = document.getElementById('qrOverlay');
    qrOverlay.style.display = 'block';
    startTimerBtn.style.display = 'inline-block';
    startTimerBtn.disabled = false;
    startTimerBtn.textContent = "OPEN JOINING SESSION";

    timePills.forEach(p => {
        p.style.pointerEvents = 'auto';
        p.classList.remove('active');
    });
    timePills[1].classList.add('active'); // Default to 1m

    timerSeconds = 60;
    const m = Math.floor(timerSeconds / 60);
    const s = timerSeconds % 60;
    roomTimerEl.textContent = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    drawWheel();
}

function shuffleParticipants(playSound = true) {
    if (participants.length < 2) return;
    for (let i = participants.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [participants[i], participants[j]] = [participants[j], participants[i]];
    }
    updateUserList();
    drawWheel();
    if (playSound) {
        const joinSound = document.getElementById('joinSound');
        if (joinSound) {
            joinSound.currentTime = 0;
            joinSound.playbackRate = 1.5;
            joinSound.play().catch(() => { });
        }
    }
}

// Shuffle Logic Button
document.getElementById('shuffleBtn').addEventListener('click', () => shuffleParticipants(true));

document.getElementById('resetBtn').addEventListener('click', resetWheel);
window.closeWinner = closeWinner;

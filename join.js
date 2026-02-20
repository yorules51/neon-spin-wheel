const urlParams = new URLSearchParams(window.location.search);
const room = urlParams.get('room');
const joinBtn = document.getElementById('joinBtn');
const userNameInput = document.getElementById('userName');
const joinStatus = document.getElementById('joinStatus');
const joinForm = document.getElementById('joinForm');
const waitScreen = document.getElementById('waitScreen');
const winScreen = document.getElementById('winScreen');
const displayJoinedName = document.getElementById('displayJoinedName');

if (!room) {
    joinStatus.textContent = "Error: Invalid Room link.";
    joinBtn.disabled = true;
}

const peer = new Peer();
let conn;

peer.on('open', (id) => {
    console.log('My ID:', id);
});

joinBtn.addEventListener('click', () => {
    // UNLOCK AUDIO for mobile browsers
    const sounds = [document.getElementById('joinSound'), document.getElementById('winSound')];
    sounds.forEach(s => {
        s.play().then(() => {
            s.pause();
            s.currentTime = 0;
        }).catch(e => console.log("Audio unlock attempted"));
    });

    // ANTI-CHEAT check
    if (localStorage.getItem('joinedRoom_' + room)) {
        joinStatus.textContent = "You have already joined this wheel session!";
        joinStatus.style.color = 'orange';
        return;
    }

    const name = userNameInput.value.trim();
    if (!name) {
        joinStatus.textContent = "Please enter a name.";
        return;
    }

    joinStatus.textContent = "Connecting to wheel...";
    conn = peer.connect(room);

    conn.on('open', () => {
        conn.send({ type: 'JOIN', name: name });
    });

    conn.on('data', (data) => {
        if (data.type === 'JOIN_SUCCESS') {
            localStorage.setItem('joinedRoom_' + room, 'true');

            // FEEDBACK ON DEVICE
            document.getElementById('joinSound').play().catch(() => { });
            if ("vibrate" in navigator) navigator.vibrate(200);

            joinForm.style.display = 'none';
            waitScreen.style.display = 'block';
            displayJoinedName.textContent = data.name;
        } else if (data.type === 'ERROR') {
            joinStatus.textContent = data.message;
            joinStatus.style.color = 'red';
        } else if (data.type === 'WIN') {
            triggerWin();
        }
    });

    conn.on('error', (err) => {
        joinStatus.textContent = "Connection failed. Room may be full or closed.";
        console.error(err);
    });
});

function triggerWin() {
    waitScreen.style.display = 'none';
    winScreen.style.display = 'block';
    document.body.style.background = 'linear-gradient(135deg, #ff00ff, #00ffff)';

    // Play winning sound on device
    document.getElementById('winSound').play().catch(e => console.log("Sound blocked by browser"));

    // VIBRATION Notification - "Shaking their device"
    if ("vibrate" in navigator) {
        navigator.vibrate([1000, 100, 1000, 100, 1000, 100, 2000]);
    } else {
        document.body.classList.add('shake-effect');
    }

    // AUTO-RESET join screen after 10 seconds so they can see "Ready to Spin" again
    setTimeout(() => {
        winScreen.style.display = 'none';
        waitScreen.style.display = 'block';
        document.body.style.background = '';
        document.body.classList.remove('shake-effect');
    }, 10000);
}

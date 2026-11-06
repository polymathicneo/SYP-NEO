/**
 * Contactless RFID Tap-to-Pay Simulator & Audio Feedback
 * Project: Smart Bus Transit & College Fee System
 */

async function performRfidTap() {
  const select = document.getElementById('rfid-card-select');
  const cardUid = select.value;

  try {
    const res = await fetch('/api/rfid/tap', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rfid_uid: cardUid, bus_id: 'BUS-01' })
    });
    const data = await res.json();
    if (!data.success) {
      alert(`RFID Tap Error: ${data.message}`);
    }
  } catch (err) {
    alert('Failed to connect to backend.');
  }
}

// Audio Feedback Chime (880Hz beep)
function playBeep() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    const audioCtx = new AudioContextClass();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.frequency.setValueAtTime(880, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.2, audioCtx.currentTime);

    osc.start();
    osc.stop(audioCtx.currentTime + 0.15);
  } catch (e) {
    // Silently continue if audio context is blocked
  }
}


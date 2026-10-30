/**
 * Socket.IO Real-Time Messaging Service
 * Project: Smart Bus Transit & College Fee System
 * Student: Shubham Sedai (ID: 25028947)
 */

let ioInstance = null;

/**
 * Initialize Socket.IO server
 */
export function initSocket(io) {
  ioInstance = io;

  io.on('connection', socket => {
    console.log(`[Socket.IO] Client connected: ${socket.id}`);

    socket.on('disconnect', () => {
      console.log(`[Socket.IO] Client disconnected: ${socket.id}`);
    });
  });
}

/**
 * Get Socket.IO instance
 */
export function getIo() {
  return ioInstance;
}

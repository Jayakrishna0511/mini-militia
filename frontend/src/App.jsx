import React, { useState, useRef, useEffect } from "react";

// Mock socket for demo purposes
const socket = {
  id: "player1",
  emit: (event, data) => console.log(`Emit ${event}:`, data),
  on: (event, callback) => console.log(`Listen for ${event}`),
  off: (event) => console.log(`Stop listening for ${event}`)
};

const MAP_WIDTH = 2000;
const MAP_HEIGHT = 2000;

function GameCanvas({ name }) {
  const canvasRef = useRef(null);
  const [players, setPlayers] = useState({
    player1: { x: 400, y: 300, name: name, kills: 5, deaths: 2, alive: true },
    player2: { x: 600, y: 400, name: "Enemy1", kills: 3, deaths: 4, alive: true },
    player3: { x: 300, y: 500, name: "Enemy2", kills: 7, deaths: 1, alive: true }
  });
  const [bullets, setBullets] = useState([
    { x: 450, y: 350 },
    { x: 550, y: 450 },
    { x: 350, y: 250 }
  ]);
  const [me, setMe] = useState({ x: 400, y: 300, angle: 0 });
  const [gameStats, setGameStats] = useState({
    killStreak: 0,
    totalKills: 5,
    accuracy: 78
  });

  useEffect(() => {
    socket.emit("joinGame", name);

    socket.on("updatePlayers", (data) => setPlayers(data));
    socket.on("updateBullets", (data) => setBullets(data));

    return () => {
      socket.off("updatePlayers");
      socket.off("updateBullets");
    };
  }, [name]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    const handleKeys = (e) => {
      let speed = 5;
      let newMe = { ...me };

      if (e.key === "w" || e.key === "W") newMe.y -= speed;
      if (e.key === "s" || e.key === "S") newMe.y += speed;
      if (e.key === "a" || e.key === "A") newMe.x -= speed;
      if (e.key === "d" || e.key === "D") newMe.x += speed;

      setMe(newMe);
      socket.emit("move", newMe);
    };

    window.addEventListener("keydown", handleKeys);

    const handleMouse = (e) => {
      const rect = canvas.getBoundingClientRect();
      const angle = Math.atan2(
        e.clientY - rect.top - canvas.height / 2,
        e.clientX - rect.left - canvas.width / 2
      );
      setMe((m) => ({ ...m, angle }));
    };

    canvas.addEventListener("mousemove", handleMouse);

    const handleClick = () => {
      socket.emit("shoot", { x: me.x, y: me.y, angle: me.angle });
    };
    canvas.addEventListener("click", handleClick);

    return () => {
      window.removeEventListener("keydown", handleKeys);
      canvas.removeEventListener("mousemove", handleMouse);
      canvas.removeEventListener("click", handleClick);
    };
  }, [me]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    // Enhanced drawing functions
    const drawPlayer = (p, isMe, camX, camY) => {
      const x = p.x - camX;
      const y = p.y - camY;
      
      // Player shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
      ctx.beginPath();
      ctx.ellipse(x + 2, y + 22, 18, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Player body gradient
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, 20);
      if (isMe) {
        gradient.addColorStop(0, "#00ff88");
        gradient.addColorStop(0.7, "#00cc66");
        gradient.addColorStop(1, "#008844");
      } else {
        gradient.addColorStop(0, "#ff4444");
        gradient.addColorStop(0.7, "#cc2222");
        gradient.addColorStop(1, "#881111");
      }
      
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(x, y, 20, 0, Math.PI * 2);
      ctx.fill();

      // Player border
      ctx.strokeStyle = isMe ? "#ffffff" : "#ffaaaa";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Health bar background
      ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
      ctx.fillRect(x - 25, y - 35, 50, 6);
      
      // Health bar
      ctx.fillStyle = "#ff3333";
      ctx.fillRect(x - 24, y - 34, 48, 4);
      ctx.fillStyle = "#33ff33";
      ctx.fillRect(x - 24, y - 34, 48 * (100/100), 4); // Full health for demo

      // Player name with background
      ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
      ctx.fillRect(x - 30, y - 48, 60, 16);
      ctx.fillStyle = isMe ? "#00ffaa" : "#ffffff";
      ctx.font = "bold 12px 'Courier New'";
      ctx.textAlign = "center";
      ctx.fillText(p.name, x, y - 38);
    };

    const drawBullet = (b, camX, camY) => {
      const x = b.x - camX;
      const y = b.y - camY;

      // Bullet trail effect
      ctx.strokeStyle = "rgba(255, 255, 0, 0.6)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 5, y);
      ctx.lineTo(x + 5, y);
      ctx.stroke();

      // Bullet core
      const bulletGradient = ctx.createRadialGradient(x, y, 0, x, y, 5);
      bulletGradient.addColorStop(0, "#ffff88");
      bulletGradient.addColorStop(0.7, "#ffdd44");
      bulletGradient.addColorStop(1, "#cc8800");
      
      ctx.fillStyle = bulletGradient;
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawGrid = (camX, camY) => {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
      ctx.lineWidth = 1;
      
      const gridSize = 100;
      const startX = -camX % gridSize;
      const startY = -camY % gridSize;
      
      for (let x = startX; x < canvas.width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }
      
      for (let y = startY; y < canvas.height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }
    };

    const render = () => {
      // Clear with gradient background
      const bgGradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      bgGradient.addColorStop(0, "#0a0a0a");
      bgGradient.addColorStop(0.5, "#1a1a2e");
      bgGradient.addColorStop(1, "#16213e");
      ctx.fillStyle = bgGradient;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Camera offset so player is centered
      const camX = me.x - canvas.width / 2;
      const camY = me.y - canvas.height / 2;

      // Draw grid
      drawGrid(camX, camY);

      // Draw all players
      for (let id in players) {
        const p = players[id];
        if (!p.alive) continue;
        drawPlayer(p, id === socket.id, camX, camY);
      }

      // Draw bullets
      for (let b of bullets) {
        drawBullet(b, camX, camY);
      }

      // Enhanced minimap
      const minimapX = 20;
      const minimapY = 20;
      const minimapW = 180;
      const minimapH = 180;
      
      // Minimap background
      const minimapGradient = ctx.createLinearGradient(minimapX, minimapY, minimapX + minimapW, minimapY + minimapH);
      minimapGradient.addColorStop(0, "rgba(0, 50, 100, 0.8)");
      minimapGradient.addColorStop(1, "rgba(0, 20, 40, 0.8)");
      ctx.fillStyle = minimapGradient;
      ctx.fillRect(minimapX, minimapY, minimapW, minimapH);
      
      // Minimap border
      ctx.strokeStyle = "#00aaff";
      ctx.lineWidth = 2;
      ctx.strokeRect(minimapX, minimapY, minimapW, minimapH);
      
      // Minimap title
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 12px Arial";
      ctx.textAlign = "center";
      ctx.fillText("RADAR", minimapX + minimapW/2, minimapY - 5);
      
      // Draw players on minimap
      for (let id in players) {
        let p = players[id];
        const dotX = minimapX + (p.x / MAP_WIDTH) * minimapW;
        const dotY = minimapY + (p.y / MAP_HEIGHT) * minimapH;
        
        ctx.fillStyle = id === socket.id ? "#00ff88" : "#ff4444";
        ctx.beginPath();
        ctx.arc(dotX, dotY, 4, 0, Math.PI * 2);
        ctx.fill();
        
        // Radar sweep effect for current player
        if (id === socket.id) {
          ctx.strokeStyle = "rgba(0, 255, 136, 0.3)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(dotX, dotY, 20, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Enhanced HUD
      const hudY = canvas.height - 120;
      
      // HUD background
      ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
      ctx.fillRect(0, hudY, canvas.width, 120);
      
      // Player stats panel
      ctx.fillStyle = "rgba(0, 100, 200, 0.3)";
      ctx.fillRect(20, hudY + 20, 300, 80);
      ctx.strokeStyle = "#00aaff";
      ctx.lineWidth = 2;
      ctx.strokeRect(20, hudY + 20, 300, 80);
      
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 14px Arial";
      ctx.textAlign = "left";
      ctx.fillText(`${name}`, 30, hudY + 40);
      ctx.font = "12px Arial";
      ctx.fillText(`Kills: ${gameStats.totalKills}`, 30, hudY + 55);
      ctx.fillText(`Kill Streak: ${gameStats.killStreak}`, 30, hudY + 70);
      ctx.fillText(`Accuracy: ${gameStats.accuracy}%`, 30, hudY + 85);

      // Crosshair
      const centerX = canvas.width / 2;
      const centerY = canvas.height / 2;
      ctx.strokeStyle = "#00ff88";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(centerX - 10, centerY);
      ctx.lineTo(centerX + 10, centerY);
      ctx.moveTo(centerX, centerY - 10);
      ctx.lineTo(centerX, centerY + 10);
      ctx.stroke();

      // Enhanced scoreboard
      const scoreboardX = canvas.width - 280;
      const scoreboardY = 20;
      
      // Scoreboard background
      ctx.fillStyle = "rgba(0, 0, 0, 0.8)";
      ctx.fillRect(scoreboardX, scoreboardY, 260, 200);
      ctx.strokeStyle = "#ffaa00";
      ctx.lineWidth = 2;
      ctx.strokeRect(scoreboardX, scoreboardY, 260, 200);
      
      // Scoreboard header
      ctx.fillStyle = "#ffaa00";
      ctx.font = "bold 16px Arial";
      ctx.textAlign = "center";
      ctx.fillText("LEADERBOARD", scoreboardX + 130, scoreboardY + 25);
      
      // Sort players by kills
      const sortedPlayers = Object.entries(players).sort((a, b) => b[1].kills - a[1].kills);
      
      ctx.font = "12px 'Courier New'";
      ctx.textAlign = "left";
      let y = scoreboardY + 50;
      
      sortedPlayers.forEach(([id, p], index) => {
        const isMe = id === socket.id;
        ctx.fillStyle = isMe ? "#00ff88" : "#ffffff";
        
        // Rank background
        if (index === 0) {
          ctx.fillStyle = "rgba(255, 215, 0, 0.2)";
          ctx.fillRect(scoreboardX + 5, y - 15, 250, 18);
        }
        
        ctx.fillStyle = isMe ? "#00ff88" : (index === 0 ? "#ffd700" : "#ffffff");
        ctx.fillText(`${index + 1}. ${p.name}`, scoreboardX + 10, y);
        ctx.fillText(`K:${p.kills} D:${p.deaths}`, scoreboardX + 180, y);
        y += 20;
      });

      requestAnimationFrame(render);
    };

    render();
  }, [players, bullets, me, gameStats, name]);

  return (
    <div className="relative w-full h-screen bg-black">
      <canvas 
        ref={canvasRef} 
        width={1200} 
        height={800} 
        className="bg-black cursor-crosshair" 
        style={{ display: 'block', margin: '0 auto' }}
      />
      
      {/* Game UI Overlay */}
      <div className="absolute top-4 left-4 text-white">
        <div className="bg-black/50 p-2 rounded">
          <div className="text-xs text-green-400">FPS: 60</div>
          <div className="text-xs text-blue-400">PING: 45ms</div>
        </div>
      </div>
      
      <div className="absolute top-4 right-4 text-white">
        <div className="bg-black/50 p-2 rounded text-xs">
          <div className="text-yellow-400">⚡ KILL STREAK: {gameStats.killStreak}</div>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [name, setName] = useState("");
  const [joined, setJoined] = useState(false);

  const handleJoin = () => {
    if (name.trim() !== "") {
      setJoined(true);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-purple-900 text-white overflow-hidden">
      {!joined ? (
        <div className="flex items-center justify-center h-screen relative">
          {/* Animated background elements */}
          <div className="absolute inset-0 overflow-hidden">
            <div className="absolute -top-40 -right-40 w-80 h-80 bg-blue-500 rounded-full mix-blend-multiply filter blur-xl opacity-20 animate-pulse"></div>
            <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-purple-500 rounded-full mix-blend-multiply filter blur-xl opacity-20 animate-pulse delay-1000"></div>
            <div className="absolute top-1/2 left-1/2 w-80 h-80 bg-pink-500 rounded-full mix-blend-multiply filter blur-xl opacity-20 animate-pulse delay-500"></div>
          </div>

          {/* Main login container */}
          <div className="relative z-10 p-8 bg-gray-800/80 backdrop-blur-lg rounded-2xl shadow-2xl border border-gray-700/50 max-w-md w-full mx-4">
            {/* Game title */}
            <div className="text-center mb-8">
              <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent mb-2">
                BATTLE ARENA
              </h1>
              <p className="text-gray-400 text-sm">Enter the battlefield</p>
            </div>

            {/* Input section */}
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Player Name
                </label>
                <input
                  type="text"
                  className="w-full p-3 bg-gray-900/50 border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  placeholder="Enter your warrior name..."
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyPress={(e) => e.key === "Enter" && handleJoin()}
                />
              </div>
              
              <button
                onClick={handleJoin}
                className="w-full py-3 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 rounded-lg font-semibold text-white shadow-lg transform transition-all hover:scale-105 hover:shadow-xl active:scale-95"
              >
                JOIN BATTLE
              </button>
            </div>

            {/* Game info */}
            <div className="mt-8 pt-6 border-t border-gray-700/50">
              <div className="text-xs text-gray-400 space-y-1">
                <p><span className="text-blue-400">WASD</span> - Move</p>
                <p><span className="text-purple-400">Mouse</span> - Aim</p>
                <p><span className="text-pink-400">Click</span> - Shoot</p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <GameCanvas name={name} />
      )}
    </div>
  );
}
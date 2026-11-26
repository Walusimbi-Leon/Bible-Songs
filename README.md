# 🎵 Bible Songs — 24/7 SGSS Songs Stream

<p align="center">
  <img src="https://img.shields.io/badge/Discord%20App-Supported-5865F2?style=for-the-badge&logo=discord" alt="Discord App" />
  <img src="https://img.shields.io/badge/Browser%20Access-Live-10b981?style=for-the-badge&logo=cloudflare" alt="Browser Access" />
  <img src="https://img.shields.io/badge/Live%20URL-bible--songs.walusimbileon1.workers.dev-f59e0b?style=for-the-badge" alt="Live URL" />
  <img src="https://img.shields.io/badge/Catalog-160%20Songs-purple?style=for-the-badge" alt="160 Songs" />
</p>

**Bible Songs (SGSS Songs)** is a **Discord App** with **full web browser access**, delivering a continuous 24/7 synchronized stream and on-demand catalog of SGSS gospel & Bible songs. Whether you launch it directly inside Discord or open it in any desktop or mobile browser, you stay synced with the global community in real time.

🌐 **Open in Browser**: [https://bible-songs.walusimbileon1.workers.dev/](https://bible-songs.walusimbileon1.workers.dev/)  
🏛 **Parent Organization**: [SGSS Org](https://walusimbi-leon-portifolio.pages.dev) · [Walusimbi Leon](https://github.com/Walusimbi-Leon)  
📊 **Live Telemetry**: [https://sgss-statistics.pages.dev](https://sgss-statistics.pages.dev)  
💖 **Support Developer**: [https://donate-to-sgss.pages.dev](https://donate-to-sgss.pages.dev)  

---

## 🎮 Discord App & 🌐 Browser Access

Bible Songs is engineered to work seamlessly across both platforms:

- **Inside Discord (Discord App / Activity)**:
  - Automatically recognizes Discord users via snowflake ID (`uid` / `user_id` / `discord_id`) and loads their Discord display name and CDN avatar.
  - Lets server members listen together in real time, chat live, and climb the listener leaderboard without leaving Discord.
- **In Any Web Browser**:
  - Accessible directly at **[https://bible-songs.walusimbileon1.workers.dev/](https://bible-songs.walusimbileon1.workers.dev/)**.
  - Supports instant playback on desktop and mobile browsers with persistent session profiles, custom username/avatar editing, and full feature parity.

---

## ✨ Key Features

- **24/7 Live Synchronized Stream**: Everyone tuned into Live mode hears the exact same song at the exact same timestamp worldwide.
- **On-Demand Mode (160 Songs Catalog)**: Switch anytime to On-Demand mode to browse, search, and play any track from the 160-song SGSS library with full seek and skip controls.
- **Turntable Deck & Audio Visualizer**: Interactive vinyl turntable deck paired with a live canvas audio frequency visualizer.
- **Real-Time Community Chat**: Built-in chat drawer with unread message counters so listeners can talk and share reflections while streaming.
- **Active Listeners & Rankings Leaderboard**: View who is currently tuned in and track top community listeners in the Hall of Fame rankings modal.
- **Autoplay Handling**: Smart browser autoplay banner ensures smooth audio activation across strict browser audio policies.

---

## 🛠 Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Motion, Lucide React
- **Backend & Edge Hosting**: Cloudflare Workers (`cloudflare-worker.js`) + Express (`server.ts` for Node/dev)
- **Database & Real-Time Sync**: Firebase Realtime Database
- **Build Tooling**: Vite 8, esbuild, Wrangler

---

## 💻 Local Development

1. Clone the repository:
   ```bash
   git clone https://github.com/Walusimbi-Leon/Bible-Songs.git
   cd Bible-Songs
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```

4. Build for production:
   ```bash
   npm run build
   ```

---

## 🚀 Deployment

Deployed on Cloudflare Workers using `wrangler.json` (`cloudflare-worker.js` + `./dist` assets):

```bash
npm run build
npx wrangler deploy
```

Live Browser & Discord App endpoint: **[https://bible-songs.walusimbileon1.workers.dev/](https://bible-songs.walusimbileon1.workers.dev/)**

---

## 📄 Credits

Built and maintained by **Walusimbi Leon** — Founder & Chief Executive Officer, **SGSS Org**.

# React Employee Intranet

A futuristic React + Vite workspace with a charcoal and lime design, orbital hero illustration, streamlined navigation, and responsive layouts. Built from the original sample’s menu and content.

## Run locally

Requires Node.js 20.19+ or 22.12+.

```sh
npm install
npm run dev
```

Open the local URL printed in your terminal (normally http://127.0.0.1:5173).

## Production build

```sh
npm run build
npm run preview
```

## Included

- Quick access shortcuts and Command/Ctrl + K people search
- Collapsible sidebar: News, Applications, Documents, Search, Directory
- News search, Global/Local filters, pagination, and article dialogs
- Applications search and General/Employee Portal tabs
- Document search, country tabs, display/order toggles, and downloadable sample files
- People directory with name, department, and country search
- Responsive desktop and mobile layouts

This is a frontend demonstration with in-memory sample data. Country tabs select the document context; the sample uses the same folder structure for each country. App tiles open demo information, not actual internal systems. No authentication or backend service is connected. Replace sample data and application actions in src/main.jsx with your own services when ready.

Card artwork in public/assets is cropped from the user-provided reference screenshots. All assets are local; no external image or font services are needed.

## Readability and themes

Use the Light / Dark controls in the top bar. Your choice is saved in this browser; the first visit follows your device theme. Both modes use higher contrast text, larger titles and controls, and roomier cards. News, Applications and Documents headings match the menu. Document controls now have labels, and A–Z sorts folder names alphabetically. Search recovery controls and keyboard focus indicators help with navigation.

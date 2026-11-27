# Paper figure sources

The images in `paper_assets/` are generated from the running game and from the HTML files here.

- `capture.mjs` drives the dev build in headless Chrome and saves the eight `panel_*.png` storyboard shots at 1366×768. Racing shots use a small keyboard autopilot, so positions, times and speeds come from real driving.
- `render_figs.mjs` renders `fig_01_game_flow.html` and `fig_02_unity_architecture.html` to PNG.
- `md_to_docx.py` builds `Kestrel_Run_Game_Development_Paper.docx` from the Markdown paper, which is the source of truth. Edit the Markdown, then run `python paper_assets/source/md_to_docx.py Kestrel_Run_Game_Development_Paper.md Kestrel_Run_Game_Development_Paper.docx` (needs `python-docx`).

To regenerate (needs Google Chrome installed):

```powershell
npm i --no-save puppeteer-core@23.11.1
```

```powershell
npm run dev
```

```powershell
node paper_assets/source/capture.mjs paper_assets
```

```powershell
node paper_assets/source/render_figs.mjs paper_assets/source paper_assets
```

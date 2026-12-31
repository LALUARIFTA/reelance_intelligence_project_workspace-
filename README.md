# HEROES — Freelance Project Workspace

Dibuat oleh [Lalu Arif Trasna Ashari](https://github.com/LALUARIFTA) · [Portofolio](https://porto.laluarif.site/)

A responsive dashboard template for freelancers to track income, proposals, projects, and payments. The demo opens without an account.

[Live demo](https://laluarifta.github.io/reelance_intelligence_project_workspace-/)

## Preview

![HEROES dashboard with the income tracker, recent projects, proposal progress, and payments ledger](docs/images/dashboard-preview.png)

## What you can try

- Switch income periods and drill into the projects behind a chart point.
- Create and edit projects, filter the payments ledger, and export CSV files.
- Browse sample contacts, conversations, and wallet transactions.

This is a frontend demo with sample data. Changes are stored in your browser, not shared between visitors. Messaging, payments, and the Pro plan are simulated. Use **Reset Demo Data** in the footer to restore the sample workspace.

## Run locally

No build step or API keys are needed. In the project directory, run:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open [http://127.0.0.1:8000/](http://127.0.0.1:8000/). The browser loads Tailwind CSS, Chart.js, Lucide, and the Inter font from CDNs, so keep an internet connection for the full experience.

## Customize your copy

On GitHub, select **Use this template → Create a new repository**.

| Path | Purpose |
| --- | --- |
| `index.html` | Dashboard markup and navigation |
| `assets/css/dashboard.css` | Dashboard styles and animations |
| `assets/js/tailwind.config.js` | Theme colors, typography, and shadows |
| `assets/js/demo-data.js` | Sample projects, contacts, messages, and transactions |
| `assets/js/dashboard.js` | Charts, interactions, and browser storage |
| `assets/images/` | Site icon and profile images |
| `docs/images/` | README preview |

To publish your copy, open **Settings → Pages**, choose **Deploy from a branch**, and select `main` and `/(root)`. Then replace the demo link in this README with the URL GitHub gives you. Keep asset URLs relative so the dashboard also works under a repository subpath.

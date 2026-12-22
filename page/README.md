# Demo page

Source of the [live demo](https://stephandanler.github.io/transfer-decision-ai/). `build_page.js` puts the data and the model code into `page_template.html` and writes one page, `docs/index.html`. The page needs no server and no API key: custom cases run the workflow's own model files in the browser. The AI steps (evidence reading, memo, judge) run only in n8n.

```bash
node page/build_page.js
```

Fonts: Inter and Unbounded, SIL Open Font License 1.1, served from `docs/fonts/`.

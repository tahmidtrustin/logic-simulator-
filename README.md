# Logic Gate & Circuit Theorem Simulator

A static site in plain HTML, CSS and JavaScript. No build step or dependencies. To run it locally, open `index.html`.

## Deploy to GitHub Pages

1. Sign in to GitHub and create a new **public** repository, for example `logic-simulator`.
2. Choose **Add file → Upload files** (or "uploading an existing file" on an empty repository).
3. Upload `index.html`, `style.css`, `script.js` and `README.md` to the repository root, then **Commit changes**.
4. Open **Settings → Pages**.
5. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
6. Select branch `main` and folder `/ (root)`, then **Save**.
7. Wait a few minutes, then visit `https://<username>.github.io/logic-simulator/`.

## Using it

- Keys `1`, `2`, `3` toggle A, B, C (Cin). `R` resets the inputs.
- The address bar holds the current circuit, inputs and solver values, so **Copy link** shares them.
- **Print lab sheet** prints the active diagram and truth table. Choose "Save as PDF" in the print dialog for a file.
- Solver units are volts, amps and ohms. Convert mA to A first (5 mA = 0.005 A).

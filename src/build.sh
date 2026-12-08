set -e
OUT="${OUT:-/mnt/project-files/pooja decor/Claude outputs/website}"
mkdir -p "$OUT/lib" "$OUT/src" "$OUT/assets"
npx esbuild src/main.js --bundle --minify --format=iife --target=es2020 --outfile="$OUT/app.js" --log-level=warning
cp src/index.html src/styles.css src/content.js "$OUT/"
cp src/*.js "$OUT/src/"
cp node_modules/gsap/dist/gsap.min.js node_modules/gsap/dist/ScrollTrigger.min.js node_modules/lenis/dist/lenis.min.js "$OUT/lib/"
